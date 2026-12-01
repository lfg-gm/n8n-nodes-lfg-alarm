import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** The LFG Alarm MCP server: every call is one JSON-RPC tools/call, as the signed-in person. */
export const MCP_URL = 'https://mcp.lfg.gm';

type Ctx = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

interface McpResponse {
	result?: {
		content?: Array<{ type: string; text?: string }>;
		structuredContent?: IDataObject;
		isError?: boolean;
	};
	error?: { code?: number; message?: string };
}

/**
 * Calls one LFG Alarm tool and returns its structured answer. A refusal (a plan limit, an alarm that is not theirs)
 * comes back as an error with LFG Alarm's own words, so the person sees why.
 */
export async function lfgTool(this: Ctx, name: string, args: IDataObject): Promise<IDataObject> {
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'lfgAlarmApi', {
		method: 'POST',
		url: MCP_URL,
		headers: {
			'Content-Type': 'application/json',
			Accept: 'application/json, text/event-stream',
			'MCP-Protocol-Version': '2025-11-25',
		},
		body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
		json: true,
	})) as McpResponse;

	if (response.error) {
		throw new NodeApiError(this.getNode(), response as unknown as JsonObject, {
			message: response.error.message ?? 'LFG Alarm could not do that.',
		});
	}
	const said = (response.result?.content ?? [])
		.filter((c) => c.type === 'text' && c.text)
		.map((c) => c.text)
		.join('\n');
	if (response.result?.isError) {
		throw new NodeApiError(this.getNode(), response as unknown as JsonObject, {
			message: said || 'LFG Alarm refused that.',
		});
	}
	return { ...(response.result?.structuredContent ?? {}), ...(said ? { message: said } : {}) };
}

interface ListedAlarm extends IDataObject {
	id: string;
	name: string;
	type: string;
	mine: boolean;
}

/** The person's own alarms, optionally only one type, as options for a picker. */
export async function alarmOptions(this: ILoadOptionsFunctions, type?: string): Promise<INodePropertyOptions[]> {
	const data = await lfgTool.call(this, 'list_my_links', {});
	const alarms = ((data.alarms as ListedAlarm[]) ?? []).filter((a) => a.mine && (!type || a.type === type));
	return alarms.map((a) => ({ name: a.name, value: a.id }));
}

/**
 * A moment as LFG Alarm wants it: a date and a clock time in the person's own time zone. A value with no offset
 * (how n8n's date picker gives it) is read as that zone's own clock time; one with an offset is converted.
 */
export function clockIn(value: string, timeZone: string): { date: string; time: string } | null {
	const plain = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value.trim());
	if (plain) return { date: plain[1], time: `${plain[2]}:${plain[3]}` };
	const at = new Date(value);
	if (isNaN(at.getTime())) return null;
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23',
		})
			.formatToParts(at)
			.map((p) => [p.type, p.value]),
	);
	return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
