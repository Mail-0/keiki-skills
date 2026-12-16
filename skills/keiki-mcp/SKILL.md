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

Sources: [Code Mode MCP](https://onkeiki.com/docs/mcp-codemode), [Keiki MCP authentication](https://onkeiki.com/docs/mcp).
