/**
 * WGP (Wholesale Gadget Parts, wgp.com) webhook receiver helpers. Server-only.
 *
 * Source: WGP API doc, section 14 "Webhooks - /webhooks" (Ryan's copy of the
 * WGP v1 API doc, saved Nov 15, 2026). What the doc says, and what this file
 * relies on:
 *
 * - Events: `order.shipped`, `order.backordered`, `order.canceled`,
 *   `stock.back_in_stock`, plus a `ping` sent by "Send test".
 * - Body: `{ id: "evt_...", type, created_at, data }`. Order events carry
 *   `data.order` (same fields as `GET /orders/{order_number}`);
 *   `stock.back_in_stock` carries `data.product` (`sku`, `name`, `stock`).
 * - Headers: `X-Webhook-Id`, `X-Webhook-Event`, `X-Webhook-Timestamp`,
 *   `X-Webhook-Signature`.
 * - Signature: lowercase hex HMAC-SHA256 of `timestamp + "." + rawBody`, keyed
 *   with the webhook secret WGP shows once when the webhook is added. Reject a
 *   bad signature or a timestamp more than 5 minutes old.
 * - Any 2xx acknowledges. Anything else is retried with growing gaps, and a
 *   retry has the same `id`.
 *
 * Secret: WGP_WEBHOOK_SECRET (env only, never committed).
 *
 * Privacy: `data.order` may include WGP dealer prices. Nothing here logs,
 * stores, or returns the raw payload. Only an allow-listed summary (event id,
 * type, order number, status, tracking, SKU, stock) is kept.
 */
import crypto from 'node:crypto'
import { Redis } from '@upstash/redis'

if (typeof window !== 'undefined') {
  throw new Error('lib/wholesale/wgp/webhook is server-only and must not be bundled for the browser.')
}

type Env = Record<string, string | undefined>

/** Events WGP documents for webhooks, plus the `ping` sent by "Send test". */
export const WGP_ORDER_EVENTS = ['order.shipped', 'order.backordered', 'order.canceled'] as const
export const WGP_STOCK_EVENTS = ['stock.back_in_stock'] as const
export const WGP_HANDLED_EVENTS: readonly string[] = [...WGP_ORDER_EVENTS, ...WGP_STOCK_EVENTS, 'ping']

/** WGP: reject a request whose timestamp is more than 5 minutes old. */
export const WGP_SIGNATURE_TOLERANCE_SECONDS = 300

/** How long an event id is remembered for de-duplication (WGP retries for days). */
export const WGP_EVENT_TTL_SECONDS = 60 * 60 * 24 * 30
export const WGP_EVENT_KEY_PREFIX = 'wgp:webhook:event:'
export const WGP_RECENT_EVENTS_KEY = 'wgp:webhook:recent'
const RECENT_EVENTS_LIMIT = 200

export function getWgpWebhookSecret(env: Env = process.env): string {
  const value = env.WGP_WEBHOOK_SECRET
  if (!value || value === 'undefined') return ''
  return value.trim()
}

function headerValue(value: string | string[] | undefined | null): string {
  const v = Array.isArray(value) ? value[0] : value
  return typeof v === 'string' ? v.trim() : ''
}

/** Lowercase hex HMAC-SHA256 of `${timestamp}.${rawBody}` (useful for tests/fixtures). */
export function computeWgpWebhookSignature(timestamp: string, rawBody: string | Buffer, secret: string): string {
  const body = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody
  return crypto
    .createHmac('sha256', secret)
    .update(new Uint8Array(Buffer.from(`${timestamp}.`, 'utf8')))
    .update(new Uint8Array(body))
    .digest('hex')
}

export type WgpSignatureResult =
  | { ok: true }
  | { ok: false; reason: 'no_secret' | 'missing_headers' | 'stale_timestamp' | 'bad_signature' }

/**
 * Verifies a WGP delivery exactly as the WGP doc describes, over the raw bytes
 * received. Fails closed when the secret is not configured.
 */
export function verifyWgpWebhookSignature(
  rawBody: Buffer | string | null | undefined,
  timestampHeader: string | string[] | undefined | null,
  signatureHeader: string | string[] | undefined | null,
  secret: string = getWgpWebhookSecret(),
  nowSeconds: number = Math.floor(Date.now() / 1000)
): WgpSignatureResult {
  if (!secret) return { ok: false, reason: 'no_secret' }
  const timestamp = headerValue(timestampHeader)
  const signature = headerValue(signatureHeader).toLowerCase()
  if (!timestamp || !signature || rawBody === null || rawBody === undefined) {
    return { ok: false, reason: 'missing_headers' }
  }
  if (!/^\d{1,12}$/.test(timestamp)) return { ok: false, reason: 'stale_timestamp' }
  if (Math.abs(nowSeconds - Number(timestamp)) > WGP_SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: 'stale_timestamp' }
  }
  if (!/^[0-9a-f]{64}$/.test(signature)) return { ok: false, reason: 'bad_signature' }

  const expected = new Uint8Array(Buffer.from(computeWgpWebhookSignature(timestamp, rawBody, secret), 'hex'))
  const received = new Uint8Array(Buffer.from(signature, 'hex'))
  if (expected.length !== received.length) return { ok: false, reason: 'bad_signature' }
  return crypto.timingSafeEqual(expected, received) ? { ok: true } : { ok: false, reason: 'bad_signature' }
}

function str(value: unknown, max = 200): string | null {
  if (typeof value === 'string') return value.slice(0, max)
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

function int(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : null
}

export interface WgpShipmentSummary {
  carrier: string | null
  tracking_number: string | null
  tracking_url: string | null
}

/**
 * The only fields ever stored or returned. No prices, costs, totals, line
 * items, addresses, customer keys, or the raw payload.
 */
export interface WgpEventSummary {
  id: string
  type: string
  handled: boolean
  created_at: string | null
  received_at: string
  order_number?: string | null
  order_status?: string | null
  shipments?: WgpShipmentSummary[]
  sku?: string | null
  product_name?: string | null
  stock?: number | null
}

export function summarizeWgpEvent(event: any, eventId: string, receivedAt: Date = new Date()): WgpEventSummary {
  const type = str(event?.type, 64) || 'unknown'
  const summary: WgpEventSummary = {
    id: eventId,
    type,
    handled: WGP_HANDLED_EVENTS.includes(type),
    created_at: str(event?.created_at, 64),
    received_at: receivedAt.toISOString(),
  }

  if ((WGP_ORDER_EVENTS as readonly string[]).includes(type)) {
    const order = event?.data?.order
    summary.order_number = str(order?.order_number, 64)
    summary.order_status = str(order?.status, 64)
    if (type === 'order.shipped') {
      const shipments = Array.isArray(order?.shipments) ? order.shipments.slice(0, 20) : []
      summary.shipments = shipments.map((s: any) => ({
        carrier: str(s?.carrier, 64),
        tracking_number: str(s?.tracking_number, 128),
        tracking_url: str(s?.tracking_url, 500),
      }))
    }
  } else if ((WGP_STOCK_EVENTS as readonly string[]).includes(type)) {
    const product = event?.data?.product
    summary.sku = str(product?.sku, 64)
    summary.product_name = str(product?.name, 200)
    summary.stock = int(product?.stock)
  }

  return summary
}

/** Thrown when durable storage is required (production) but not configured. */
export class WgpEventStoreUnavailableError extends Error {
  constructor() {
    super('WGP webhook event store unavailable: Redis (UPSTASH_REDIS_REST_URL/TOKEN or KV_REST_API_URL/TOKEN) is required in production')
    this.name = 'WgpEventStoreUnavailableError'
  }
}

const memoryEvents = new Map<string, { value: string; expiresAt: number }>()
const memoryRecent: string[] = []

/** Test helper: clears the in-memory store used outside production. */
export function resetWgpEventMemoryStore(): void {
  memoryEvents.clear()
  memoryRecent.length = 0
}

function envString(value: string | undefined): string {
  if (!value || value === 'undefined') return ''
  return value.trim()
}

/**
 * Same-source Redis REST credentials: a complete Upstash pair, else a complete
 * KV pair. Empty or whitespace-only values are unset. Never mixes one source's
 * URL with the other source's token.
 */
export function resolveWgpRedisCredentials(env: Env = process.env): { url: string; token: string } | null {
  const upstashUrl = envString(env.UPSTASH_REDIS_REST_URL)
  const upstashToken = envString(env.UPSTASH_REDIS_REST_TOKEN)
  if (upstashUrl && upstashToken) return { url: upstashUrl, token: upstashToken }

  const kvUrl = envString(env.KV_REST_API_URL)
  const kvToken = envString(env.KV_REST_API_TOKEN)
  if (kvUrl && kvToken) return { url: kvUrl, token: kvToken }

  return null
}

type WgpRedisClient = Pick<Redis, 'set' | 'lpush' | 'ltrim' | 'get'>
let redisClientFactory: ((opts: { url: string; token: string }) => WgpRedisClient) | null = null

/** Test helper: inject a Redis client factory. Pass null to restore. */
export function setWgpRedisClientFactoryForTests(
  factory: ((opts: { url: string; token: string }) => WgpRedisClient) | null
): void {
  redisClientFactory = factory
}

function getRedis(env: Env = process.env): WgpRedisClient | null {
  const creds = resolveWgpRedisCredentials(env)
  if (!creds) {
    if (env.NODE_ENV === 'production') throw new WgpEventStoreUnavailableError()
    return null
  }
  return (redisClientFactory ?? ((opts) => new Redis(opts)))(creds)
}

/**
 * Records the summary once per event id. Returns `false` when the id was
 * already recorded (a WGP retry or replay), so the caller applies nothing twice.
 * Atomic in Redis (SET NX). Outside production without Redis, uses memory.
 */
export async function recordWgpEventOnce(summary: WgpEventSummary, env: Env = process.env): Promise<boolean> {
  const key = WGP_EVENT_KEY_PREFIX + summary.id
  const value = JSON.stringify(summary)
  const redis = getRedis(env)

  if (redis) {
    const created = await redis.set(key, value, { nx: true, ex: WGP_EVENT_TTL_SECONDS })
    if (created === null) return false
    try {
      await redis.lpush(WGP_RECENT_EVENTS_KEY, summary.id)
      await redis.ltrim(WGP_RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1)
    } catch {
      // The recent-ids list is a convenience index only; the event is recorded.
    }
    return true
  }

  const now = Date.now()
  const existing = memoryEvents.get(key)
  if (existing && existing.expiresAt > now) return false
  memoryEvents.set(key, { value, expiresAt: now + WGP_EVENT_TTL_SECONDS * 1000 })
  memoryRecent.unshift(summary.id)
  memoryRecent.length = Math.min(memoryRecent.length, RECENT_EVENTS_LIMIT)
  return true
}

/** Reads a recorded summary (memory store outside production; Redis otherwise). */
export async function getRecordedWgpEvent(id: string, env: Env = process.env): Promise<WgpEventSummary | null> {
  const key = WGP_EVENT_KEY_PREFIX + id
  const redis = getRedis(env)
  if (redis) {
    const raw = await redis.get<string | WgpEventSummary>(key)
    if (!raw) return null
    return typeof raw === 'string' ? (JSON.parse(raw) as WgpEventSummary) : raw
  }
  const entry = memoryEvents.get(key)
  return entry && entry.expiresAt > Date.now() ? (JSON.parse(entry.value) as WgpEventSummary) : null
}

/** Event ids are opaque strings like `evt_9f2KxQ...`; keep them to a safe charset. */
export function normalizeWgpEventId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const id = value.trim()
  return /^[A-Za-z0-9_.:-]{1,128}$/.test(id) ? id : null
}
