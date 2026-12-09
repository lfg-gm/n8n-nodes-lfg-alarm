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
import { alarmOptions, clockIn, lfgApi } from './GenericFunctions';

/*
 * Programmatic rather than declarative: a time is turned into a date and clock time in a time zone, and a refusal is
 * passed on in LFG Alarm's own words. Every operation is one call to the LFG Alarm API (https://lfg.gm/developers).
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
			// Set time alarm
			{
				displayName: 'When',
				name: 'when',
				type: 'dateTime',
				required: true,
				default: '',
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
				description: "When it rings. A time with no time zone is read in the Time Zone under Additional Fields, or else this workflow's time zone.",
			},
			// Optional fields, one collection for each kind of new alarm
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['alarm'], operation: ['createWebhook'] } },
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
					{
						displayName: 'Quiet For',
						name: 'quietFor',
						type: 'options',
						default: '10_min',
						options: [
							{ name: '1 Hour', value: '1_hour' },
							{ name: '1 Minute', value: '1_min' },
							{ name: '10 Minutes', value: '10_min' },
							{ name: '30 Minutes', value: '30_min' },
							{ name: '5 Minutes', value: '5_min' },
						],
						description: 'After it rings, how long further rings are skipped, so a burst rings once. 10 minutes if not set.',
					},
					{
						displayName: 'Shared With',
						name: 'sharedWith',
						type: 'options',
						default: 'private',
						options: [
							{ name: 'Just Me', value: 'private' },
							{ name: 'Friends', value: 'friends', description: 'People you add, or anyone with its link' },
						],
						description: 'Who can join the alarm',
					},
				],
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: { show: { resource: ['alarm'], operation: ['setTime'] } },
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
						displayName: 'Name',
						name: 'title',
						type: 'string',
						default: '',
						placeholder: 'Leave for the airport',
						description: 'What the alarm says when it rings. Leave empty and LFG Alarm names it.',
					},
					{
						displayName: 'Note',
						name: 'note',
						type: 'string',
						default: '',
						description: 'A short note on the alarm for everyone who opens it',
					},
					{
						displayName: 'Shared With',
						name: 'sharedWith',
						type: 'options',
						default: 'private',
						options: [
							{ name: 'Just Me', value: 'private' },
							{ name: 'Friends', value: 'friends', description: 'People you add, or anyone with its link' },
						],
						description: 'Who can join the alarm',
					},
					{
						displayName: 'Time Zone',
						name: 'timeZone',
						type: 'string',
						default: '',
						placeholder: 'America/New_York',
						description: "Where the clock is. Leave empty to use this workflow's time zone.",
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
				return await alarmOptions.call(this, (type) => type === 'webhook');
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
					// A ring inside the alarm's quiet time is an answer, not a failure: a burst should ring once, not stop the workflow.
					const data = await lfgApi.call(this, 'POST', `/v1/alarms/${encodeURIComponent(id)}/ring`);
					returnData.push({ json: data, pairedItem: { item: i } });
				} else if (operation === 'createWebhook' || operation === 'setTime') {
					const extra = this.getNodeParameter('additionalFields', i) as IDataObject;
					const shared = {
						shared_with: (extra.sharedWith as string) || 'private',
						...(extra.note ? { note: extra.note } : {}),
						...(extra.buttonLink ? { button_link: extra.buttonLink } : {}),
					};
					let data: IDataObject;
					if (operation === 'createWebhook') {
						data = await lfgApi.call(this, 'POST', '/v1/webhook-alarms', {
							title: this.getNodeParameter('title', i) as string,
							quiet_for: (extra.quietFor as string) || '10_min',
							...shared,
						});
					} else {
						const timeZone = (extra.timeZone as string) || this.getTimezone();
						const when = clockIn(String(this.getNodeParameter('when', i)), timeZone);
						if (!when) {
							throw new NodeOperationError(this.getNode(), 'When is not a date and time LFG Alarm can read.', {
								itemIndex: i,
							});
						}
						const title = (extra.title as string) || '';
						data = await lfgApi.call(this, 'POST', '/v1/time-alarms', {
							date: when.date,
							time: when.time,
							time_zone: timeZone,
							...(title ? { title } : {}),
							...shared,
						});
					}
					returnData.push({
						json: { ...((data.alarm as IDataObject) ?? {}), ...(data.ring_address ? { ring_address: data.ring_address } : {}) },
						pairedItem: { item: i },
					});
				} else if (operation === 'getAll') {
					const data = await lfgApi.call(this, 'GET', '/v1/alarms');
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
