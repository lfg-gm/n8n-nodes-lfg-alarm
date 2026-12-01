import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

/**
 * An LFG Alarm personal key. People make one in LFG Alarm under Settings, AI apps and keys, and it acts as them at
 * the LFG Alarm MCP server (https://mcp.lfg.gm), the same server Zapier, Make and AI apps use.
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

	// Listing the tools needs a good key and changes nothing.
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://mcp.lfg.gm',
			url: '/',
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Accept: 'application/json, text/event-stream',
				'MCP-Protocol-Version': '2025-11-25',
			},
			body: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
		},
	};
}
