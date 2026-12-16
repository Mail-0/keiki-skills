---
name: keiki-external-harness
description: Connect an existing agent or webhook server to a Keiki iMessage line using an external push harness, verify signed requests with @onkeiki/channels, and reply or complete the turn with its scoped token.
---

# Receive signed iMessage turns on your server

Keiki receives the channel message and dispatches a signed turn to your public HTTPS endpoint. Your app runs the model and tools; Keiki delivers replies to the thread. Use this path when the model loop must stay on your infrastructure.

## Configure a dedicated test connection

1. Set the Keiki agent to the `external` harness, with `mode: "push"` and `dispatchUrl` set to the final HTTPS route on your server. See [Configure an agent](https://onkeiki.com/docs/external-harness#configure-an-agent). Attach an iMessage line in the agent's Channels tab.
2. Choose an authentication mode. Without an agent signing secret, use Keiki's Ed25519 platform signature and public key discovery. If you configured a signing secret, put the same value in your server's secret store as `KEIKI_SIGNING_SECRET`; don't put it in deployment files or logs.
3. Install `@onkeiki/channels@0.1.7`. Pass the unmodified request body and original headers to the verifier before acting on anything. Authenticate the inbound dispatch separately from the outbound turn API: the outbound bearer is the verified dispatch's short-lived turn token, not a developer key.

## Verify and enqueue

Mount only on your POST dispatch route. Bind this example to one configured agent and supply a durable enqueue function that atomically deduplicates by turn ID and protects the stored token. Acknowledge only after the job is persisted. Keiki retries some failures and times out each push after 10 seconds, so don't make it wait for the model.

```ts
import {
  completeWithRetry,
  createTurnClient,
  KeikiSignatureError,
  verifyKeikiDispatch,
  type KeikiTurn,
} from '@onkeiki/channels'

type Job = { turn: KeikiTurn; turnToken: string }

export async function receiveTurn(
  request: Request,
  agentId: string,
  enqueueOnce: (job: Job) => Promise<void>,
): Promise<Response> {
  try {
    const event = await verifyKeikiDispatch(
      { rawBody: await request.text(), headers: request.headers },
      { turnKeys: {} },
    )
    if (event.kind !== 'turn') return new Response(null, { status: 204 })
    if (event.turn.agentId !== agentId) return new Response(null, { status: 403 })

    await enqueueOnce({ turn: event.turn, turnToken: event.turnToken })
    return new Response(null, { status: 202 })
  } catch (error) {
    if (error instanceof KeikiSignatureError) return new Response(null, { status: 401 })
    return new Response(null, { status: 503 })
  }
}

export async function acknowledgeTestMessage({ turn, turnToken }: Job): Promise<void> {
  const client = createTurnClient({ turnUrl: turn.keiki.turnUrl, turnToken })
  const shouldReply = !turn.heldBack && !turn.silent && !turn.quietLoop
    && turn.messages.some(message => !message.silent && !('notice' in message) && message.text.trim())
  const send = shouldReply
    ? await client.message('Thanks, your test message reached the agent.', {
        idempotencyKey: 'test-ack-' + turn.turnId,
      })
    : undefined
  const result = await completeWithRetry(client, send && !send.ok
    ? { status: 'failed', error: 'message_delivery_failed:' + send.code }
    : { status: 'completed' })
  if (!result.ok && result.code !== 'turn_closed') {
    throw new Error('Could not complete Keiki turn: ' + result.code)
  }
}
```

`turnKeys: {}` opts into platform signature verification when there is no signing secret. With `KEIKI_SIGNING_SECRET` set, the SDK uses HMAC verification instead. The example ignores other verified event kinds; a model loop should also handle cancellations and drain arrivals as described in the external harness docs. For model input, use `keikiMessagesPrompt` or the appropriate adapter to preserve screening notes. Keep tokens, webhook bodies and model input out of diagnostic logs.

First verify that unsigned requests cannot enqueue jobs. Then text an attached test line and confirm one reply reaches the thread. If not, check the trace for routing, signature rejection, timeout, or delivery failure. A webhook 2xx proves acceptance, not delivery.

Sources: [external harness docs](https://onkeiki.com/docs/external-harness), [turn API](https://onkeiki.com/docs/external-harness#turn-scoped-api).
