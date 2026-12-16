---
name: keiki-mcp
description: Connect Claude Code, Cursor, or Codex to Keiki's Code Mode MCP server over OAuth. Use for workspace inspection and Keiki agent administration, not for attaching an external runtime's per-turn tools.
---

# Connect Keiki MCP

Use `https://onkeiki.com/mcp` to work with the Keiki dashboard from a coding assistant. This Streamable HTTP endpoint uses OAuth. It is separate from `/api/v1/harness/mcp`, which an external runtime uses for harness tools.

## Add the server

Claude Code:

```sh
claude mcp add --transport http keiki https://onkeiki.com/mcp
```

Run `/mcp` and complete Keiki sign-in when prompted.

Codex:

```sh
codex mcp add keiki --url https://onkeiki.com/mcp
codex mcp login keiki
```

Cursor: merge this entry into the project's `.cursor/mcp.json`, preserving any other servers. Open the MCP settings and complete Keiki sign-in there.

```json
{
  "mcpServers": {
    "keiki": {
      "url": "https://onkeiki.com/mcp"
    }
  }
}
```

## Confirm the workspace before using tools

1. After signing in, look for the Code Mode tools `search` and `execute`. Use `search` to discover operation signatures rather than guessing a tool name or argument.
2. In `execute`, use this read-only program to check the organization. If it's not the expected workspace, stop and reconnect to the right account. Do not switch workspaces to satisfy an automated step.

```js
async () => {
  const { org } = await keiki.current_context({})
  return org
}
```

3. For an authorized write, show the user exactly what will change and get confirmation. Check the organization again within the same program before applying the confirmed write. Access follows the signed-in account's permissions. Do not paste or store OAuth bearer tokens in project files.
4. If authentication fails, confirm you used the account-level endpoint above, not the harness endpoint, and complete OAuth in the client again.

## Create and test a Keiki Cloud agent

1. Agree with the user on the agent's name and instructions. Choose a stable `external_ref` unique to this deployment in the workspace. Reusing it updates the same agent. Only workspace owners and admins can use `deploy_agent`.
2. After confirmation, use Code Mode `execute` to create the agent without channels. Replace the workspace ID, reference, and example instructions with the confirmed values.

   ```js
   async () => {
     const { org, user } = await keiki.current_context({})
     if (org.id !== "<confirmed workspace ID>") throw new Error("Wrong Keiki workspace")
     if (user.role !== "owner" && user.role !== "admin") throw new Error("Owner or admin access required")

     return keiki.deploy_agent({
       external_ref: "<confirmed deployment ref>",
       agent: {
         name: "Order support",
         system_prompt: "Help customers track orders. Ask for the order number if it's missing. Never invent a shipping date."
       }
     })
   }
   ```

3. Use the returned `deployment.agent.id` to test the reply. This delivers nothing to a line, but configured tools run for real. Use test data and get permission before exercising tools that can affect external systems.

   ```js
   async () => keiki.talk_to_agent({ agent: "<agent ID>", message: "Where’s my order?" })
   ```

   If the call returns a `jobId`, check it with `keiki.check_job({ jobId })`. If the instructions need changes, redeploy with the same `external_ref` and updated `agent.system_prompt`, then repeat the test with `fresh: true` in the `talk_to_agent` arguments. This clears your prior MCP test thread with that agent instead of continuing it.

## Go live only when requested

1. Use `keiki.list_channel_types({})` to check the fields for the requested channel. Connecting channels requires an active plan. The `imessage` option can buy a recurring line: get explicit approval before running it. Have the user handle SMS line setup, provider consent when required, and any `deployment.missingSecrets` in the dashboard. Never ask for tokens or secret values in chat.
2. After approval, recheck `current_context` in the same program and redeploy with the same `external_ref`, `agent: {}` to keep the agent unchanged, and the approved `channels`. This example enables only the HTTP API:

   ```js
   async () => {
     const { org } = await keiki.current_context({})
     if (org.id !== "<confirmed workspace ID>") throw new Error("Wrong Keiki workspace")

     return keiki.deploy_agent({
       external_ref: "<confirmed deployment ref>",
       agent: {},
       channels: [{ type: "api" }]
     })
   }
   ```

3. Inspect `channelResults` for payment or setup errors. Call `keiki.get_deployment({ externalRef: "<confirmed deployment ref>" })` with the same reference and verify the requested channel is `connected` before reporting that the agent is live.

Sources: [Build a new agent](https://onkeiki.com/docs/build-agent), [Keiki setup guide](https://onkeiki.com/setup.md), [Code Mode MCP](https://onkeiki.com/docs/mcp-codemode), [Keiki MCP authentication](https://onkeiki.com/docs/mcp).
