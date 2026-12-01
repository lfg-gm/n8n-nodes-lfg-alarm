import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

/**
 * An LFG Alarm personal key. People make one in LFG Alarm under Settings, AI apps and keys, and it acts as them at
 * the LFG Alarm API (https://api.lfg.gm/v1).
 */
export class LfgAlarmApi implements ICredentialType {
	name = 'lfgAlarmApi';

	displayName = 'LFG Alarm API';

	icon: Icon = { light: 'file:lfgAlarm.svg', dark: 'file:lfgAlarm.dark.svg' };

	documentationUrl = 'https://lfg.gm/agents/n8n';

	properties: INodeProperties[] = [
		{
			displayName: 'Personal Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			placeholder: 'lfg_pat_...',
			description:
				'Make one in LFG Alarm under Settings > AI apps and keys > Make a key. It is shown once.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	// Listing the person's alarms needs a good key and changes nothing.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.lfg.gm',
			url: '/v1/alarms',
			method: 'GET',
		},
	};
}
