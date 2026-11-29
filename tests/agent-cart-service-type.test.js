/**
 * @jest-environment node
 */
/**
 * Voice-agent cart (/api/agent/cart create_cart) must not silently default
 * serviceType to 'Spokane On-Site'. Missing or not-currently-offered types
 * fail with 400; the shop is mail-in only before the relaunch date.
 */
const { validateAgentServiceType, allowedAgentServiceTypes } = require('../lib/agent-service-type')

const BEFORE = new Date('2026-11-29T20:00:00Z')
const AFTER = new Date('2027-02-02T20:00:00Z')

describe('validateAgentServiceType', () => {
  test('missing is an error, never a default', () => {
    for (const v of [undefined, null, '', '   ']) {
      const r = validateAgentServiceType(v, BEFORE)
      expect(r.ok).toBe(false)
      expect(r.error).toMatch(/Missing required "serviceType"/)
    }
  })
  test('before relaunch only Mail-In Kit is accepted', () => {
    expect(allowedAgentServiceTypes(BEFORE)).toEqual(['Mail-In Kit'])
    expect(validateAgentServiceType('Mail-In Kit', BEFORE)).toEqual({ ok: true, serviceType: 'Mail-In Kit' })
    expect(validateAgentServiceType('Spokane On-Site', BEFORE).ok).toBe(false)
    expect(validateAgentServiceType('Walk-In Diagnostic', BEFORE).ok).toBe(false)
  })
  test('after relaunch the advertised types are accepted; junk is not', () => {
    expect(validateAgentServiceType('Spokane On-Site', AFTER).ok).toBe(true)
    expect(validateAgentServiceType('Walk-In Diagnostic', AFTER).ok).toBe(true)
    expect(validateAgentServiceType('Teleport', AFTER).ok).toBe(false)
  })
})

describe('/api/agent/cart create_cart', () => {
  const ORIGINAL_MODE = process.env.MAINTENANCE_MODE
  const ORIGINAL_TOKEN = process.env.SHOPIFY_STOREFRONT_API_TOKEN
  const realFetch = global.fetch
  let handler
  beforeAll(() => {
    process.env.MAINTENANCE_MODE = 'false'
    process.env.SHOPIFY_STOREFRONT_API_TOKEN = 'test-token'
    handler = require('../pages/api/agent/cart').default
  })
  afterAll(() => {
    if (ORIGINAL_MODE === undefined) delete process.env.MAINTENANCE_MODE
    else process.env.MAINTENANCE_MODE = ORIGINAL_MODE
    if (ORIGINAL_TOKEN === undefined) delete process.env.SHOPIFY_STOREFRONT_API_TOKEN
    else process.env.SHOPIFY_STOREFRONT_API_TOKEN = ORIGINAL_TOKEN
    global.fetch = realFetch
  })
  const mockRes = () => ({ setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), end: jest.fn().mockReturnThis() })
  const post = (body) => ({ method: 'POST', headers: { origin: 'https://www.displaycellpros.com' }, body, query: {}, socket: { remoteAddress: '127.0.0.9' } })

  test('missing serviceType returns 400 and never calls Shopify', async () => {
    global.fetch = jest.fn()
    const res = mockRes()
    await handler(post({ action: 'create_cart', variantId: 'gid://shopify/ProductVariant/1' }), res)
    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false, error: expect.stringMatching(/serviceType/) }))
    expect(global.fetch).not.toHaveBeenCalled()
  })

  test('a supplied, offered serviceType is sent to Shopify as-is', async () => {
    const { allowedAgentServiceTypes: allowed } = require('../lib/agent-service-type')
    const type = allowed()[0]
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ data: { cartCreate: { userErrors: [], cart: { id: 'c1', checkoutUrl: 'https://x', totalQuantity: 1, cost: {}, lines: { edges: [] }, attributes: [] } } } }),
    }))
    const res = mockRes()
    await handler(post({ action: 'create_cart', variantId: 'gid://shopify/ProductVariant/1', serviceType: type }), res)
    expect(res.status).toHaveBeenCalledWith(200)
    const sent = JSON.parse(global.fetch.mock.calls[0][1].body)
    expect(sent.variables.input.attributes).toEqual(expect.arrayContaining([{ key: '_service_type', value: type }]))
  })

  test('source no longer defaults serviceType to Spokane On-Site', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../pages/api/agent/cart.ts'), 'utf8')
    expect(src).not.toMatch(/serviceType\s*=\s*['"]Spokane On-Site['"]/)
  })
})
