import type {
	IDataObject,
	IHookFunctions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import { alarmOptions, lfgApi } from '../LfgAlarm/GenericFunctions';

/**
 * Starts a workflow on every alert from one of the person's monitors: each time its agent finds what it was watching
 * for (a price, a post, a page that changed). A time alarm or a webhook alarm sends no alerts out, so neither is
 * offered, as in LFG's Make app. Turning the workflow on points the alarm's alerts at this node's address ("send alerts to");
 * turning it off clears it (PUT /v1/alarms/:id/alerts-to). LFG Alarm only sends to a public https address.
 */
export class LfgAlarmTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'LFG Alarm Trigger',
		name: 'lfgAlarmTrigger',
		icon: { light: 'file:lfgAlarm.svg', dark: 'file:lfgAlarm.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '=New alert',
		description: 'Starts the workflow when one of your LFG monitors finds what it watches for',
		defaults: { name: 'LFG Alarm Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'lfgAlarmApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Alarm Name or ID',
				name: 'alarmId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getMyMonitors' },
				required: true,
				default: '',
				description:
					'Which of your monitors starts the workflow, like a price or a post you asked LFG to watch. Each one sends its alerts to one place at a time. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	};

	methods = {
		loadOptions: {
			async getMyMonitors(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				return await alarmOptions.call(this, (type) => type !== 'time' && type !== 'webhook');
			},
		},
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				return data.alarmId === this.getNodeParameter('alarmId') && data.webhookUrl === this.getNodeWebhookUrl('default');
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const alarmId = this.getNodeParameter('alarmId') as string;
				const webhookUrl = this.getNodeWebhookUrl('default') as string;
				await lfgApi.call(this, 'PUT', `/v1/alarms/${encodeURIComponent(alarmId)}/alerts-to`, { url: webhookUrl });
				const data = this.getWorkflowStaticData('node');
				data.alarmId = alarmId;
				data.webhookUrl = webhookUrl;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.alarmId) {
					try {
						await lfgApi.call(this, 'PUT', `/v1/alarms/${encodeURIComponent(data.alarmId as string)}/alerts-to`, { url: null });
					} catch (error) {
						// The alarm may be gone already, which leaves nothing to clear; say so, and carry on turning the workflow off.
						this.logger.warn(`LFG Alarm: could not stop alerts to n8n: ${(error as Error).message}`);
					}
				}
				delete data.alarmId;
				delete data.webhookUrl;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = this.getBodyData() as IDataObject;
		return { workflowData: [this.helpers.returnJsonArray(body)] };
	}
}
