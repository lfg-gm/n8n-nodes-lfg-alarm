# n8n-nodes-lfg-alarm

Ring your phone like an alarm clock from an n8n workflow, set alarms, and start a workflow when one of your LFG Alarm monitors finds something.

[LFG Alarm](https://lfg.gm) is a social alarm clock and research agent for iPhone and Android. Alarms can be shared, so a ring reaches every phone that joined the alarm, not just yours.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) ·
[Operations](#operations) ·
[Credentials](#credentials) ·
[Compatibility](#compatibility) ·
[Usage](#usage) ·
[Templates](#templates) ·
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation, and install `n8n-nodes-lfg-alarm`.

## Operations

**LFG Alarm**

- **Ring:** ring one of your webhook alarms on every phone that joined it. Inside the alarm's quiet time it does not ring again, and says when it can, without failing the workflow.
- **Create Webhook Alarm:** make an alarm this workflow can ring later. Its output includes the alarm's ring address.
- **Set Time Alarm:** set an alarm for a date and time. A time with no time zone is read in the Time Zone you set under Additional Fields, or the workflow's own. The name, who can join, a note and a button link are under Additional Fields too.
- **Get Many:** list your alarms.

All four can be used as tools by n8n's AI Agent.

**LFG Alarm Trigger**

Starts the workflow each time one of your monitors finds what it watches for: a restock, a price, a new post, a page that changed. Turning the workflow on points the monitor's alerts at n8n, and turning it off stops them.

## Credentials

You need an LFG Alarm account, with the app signed in on your phone, and a personal key:

1. In LFG Alarm, on your phone or at [lfg.gm](https://lfg.gm), open **Settings** > **AI apps and keys**.
2. Tap **Make a key**, name it "n8n", and copy it. It's shown once, and starts with `lfg_pat_`.
3. In n8n, create an **LFG Alarm API** credential and paste the key.

A key acts as you, so keep it in the credential, out of nodes and expressions. You can delete it in LFG Alarm at any time.

## Compatibility

Built with n8n's node tools and tested on n8n 2.49. It uses the [LFG Alarm API](https://lfg.gm/developers#api), `https://api.lfg.gm/v1`.

## Usage

**Ring:** make a 🌐 Webhook alarm in the app (Explore something, then Webhook), then pick it in the Ring operation. On Android it rings full screen, even on Do Not Disturb. On iPhone it comes through Focus as a time-sensitive alert with the alarm's own sound, so keep the ringer on.

**No key needed to ring:** every webhook alarm also has a private ring link. An HTTP Request node that sends a POST to it rings the alarm, with no credential at all. The templates below use that.

**Limits:** 60 requests a minute per key, and up to 20 new alarms a day. Your LFG plan's limits apply as they do in the app.

## Templates

Ready-made workflows in [`templates/`](templates), each with setup notes inside. Both use only n8n's own nodes and an LFG Alarm webhook alarm's ring link, so they need no community node installed:

- [Wake your on-call phone only for n8n failures that matter, with AI triage, LFG Alarm and Gmail](templates/wake-on-call-phone-only-for-failures-that-matter.json): an AI step weighs each failure (the error, how often that workflow failed lately, your local time and what you said matters) and rings only when it is worth waking you. One email either way says what failed, what to check first, and why it rang or waited.
- [Log what your LFG Alarm monitors find to Google Sheets and Discord, once per find](templates/log-lfg-monitor-finds-once-to-sheets-and-discord.json): turns away anything that isn't an LFG alert, and logs a retried alert only once.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [LFG Alarm for developers](https://lfg.gm/developers)
- [LFG Alarm and n8n](https://lfg.gm/agents/n8n)
- [Support](https://lfg.gm/support)
