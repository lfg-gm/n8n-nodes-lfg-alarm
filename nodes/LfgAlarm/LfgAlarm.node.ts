import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { alarmOptions, clockIn, lfgTool } from './GenericFunctions';

/*
 * Programmatic rather than declarative: every operation is a JSON-RPC call to the LFG Alarm MCP server, whose answer
 * has to be unwrapped (its structured content, or a refusal in its own words) before it becomes an item.
 */
export class LfgAlarm implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'LFG Alarm',
		name: 'lfgAlarm',
		icon: { light: 'file:lfgAlarm.svg', dark: 'file:lfgAlarm.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Ring a phone like an alarm clock, and set alarms, with LFG Alarm',
		defaults: { name: 'LFG Alarm' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'lfgAlarmApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [{ name: 'Alarm', value: 'alarm' }],
				default: 'alarm',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['alarm'] } },
				options: [
					{
						name: 'Create Webhook Alarm',
						value: 'createWebhook',
						description: 'Make an alarm this workflow can ring later',
						action: 'Create a webhook alarm',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						description: 'List your alarms',
						action: 'Get many alarms',
					},
					{
						name: 'Ring',
						value: 'ring',
						description: 'Ring one of your webhook alarms on every phone that joined it',
						action: 'Ring an alarm',
					},
					{
						name: 'Set Time Alarm',
						value: 'setTime',
						description: 'Set an alarm that rings at a date and time',
						action: 'Set a time alarm',
					},
				],
				default: 'ring',
			},

			// Ring
			{
				displayName: 'Alarm Name or ID',
				name: 'alarmId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getWebhookAlarms' },
				required: true,
				default: '',
				displayOptions: { show: { resource: ['alarm'], operation: ['ring'] } },
				description:
					'Which of your webhook alarms rings. Make one in LFG Alarm (Anything) or with Create Webhook Alarm. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},

			// Create webhook alarm
			{
				displayName: 'Name',
				name: 'title',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'Big sale',
				displayOptions: { show: { resource: ['alarm'], operation: ['createWebhook'] } },
				description:
					'What the alarm says when it rings. Up to 60 characters; it reads best under about 25.',
			},
			{
				displayName: 'Quiet For',
				name: 'quietFor',
				type: 'options',
				default: '10_min',
				displayOptions: { show: { resource: ['alarm'], operation: ['createWebhook'] } },
				options: [
					{ name: '1 Hour', value: '1_hour' },
					{ name: '1 Minute', value: '1_min' },
					{ name: '10 Minutes', value: '10_min' },
					{ name: '30 Minutes', value: '30_min' },
					{ name: '5 Minutes', value: '5_min' },
				],
				description: 'After it rings, how long further rings are skipped, so a burst rings once',
			},
			{
				displayName: 'Shared With',
				name: 'sharedWith',
				type: 'options',
				default: 'private',
				displayOptions: { show: { resource: ['alarm'], operation: ['createWebhook'] } },
				options: [
					{ name: 'Just Me', value: 'private' },
					{ name: 'Friends', value: 'friends', description: 'People you add, or anyone with its link' },
				],
			},

			// Set time alarm
			{
				displayName: 'When',
				name: 'when',
				type: 'dateTime',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
				description: 'When it rings. A time with no time zone is read in the Time Zone below.',
			},
			{
				displayName: 'Time Zone',
				name: 'timeZone',
				type: 'string',
				default: '',
				placeholder: 'America/New_York',
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
				description: "Where the clock is. Leave empty to use this workflow's time zone.",
			},
			{
				displayName: 'Name',
				name: 'title',
				type: 'string',
				default: '',
				placeholder: 'Leave for the airport',
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
				description: 'What the alarm says when it rings. Leave empty and LFG Alarm names it.',
			},
			{
				displayName: 'Shared With',
				name: 'sharedWith',
				type: 'options',
				default: 'private',
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
				options: [
					{ name: 'Just Me', value: 'private' },
					{ name: 'Friends', value: 'friends', description: 'People you add, or anyone with its link' },
				],
			},

			// Both kinds of new alarm
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['alarm'], operation: ['createWebhook', 'setTime'] } },
				options: [
					{
						displayName: 'Button Link',
						name: 'buttonLink',
						type: 'string',
						default: '',
						placeholder: 'https://meet.google.com/abc-defg-hij',
						description: 'A link on the ring screen, one tap away, like a video call',
					},
					{
						displayName: 'Note',
						name: 'note',
						type: 'string',
						default: '',
						description: 'A short note on the alarm for everyone who opens it',
					},
				],
			},

			// Get many
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: { show: { resource: ['alarm'], operation: ['getAll'] } },
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				displayOptions: { show: { resource: ['alarm'], operation: ['getAll'], returnAll: [false] } },
				description: 'Max number of results to return',
			},
		],
	};

	methods = {
		loadOptions: {
			async getWebhookAlarms(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await alarmOptions.call(this, 'webhook');
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;

				if (operation === 'ring') {
					const id = this.getNodeParameter('alarmId', i) as string;
					const data = await lfgTool.call(this, 'ring_alarm', { id });
					// A ring inside the alarm's quiet time is not a failure: a burst should ring once, not stop the workflow.
					returnData.push({
						json: {
							alarmId: id,
							alarm: data.alarm,
							rang: data.fired === true,
							wokeUp: data.wokeUp ?? 0,
							retryAfterSeconds: data.retryAfterSeconds ?? null,
							message: data.message,
						},
						pairedItem: { item: i },
					});
				} else if (operation === 'createWebhook' || operation === 'setTime') {
					const extra = this.getNodeParameter('additionalFields', i) as IDataObject;
					const shared = {
						shared_with: this.getNodeParameter('sharedWith', i) as string,
						...(extra.note ? { note: extra.note } : {}),
						...(extra.buttonLink ? { button_link: extra.buttonLink } : {}),
					};
					let data: IDataObject;
					if (operation === 'createWebhook') {
						data = await lfgTool.call(this, 'set_webhook_alarm', {
							title: this.getNodeParameter('title', i) as string,
							quiet_for: this.getNodeParameter('quietFor', i) as string,
							...shared,
						});
					} else {
						const timeZone = (this.getNodeParameter('timeZone', i) as string) || this.getTimezone();
						const when = clockIn(String(this.getNodeParameter('when', i)), timeZone);
						if (!when) {
							throw new NodeOperationError(this.getNode(), 'When is not a date and time LFG Alarm can read.', {
								itemIndex: i,
							});
						}
						const title = this.getNodeParameter('title', i) as string;
						data = await lfgTool.call(this, 'set_time_alarm', {
							date: when.date,
							time: when.time,
							time_zone: timeZone,
							...(title ? { title } : {}),
							...shared,
						});
					}
					const alarm = (data.alarm ?? {}) as IDataObject;
					returnData.push({
						json: {
							id: alarm.id,
							name: alarm.name,
							rings: alarm.trigger,
							sharedWith: alarm.reach,
							link: alarm.link,
							...(data.ringAddress ? { ringAddress: data.ringAddress } : {}),
							message: data.message,
						},
						pairedItem: { item: i },
					});
				} else if (operation === 'getAll') {
					const data = await lfgTool.call(this, 'list_my_links', {});
					let alarms = (data.alarms as IDataObject[]) ?? [];
					if (!(this.getNodeParameter('returnAll', i) as boolean)) {
						alarms = alarms.slice(0, this.getNodeParameter('limit', i) as number);
					}
					for (const alarm of alarms) returnData.push({ json: alarm, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i, message: error.message });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
