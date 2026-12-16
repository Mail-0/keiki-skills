---
name: keiki-hosted-agent
description: Build or update an iMessage agent hosted on Keiki using the TypeScript @onkeiki/agents SDK and kit.sync(). Use when Keiki should run the model loop and the developer does not want to host a webhook server.
---

# Build an iMessage agent hosted on Keiki

Use a Keiki developer API key from the intended workspace. Decide whether to create a new test agent or update an existing one, and confirm the intended name and workspace before syncing. Syncing is a remote write. Installing the SDK or compiling your code does not create an agent.

## Define and sync the agent

Install the SDK in a TypeScript project that runs on Bun. The 0.2 release uses Effect 4; follow the SDK's peer dependency when updating.

```sh
bun add @onkeiki/agents@0.2.0 effect@4.2.1
```

Save as `sync.ts`. Set `KEIKI_API_KEY` and `KEIKI_SMS_LINE` in your local environment. `resolveNumber` satisfies the SDK's outbound SMS resolver; it does not attach an iMessage line to the agent.

```ts
import { AUTO_MODEL, create } from '@onkeiki/agents'
import { Effect } from 'effect'

const apiKey = process.env.KEIKI_API_KEY
const line = process.env.KEIKI_SMS_LINE
if (!apiKey || !line) throw new Error('Set KEIKI_API_KEY and KEIKI_SMS_LINE')

const kit = create({
  name: 'Hours test agent',
  apiKey,
  resolveNumber: () => Effect.succeed(line),
  agent: {
    model: AUTO_MODEL,
    maxSteps: 5,
    historyLimit: 20,
    systemPrompt: () => [
      'You answer questions about a demo store over text.',
      'The demo store opens Monday through Friday, 9 am to 5 pm Eastern time.',
      'If asked about anything else, say you only know the opening hours.',
      'Do not claim to have placed orders or changed customer accounts.',
    ].join(' '),
    tools: [],
  },
})

await kit.sync()
```

Run `bun run sync.ts`. Open the agent in the dashboard, check its configuration, and use Live Test to check the prompt before connecting a customer-facing line.

## Test iMessage delivery

1. Open the agent's **Channels** tab and attach your test iMessage line. `kit.sync()` does not attach channels.
2. Send “What are your hours?” from your test device and confirm that the reply reaches the same thread and gives the hours. A dashboard test alone does not prove iMessage delivery.
3. If it works in Live Test but not on the device, check that the right agent is routed to the line and inspect its turn trace. If you want your own server to run the model instead, use the [external harness skill](../keiki-external-harness/SKILL.md).

Sources: [hosted agents SDK](https://onkeiki.com/docs/cloud-agents#quick-start), [iMessage channels](https://onkeiki.com/docs/channels#imessage).
