const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

/**
 * /api/webhooks/wgp: public listener for WGP (Wholesale Gadget Parts) account
 * webhooks. Signature, timestamp, event names and payload shape follow WGP's
 * API doc, section 14 "Webhooks". Each scenario runs the real handler in a
 * child Node process with a mock req/res (same harness style as
 * tests/pages-api-moved-routes.test.js).
 */
const repoRoot = path.resolve(__dirname, '..')
const ROUTE = 'pages/api/webhooks/wgp.ts'
const LIB = 'lib/wholesale/wgp/webhook.ts'
const url = (p) => pathToFileURL(path.join(repoRoot, p)).href
const SECRET = 'wgp_test_webhook_secret'

function run(body, env = {}) {
  const script = `
    const { Readable } = await import('node:stream')
    const crypto = await import('node:crypto')
    const logs = []
    for (const level of ['log', 'info', 'warn', 'error']) {
      console[level] = (...args) => logs.push(args.map(String).join(' '))
    }
    const out = (v) => process.stdout.write(JSON.stringify(v) + '\\n')
    const mod = await import(${JSON.stringify(url(ROUTE))})
    const lib = await import(${JSON.stringify(url(LIB))})
    const SECRET = ${JSON.stringify(SECRET)}
    function mkReq({ method = 'POST', headers = {}, body, parsedBody } = {}) {
      const chunks = body === undefined ? [] : [Buffer.isBuffer(body) ? body : Buffer.from(body)]
      const r = Readable.from(chunks)
      r.method = method; r.url = '/api/webhooks/wgp'; r.headers = headers; r.query = {}
      if (parsedBody !== undefined) r.body = parsedBody
      return r
    }
    function mkRes() {
      const res = { statusCode: 200, headers: {}, body: undefined }
      res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; return res }
      res.status = (c) => { res.statusCode = c; return res }
      res.json = (b) => { res.body = b; return res }
      res.end = (b) => { if (b !== undefined) res.body = String(b); return res }
      return res
    }
    const sign = (ts, raw, secret = SECRET) => crypto.createHmac('sha256', secret).update(ts + '.' + raw).digest('hex')
    const now = () => String(Math.floor(Date.now() / 1000))
    async function deliver(event, { ts = now(), sig, raw, headers = {}, method = 'POST' } = {}) {
      const body = raw !== undefined ? raw : JSON.stringify(event)
      const h = {
        'content-type': 'application/json',
        'x-webhook-id': event && event.id,
        'x-webhook-event': event && event.type,
        'x-webhook-timestamp': ts,
        'x-webhook-signature': sig !== undefined ? sig : sign(ts, body),
        ...headers,
      }
      const res = mkRes()
      await mod.default(mkReq({ method, headers: h, body }), res)
      return { status: res.statusCode, body: res.body }
    }
    ${body}
  `
  const outText = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', script], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      UPSTASH_REDIS_REST_URL: '',
      UPSTASH_REDIS_REST_TOKEN: '',
      KV_REST_API_URL: '',
      KV_REST_API_TOKEN: '',
      WGP_WEBHOOK_SECRET: SECRET,
      ...env,
    },
  })
  return JSON.parse(outText.trim().split('\n').pop())
}

// Shaped like WGP's documented example, with price-like fields added to prove
// they are never stored, logged, or echoed back.
const shipped = {
  id: 'evt_9f2KxQship1',
  type: 'order.shipped',
  created_at: '2026-11-14T16:05:00-06:00',
  customer_key: 'CUSTOMER_KEY_SHOULD_NOT_LEAK',
  data: {
    order: {
      order_number: '1001234',
      status: 'Completed',
      subtotal: 987.65,
      total: 1012.34,
      items: [{ sku: 'AP05109', qty: 13, price: 43.21, dealer_price: 43.21 }],
      shipments: [{ carrier: 'FedEx', tracking_number: '123456789012', tracking_url: 'https://www.fedex.com/track/123456789012' }],
    },
  },
}

describe('WGP webhook route: method, config and fail-closed secret', () => {
  test('route file exists at pages/api/webhooks/wgp.ts with the body parser off', () => {
    const r = run(`out({ cfg: mod.config })`)
    expect(r.cfg).toEqual({ api: { bodyParser: false } })
  })

  test('non-POST is rejected with 405 and Allow: POST', () => {
    const r = run(`
      const res = mkRes()
      await mod.default(mkReq({ method: 'GET' }), res)
      out({ status: res.statusCode, allow: res.headers.allow })
    `)
    expect(r).toEqual({ status: 405, allow: 'POST' })
  })

  test('without WGP_WEBHOOK_SECRET every delivery is refused (503), never accepted unsigned', () => {
    const r = run(`out(await deliver(${JSON.stringify(shipped)}))`, { WGP_WEBHOOK_SECRET: '' })
    expect(r.status).toBe(503)
  })
})

describe('WGP webhook route: signature (HMAC-SHA256 of timestamp.rawBody)', () => {
  test('a correctly signed delivery is accepted', () => {
    const r = run(`out(await deliver(${JSON.stringify(shipped)}))`)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ success: true, received: true, duplicate: false, handled: true, id: shipped.id, type: 'order.shipped' })
  })

  test('forged, missing, wrong-secret and re-serialized signatures get 401', () => {
    const r = run(`
      const ev = ${JSON.stringify(shipped)}
      const raw = '{ "id": "evt_raw1",\\n  "type": "order.canceled", "data": { "order": { "order_number": "1", "note": "caf\\u00e9" } } }'
      const ts = now()
      const reserialized = sign(ts, JSON.stringify(JSON.parse(raw)))
      out({
        forged: (await deliver(ev, { sig: 'a'.repeat(64) })).status,
        garbage: (await deliver(ev, { sig: 'not-hex' })).status,
        missingSig: (await deliver(ev, { sig: '' })).status,
        missingTs: (await deliver(ev, { ts: '' })).status,
        wrongSecret: (await deliver(ev, { sig: sign(now(), JSON.stringify(ev), 'other') })).status,
        reserialized: (await deliver(null, { raw, ts, sig: reserialized })).status,
        rawOk: (await deliver(null, { raw, ts, sig: sign(ts, raw) })).status,
      })
    `)
    expect(r).toEqual({ forged: 401, garbage: 401, missingSig: 401, missingTs: 401, wrongSecret: 401, reserialized: 401, rawOk: 200 })
  })

  test('timestamps more than 5 minutes old or ahead are rejected', () => {
    const r = run(`
      const ev = ${JSON.stringify(shipped)}
      const old = String(Math.floor(Date.now() / 1000) - 301)
      const future = String(Math.floor(Date.now() / 1000) + 301)
      const edge = String(Math.floor(Date.now() / 1000) - 290)
      out({
        old: (await deliver(ev, { ts: old })).status,
        future: (await deliver(ev, { ts: future })).status,
        edge: (await deliver(ev, { ts: edge })).status,
      })
    `)
    expect(r).toEqual({ old: 401, future: 401, edge: 200 })
  })
})

describe('WGP webhook route: events, idempotency and privacy', () => {
  test('all four WGP events and the test ping are acknowledged and handled', () => {
    const r = run(`
      const events = [
        { id: 'evt_a1', type: 'order.shipped', created_at: '2026-11-14T16:05:00-06:00', data: { order: { order_number: '1001', status: 'Completed', shipments: [] } } },
        { id: 'evt_a2', type: 'order.backordered', created_at: '2026-11-14T16:05:00-06:00', data: { order: { order_number: '1002', status: 'Backordered' } } },
        { id: 'evt_a3', type: 'order.canceled', created_at: '2026-11-14T16:05:00-06:00', data: { order: { order_number: '1003', status: 'Canceled' } } },
        { id: 'evt_a4', type: 'stock.back_in_stock', created_at: '2026-11-14T16:05:00-06:00', data: { product: { sku: 'AP05109', name: 'iPhone 13 Incell LCD', stock: 42, price: 43.21 } } },
        { id: 'evt_a5', type: 'ping', created_at: '2026-11-14T16:05:00-06:00', data: {} },
      ]
      const results = []
      for (const ev of events) {
        const res = await deliver(ev)
        results.push({ status: res.status, handled: res.body.handled, type: res.body.type, rec: await lib.getRecordedWgpEvent(ev.id) })
      }
      out(results)
    `)
    expect(r.map((x) => [x.status, x.handled, x.type])).toEqual([
      [200, true, 'order.shipped'],
      [200, true, 'order.backordered'],
      [200, true, 'order.canceled'],
      [200, true, 'stock.back_in_stock'],
      [200, true, 'ping'],
    ])
    expect(r[1].rec).toMatchObject({ order_number: '1002', order_status: 'Backordered' })
    expect(r[2].rec).toMatchObject({ order_number: '1003', order_status: 'Canceled' })
    expect(r[3].rec).toMatchObject({ sku: 'AP05109', product_name: 'iPhone 13 Incell LCD', stock: 42 })
    expect(r[3].rec).not.toHaveProperty('price')
  })

  test('a retry with the same event id is acknowledged but recorded only once', () => {
    const r = run(`
      const ev = ${JSON.stringify(shipped)}
      const first = await deliver(ev)
      const retry = await deliver(ev)
      const retryOtherTs = await deliver(ev, { ts: String(Math.floor(Date.now() / 1000) - 60) })
      const rec = await lib.getRecordedWgpEvent(ev.id)
      out({ first, retry, retryOtherTs, rec })
    `)
    expect(r.first.status).toBe(200)
    expect(r.first.body.duplicate).toBe(false)
    expect(r.retry.status).toBe(200)
    expect(r.retry.body.duplicate).toBe(true)
    expect(r.retryOtherTs.body.duplicate).toBe(true)
    expect(r.rec).toMatchObject({ id: shipped.id, type: 'order.shipped', order_number: '1001234', order_status: 'Completed' })
    expect(r.rec.shipments).toEqual([{ carrier: 'FedEx', tracking_number: '123456789012', tracking_url: 'https://www.fedex.com/track/123456789012' }])
  })

  test('unknown event types are acknowledged (200) without failing the delivery', () => {
    const r = run(`out(await deliver({ id: 'evt_new1', type: 'order.something_new', data: { order: { order_number: '9' } } }))`)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ received: true, handled: false, type: 'order.something_new' })
  })

  test('a signed payload with no event id is rejected (400); invalid JSON is rejected (400)', () => {
    const r = run(`
      out({
        noId: (await deliver({ type: 'order.shipped', data: {} }, { headers: { 'x-webhook-id': '' } })).status,
        badJson: (await deliver(null, { raw: '{not json' })).status,
      })
    `)
    expect(r).toEqual({ noId: 400, badJson: 400 })
  })

  test('prices, customer_key and the raw payload never reach logs, the response, or the stored record', () => {
    const r = run(`
      const ev = ${JSON.stringify(shipped)}
      const res = await deliver(ev)
      await deliver(ev)
      await deliver(ev, { sig: 'a'.repeat(64) })
      const rec = await lib.getRecordedWgpEvent(ev.id)
      out({ text: JSON.stringify({ logs, res, rec }), logs })
    `)
    for (const leaked of ['987.65', '1012.34', '43.21', 'dealer_price', 'subtotal', 'CUSTOMER_KEY_SHOULD_NOT_LEAK', 'customer_key', SECRET]) {
      expect(r.text).not.toContain(leaked)
    }
    expect(r.logs.some((l) => l.includes('order.shipped') && l.includes('evt_9f2KxQship1'))).toBe(true)
  })

  test('in production without Redis the event is not acknowledged (503) so WGP retries', () => {
    const r = run(`out(await deliver(${JSON.stringify(shipped)}))`, { NODE_ENV: 'production' })
    expect(r.status).toBe(503)
  })

  test('a parsed request body is refused with 500, not 401, because the raw bytes are gone', () => {
    const r = run(`
      const ev = ${JSON.stringify(shipped)}
      const ts = now()
      const raw = JSON.stringify(ev)
      const h = {
        'content-type': 'application/json',
        'x-webhook-id': ev.id,
        'x-webhook-event': ev.type,
        'x-webhook-timestamp': ts,
        'x-webhook-signature': sign(ts, raw),
      }
      const res = mkRes()
      await mod.default(mkReq({ headers: h, body: raw, parsedBody: {} }), res)
      out({ status: res.statusCode, body: res.body })
    `)
    expect(r.status).toBe(500)
    expect(r.body).toEqual({ success: false, error: 'Unable to read raw webhook body.' })
  })

  test('Redis url and token are paired from the same source; production still requires a complete pair', () => {
    const r = run(`
      const kvOnly = {
        NODE_ENV: 'production',
        KV_REST_API_URL: 'https://kv.example.com',
        KV_REST_API_TOKEN: 'kv-token',
      }
      const mismatch = {
        NODE_ENV: 'production',
        UPSTASH_REDIS_REST_URL: 'https://upstash.example.com',
        KV_REST_API_TOKEN: 'kv-token',
      }
      const both = {
        NODE_ENV: 'production',
        UPSTASH_REDIS_REST_URL: 'https://upstash.example.com',
        UPSTASH_REDIS_REST_TOKEN: 'upstash-token',
        KV_REST_API_URL: 'https://kv.example.com',
        KV_REST_API_TOKEN: 'kv-token',
      }
      const whitespaceKv = {
        NODE_ENV: 'production',
        UPSTASH_REDIS_REST_URL: '   ',
        UPSTASH_REDIS_REST_TOKEN: '   ',
        KV_REST_API_URL: ' https://kv.example.com ',
        KV_REST_API_TOKEN: ' kv-token ',
      }
      const summary = (id) => ({ id, type: 'ping', handled: true, created_at: null, received_at: new Date().toISOString() })
      const constructed = []
      lib.setWgpRedisClientFactoryForTests((opts) => {
        constructed.push(opts)
        return { set: async () => 'OK', lpush: async () => 1, ltrim: async () => 'OK' }
      })
      let kvThrew = false
      try { await lib.recordWgpEventOnce(summary('evt_kv1'), kvOnly) } catch (e) { kvThrew = e && e.name }
      let mismatchName = null
      try { await lib.recordWgpEventOnce(summary('evt_mm1'), mismatch) } catch (e) { mismatchName = e && e.name }
      await lib.recordWgpEventOnce(summary('evt_both1'), both)
      await lib.recordWgpEventOnce(summary('evt_ws1'), whitespaceKv)
      lib.setWgpRedisClientFactoryForTests(null)
      process.env.NODE_ENV = 'production'
      process.env.UPSTASH_REDIS_REST_URL = 'https://upstash.example.com'
      process.env.UPSTASH_REDIS_REST_TOKEN = ''
      process.env.KV_REST_API_URL = ''
      process.env.KV_REST_API_TOKEN = 'kv-token'
      const ev = ${JSON.stringify(shipped)}
      ev.id = 'evt_mm_handler'
      const mismatchDelivery = await deliver(ev)
      out({
        kvCreds: lib.resolveWgpRedisCredentials(kvOnly),
        mismatchCreds: lib.resolveWgpRedisCredentials(mismatch),
        bothCreds: lib.resolveWgpRedisCredentials(both),
        whitespaceCreds: lib.resolveWgpRedisCredentials(whitespaceKv),
        kvThrew,
        mismatchName,
        constructed,
        mismatchStatus: mismatchDelivery.status,
      })
    `)
    expect(r.kvCreds).toEqual({ url: 'https://kv.example.com', token: 'kv-token' })
    expect(r.mismatchCreds).toBe(null)
    expect(r.bothCreds).toEqual({ url: 'https://upstash.example.com', token: 'upstash-token' })
    expect(r.whitespaceCreds).toEqual({ url: 'https://kv.example.com', token: 'kv-token' })
    expect(r.kvThrew).toBe(false)
    expect(r.mismatchName).toBe('WgpEventStoreUnavailableError')
    expect(r.constructed).toEqual([
      { url: 'https://kv.example.com', token: 'kv-token' },
      { url: 'https://upstash.example.com', token: 'upstash-token' },
      { url: 'https://kv.example.com', token: 'kv-token' },
    ])
    expect(r.mismatchStatus).toBe(503)
  })

  test('when Redis SET NX returns null the delivery is acknowledged as a duplicate', () => {
    const r = run(`
      lib.setWgpRedisClientFactoryForTests((opts) => ({
        set: async () => null,
        lpush: async () => 1,
        ltrim: async () => 'OK',
      }))
      process.env.NODE_ENV = 'production'
      process.env.KV_REST_API_URL = 'https://kv.example.com'
      process.env.KV_REST_API_TOKEN = 'kv-token'
      const ev = ${JSON.stringify(shipped)}
      ev.id = 'evt_dup_set_null'
      out(await deliver(ev))
    `)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ success: true, received: true, duplicate: true, id: 'evt_dup_set_null' })
  })
})

describe('WGP webhook route: scope guards', () => {
  const read = (p) => fs.readFileSync(path.join(repoRoot, p), 'utf8')

  test('route and helper never call Shopify Admin, place WGP orders, or make outbound requests', () => {
    for (const file of [ROUTE, LIB]) {
      const src = read(file)
      expect(src).not.toMatch(/shopify-admin|adminFetch|SHOPIFY_ADMIN|WGP_API_TOKEN|WGP_PARTNER/)
      expect(src).not.toMatch(/\bfetch\(/)
    }
  })

  test('/api/webhooks/wgp is public: not behind the admin guard or maintenance proxy', () => {
    const proxy = read('proxy.ts')
    expect(proxy).not.toMatch(/['"]\/api\/webhooks/)
  })
})
