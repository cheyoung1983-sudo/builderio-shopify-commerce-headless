import type { NextApiRequest, NextApiResponse } from 'next'
import { readRawRequestBody } from '../../../lib/shopify/webhook-hmac.ts'
import {
  WgpEventStoreUnavailableError,
  getWgpWebhookSecret,
  normalizeWgpEventId,
  recordWgpEventOnce,
  summarizeWgpEvent,
  verifyWgpWebhookSignature,
} from '../../../lib/wholesale/wgp/webhook.ts'

/**
 * Next.js API Route: /api/webhooks/wgp
 *
 * Public HTTPS listener for WGP (Wholesale Gadget Parts) account webhooks:
 * `order.shipped`, `order.backordered`, `order.canceled`,
 * `stock.back_in_stock`, and the `ping` sent by WGP's "Send test".
 *
 * - POST only. The body parser is off so the signature is checked over the
 *   exact bytes WGP signed (HMAC-SHA256 of `timestamp.rawBody`, header
 *   `X-Webhook-Signature`, timestamp `X-Webhook-Timestamp` within 5 minutes),
 *   keyed with WGP_WEBHOOK_SECRET. No secret configured => 503, so nothing is
 *   accepted unsigned and WGP keeps retrying until the secret is set.
 * - Idempotent: each event id is recorded once (Redis SET NX, 30-day TTL). A
 *   retry with the same id gets 200 and changes nothing.
 * - Records only an allow-listed summary (ids, status, tracking, SKU, stock).
 *   Never logs, stores, or returns prices or the raw payload.
 * - Receive-and-record only: no WGP orders, no Shopify Admin writes, no
 *   catalog or inventory changes.
 * - Unknown event types are acknowledged (200) and recorded as unhandled.
 *
 * Not under /api/wholesale/*: that prefix sits behind the admin Basic Auth
 * guard in proxy.ts, which WGP cannot pass. /api/webhooks/* is outside the
 * proxy matcher and stays reachable during maintenance mode.
 */
export const config = {
  api: {
    bodyParser: false,
  },
}

const LOG = '[WGP Webhook]'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST for WGP webhooks.' })
  }

  let rawBody: Buffer | null
  try {
    rawBody = await readRawRequestBody(req)
  } catch {
    return res.status(413).json({ success: false, error: 'Webhook payload too large.' })
  }

  if (rawBody === null) {
    console.error(`${LOG} Could not read raw request body; refusing to verify a parsed or missing body.`)
    return res.status(500).json({ success: false, error: 'Unable to read raw webhook body.' })
  }

  const secret = getWgpWebhookSecret()
  if (!secret) {
    console.error(`${LOG} WGP_WEBHOOK_SECRET is not configured; rejecting delivery.`)
    return res.status(503).json({ success: false, error: 'WGP webhook receiver is not configured.' })
  }

  const verification = verifyWgpWebhookSignature(
    rawBody,
    req.headers['x-webhook-timestamp'],
    req.headers['x-webhook-signature'],
    secret
  )
  if (!verification.ok) {
    console.warn(`${LOG} Rejected delivery: ${verification.reason}`)
    return res.status(401).json({ success: false, error: 'Unauthorized: missing or invalid WGP webhook signature.' })
  }

  let event: any
  try {
    event = JSON.parse((rawBody as Buffer).toString('utf8'))
  } catch {
    return res.status(400).json({ success: false, error: 'Invalid JSON webhook payload.' })
  }
  if (!event || typeof event !== 'object' || Array.isArray(event)) {
    return res.status(400).json({ success: false, error: 'Invalid JSON webhook payload.' })
  }

  const headerId = Array.isArray(req.headers['x-webhook-id']) ? req.headers['x-webhook-id'][0] : req.headers['x-webhook-id']
  const eventId = normalizeWgpEventId(event.id) || normalizeWgpEventId(headerId)
  if (!eventId) {
    return res.status(400).json({ success: false, error: 'Invalid WGP webhook payload: missing event id.' })
  }

  const summary = summarizeWgpEvent(event, eventId)

  let recorded: boolean
  try {
    recorded = await recordWgpEventOnce(summary)
  } catch (err) {
    const reason = err instanceof WgpEventStoreUnavailableError ? 'store not configured' : 'store error'
    console.error(`${LOG} Could not record ${summary.type} ${eventId}: ${reason}`)
    // Non-2xx so WGP retries later with the same id.
    return res.status(503).json({ success: false, error: 'Temporarily unable to record the event.' })
  }

  const ref = summary.order_number ? ` order ${summary.order_number}` : summary.sku ? ` sku ${summary.sku}` : ''
  if (!recorded) {
    console.info(`${LOG} Duplicate ${summary.type} ${eventId}${ref}; already recorded.`)
    return res.status(200).json({ success: true, received: true, duplicate: true, id: eventId, type: summary.type })
  }

  console.info(`${LOG} Recorded ${summary.type} ${eventId}${ref}${summary.handled ? '' : ' (unhandled type, acknowledged)'}`)
  return res.status(200).json({
    success: true,
    received: true,
    duplicate: false,
    handled: summary.handled,
    id: eventId,
    type: summary.type,
  })
}
