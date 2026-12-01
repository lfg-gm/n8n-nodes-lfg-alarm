import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

/** The LFG Alarm API (https://lfg.gm/developers): every call acts as the person whose personal key it carries. */
export const API_URL = 'https://api.lfg.gm';

type Ctx = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions;

/**
 * One call to the LFG Alarm API. A refusal (a plan limit, an alarm that is not theirs, a time already passed) comes
 * back as an error in LFG Alarm's own words, so the person sees why.
 */
export async function lfgApi(
	this: Ctx,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
): Promise<IDataObject> {
	const response = (await this.helpers.httpRequestWithAuthentication.call(this, 'lfgAlarmApi', {
		method,
		url: `${API_URL}${path}`,
		...(body ? { body } : {}),
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	})) as { statusCode: number; body: IDataObject };

	if (response.statusCode >= 400) {
		const said = response.body ?? {};
		throw new NodeApiError(this.getNode(), said as JsonObject, {
			message: (said.message as string) ?? 'LFG Alarm could not do that.',
			httpCode: String(response.statusCode),
		});
	}
	return response.body ?? {};
}

interface ListedAlarm extends IDataObject {
	id: string;
	name: string;
	type: string;
	mine: boolean;
}

/** The person's own alarms, only the types a picker wants, as its options. */
export async function alarmOptions(
	this: ILoadOptionsFunctions,
	wants: (type: string) => boolean,
): Promise<INodePropertyOptions[]> {
	const data = await lfgApi.call(this, 'GET', '/v1/alarms');
	const alarms = ((data.alarms as ListedAlarm[]) ?? []).filter((a) => a.mine && wants(a.type));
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
