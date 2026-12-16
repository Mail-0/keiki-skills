# iMessage skills for Claude Code, Cursor, and Codex

**Put your product in iMessage**

Keiki Skills is a free, open-source pack of Agent Skills for developers building on the [Keiki iMessage API](https://onkeiki.com/imessage-api). Give your coding assistant the instructions it needs to send a message, handle signed incoming turns, or build an agent your customers can text.

Bring your agent or build one on Keiki. Keiki runs the line, the conversation and the team inbox. On eligible lines, customers can pay with Apple Pay and approve actions with Face ID in the thread. Installing the skills alone does not connect an account, provision a line, or send anything.

## Install the skills

From your project root, run the Skills CLI and select the skills and coding assistants you want to use:

```sh
npx skills add Mail-0/keiki-skills
```

To install manually, clone the pack:

```sh
git clone https://github.com/Mail-0/keiki-skills.git /path/to/keiki-skills
```

Replace `/path/to/keiki-skills` with your checkout path in the commands below. Copy the skill folders, not just the individual `SKILL.md` files. Review them before installing, and don't overwrite any existing skill with the same name without checking it first.

| Assistant | Project directory | Copy command (run from your project root) |
| --- | --- | --- |
| Claude Code | `.claude/skills/` | `mkdir -p .claude/skills && cp -R /path/to/keiki-skills/skills/* .claude/skills/` |
| Cursor | `.cursor/skills/` | `mkdir -p .cursor/skills && cp -R /path/to/keiki-skills/skills/* .cursor/skills/` |
| Codex | `.agents/skills/` | `mkdir -p .agents/skills && cp -R /path/to/keiki-skills/skills/* .agents/skills/` |

If your session is already open, start a fresh one so it can discover the skills. Try: “Use keiki-imessage to show me how to send a test message. Don't send it yet.”

## Which skill should I use?

| Skill | Use it when you want to |
| --- | --- |
| [keiki-imessage](skills/keiki-imessage/SKILL.md) | Send text with the iMessage API or read recent messages in a known conversation. |
| [keiki-hosted-agent](skills/keiki-hosted-agent/SKILL.md) | Build an iMessage agent with `@onkeiki/agents` and let Keiki run it. |
| [keiki-external-harness](skills/keiki-external-harness/SKILL.md) | Keep the agent on your own server, verify incoming webhooks, and reply to a turn with `@onkeiki/channels`. |
| [keiki-mcp](skills/keiki-mcp/SKILL.md) | Connect your coding assistant to Keiki with OAuth and confirm which workspace it's using. |

For a real iMessage test, you'll need a Keiki account, an eligible line for your workflow, and a device or consenting recipient to test with. To work against your Keiki account from Claude Code, Cursor, or Codex, install the MCP connection separately using the [MCP skill](skills/keiki-mcp/SKILL.md).

This pack helps you build the integration. For going live, testing your agent, and setting up guardrails, see the companion [onKeiki/skills](https://github.com/onKeiki/skills) pack.

## Develop this pack

Run `npm ci && npm run check` with Node.js 24. The check validates Agent Skills frontmatter, compiles each TypeScript example against pinned SDK releases, and syntax-checks shell, JSON and JavaScript examples. It doesn't contact Keiki or send messages.

[MIT license](LICENSE) · [Keiki iMessage API](https://onkeiki.com/imessage-api) · [Template page](https://onkeiki.com/templates/keiki-skills)
