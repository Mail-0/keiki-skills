---
name: keiki-imessage
description: Send iMessage text programmatically with the Keiki developer messaging API, find dedicated line connections, or read recent inbound and outbound messages from a Keiki conversation. Use for direct messaging without running an agent turn.
---

# Send and read iMessages with Keiki

Use this API when the application already knows what to send. To reply inside a signed inbound turn, use the [external harness skill](../keiki-external-harness/SKILL.md) instead. To let Keiki decide what to say, use the [hosted agent skill](../keiki-hosted-agent/SKILL.md).

## Set up a test

1. Confirm the intended Keiki workspace and attach an eligible dedicated iMessage line. For a real send, confirm the line, exact recipient and text with the user first. Use a device or recipient who expects the message.
2. Use a developer bearer key from the intended workspace. Reads require `messaging:read` or `messaging:write`; sends require `messaging:write`. Agent-scoped keys see connections routed to that agent. Keep the key in the server environment as `KEIKI_API_KEY`, not in source or browser code.
3. Find the line in `GET /api/v1/developer/messaging/connections`. Use the connection's Keiki ID, not the phone number of the line. For an existing conversation, use `GET /connections/{connectionId}/destinations` under the same messaging base.

```sh
curl --fail-with-body 'https://onkeiki.com/api/v1/developer/messaging/connections' \
  -H "Authorization: Bearer ${KEIKI_API_KEY:?Set KEIKI_API_KEY in your environment}"
```

## Send a test message

Set `KEIKI_CONNECTION_ID` to the discovered ID and `KEIKI_TEST_RECIPIENT` to your consenting test number in E.164 format. Set `KEIKI_SEND_KEY` to a new ID for this logical message. Reuse that key with the exact same target and body on retry, including after an ambiguous timeout. A new key means a new send.

```sh
curl --fail-with-body 'https://onkeiki.com/api/v1/developer/messaging/messages' \
  -H "Authorization: Bearer ${KEIKI_API_KEY:?Set KEIKI_API_KEY}" \
  -H 'Content-Type: application/json' \
  -H "Idempotency-Key: ${KEIKI_SEND_KEY:?Set KEIKI_SEND_KEY}" \
  --data "{\"target\":{\"connectionId\":\"${KEIKI_CONNECTION_ID:?Set KEIKI_CONNECTION_ID}\",\"recipient\":\"${KEIKI_TEST_RECIPIENT:?Set KEIKI_TEST_RECIPIENT}\"},\"text\":\"This is a Keiki iMessage test.\"}"
```

For an existing conversation, change the target to `{ "conversationId": "<keiki-conversation-id>" }` instead. Don't mix selectors. A successful API response is not a read receipt. Check the test device before reporting delivery, and don't work around opt-outs or a recipient-reply requirement by changing lines or keys.

## Read replies

Have the test recipient reply. Given its Keiki conversation ID, read `GET /api/v1/developer/messaging/conversations/{conversationId}/messages`. The response includes `messages` with a `direction`, `text`, and `deliveryStatus` for each row. Use `nextCursor` as the next request's `cursor` when present. For live processing rather than reading history, route the line to a hosted agent or external harness.

Sources: [iMessage API quickstart](https://onkeiki.com/imessage-api), [developer messaging reference](https://onkeiki.com/docs/agent-api#send-through-a-connected-channel), [line setup](https://onkeiki.com/docs/channels#imessage).
