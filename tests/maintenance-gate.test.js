/**
 * @jest-environment node
 */
/**
 * Maintenance gate for shop, cart and checkout.
 *
 * Same on/off signal as the homepage (lib/maintenance.js): ON unless
 * MAINTENANCE_MODE === 'false'. ON: shop/cart/checkout routes are rewritten to
 * the homepage's 503 maintenance page, cart-mutating APIs return 503, and the
 * client cart refuses to create carts or go to checkout. OFF: unchanged.
 */
const fs = require('node:fs')
const path = require('node:path')

const OPEN_PATHS = [
  '/',
  '/policies/shipping-policy',
  '/policies/terms-of-service',
  '/faq',
  '/services',
  '/services-faq',
  '/track-repair',
  '/track',
  '/order-tracking',
  '/diagnosis',
  '/sms-terms',
  '/tribal-discount',
  '/account',
  '/account/orders',
  '/api/auth/anything',
  '/api/account/login',
  '/api/webhooks/shopify',
  '/api/webhooks/elevenlabs',
  '/api/repair-requests',
  '/api/services/request',
  '/api/newsletter/subscribe',
  '/admin',
  '/productsx',
  '/cartography',
]

const SHOP_PATHS = [
  '/products',
  '/products/',
  '/product/iphone-16-screen',
  '/collection/screens',
  '/collections',
  '/collections/all',
  '/cart',
  '/checkout',
  '/checkout/shipping',
  '/checkouts/abc123',
  '/search',
  '/wishlist',
  '/en-US/products',
  '/en-US/product/iphone-16-screen',
  '/en-US/cart',
]

const ORIGINAL_MODE = process.env.MAINTENANCE_MODE
function setMode(value) {
  if (value === undefined) delete process.env.MAINTENANCE_MODE
  else process.env.MAINTENANCE_MODE = value
}
afterEach(() => setMode(ORIGINAL_MODE))

describe('lib/maintenance-gate', () => {
  const { isShopRoute, shouldGateShopRoute, isCartMutatingAgentAction } = require('../lib/maintenance-gate')

  test.each(SHOP_PATHS)('%s is a shop route', (p) => {
    expect(isShopRoute(p)).toBe(true)
  })

  test.each(OPEN_PATHS)('%s is not a shop route', (p) => {
    expect(isShopRoute(p)).toBe(false)
  })

  test('maintenance ON (unset or anything but "false"): shop routes are gated', () => {
    for (const mode of [undefined, 'true', '', 'anything']) {
      setMode(mode)
      expect(shouldGateShopRoute('/cart')).toBe(true)
    }
  })

  test('maintenance OFF (MAINTENANCE_MODE=false): nothing is gated', () => {
    setMode('false')
    for (const p of SHOP_PATHS) expect(shouldGateShopRoute(p)).toBe(false)
  })

  test('only cart-mutating agent actions are blocked', () => {
    for (const a of ['create_cart', 'add_lines', 'refresh_checkout']) {
      expect(isCartMutatingAgentAction(a)).toBe(true)
    }
    for (const a of ['check_inventory', 'get_pricing', 'nope', undefined]) {
      expect(isCartMutatingAgentAction(a)).toBe(false)
    }
  })

  test('uses the exact same signal as the homepage', () => {
    const { isMaintenanceMode } = require('../lib/maintenance')
    for (const mode of [undefined, 'true', 'false']) {
      setMode(mode)
      expect(shouldGateShopRoute('/cart')).toBe(isMaintenanceMode())
    }
  })
})

describe('proxy.ts maintenance gate', () => {
  const { NextRequest } = require('next/server')
  const { proxy, config } = require('../proxy')
  const call = (p, init) => proxy(new NextRequest(`https://www.displaycellpros.com${p}`, init))
  const rewriteTarget = (res) => res.headers.get('x-middleware-rewrite')
  const isPassThrough = (res) => res.headers.get('x-middleware-next') === '1'

  test.each(SHOP_PATHS)('ON: %s is rewritten to the homepage maintenance page', (p) => {
    setMode(undefined)
    const res = call(p)
    expect(new URL(rewriteTarget(res)).pathname).toBe('/')
  })

  test('ON: all methods are gated (POST /cart)', () => {
    setMode(undefined)
    expect(new URL(rewriteTarget(call('/cart', { method: 'POST' }))).pathname).toBe('/')
  })

  test.each(OPEN_PATHS.filter((p) => p !== '/admin'))('ON: %s stays reachable', (p) => {
    setMode(undefined)
    const res = call(p)
    expect(rewriteTarget(res)).toBeNull()
    expect(isPassThrough(res)).toBe(true)
  })

  test('ON: admin keeps its own auth guard, not the maintenance page', () => {
    setMode(undefined)
    const res = call('/admin')
    expect(rewriteTarget(res)).toBeNull()
    expect([401, 503]).toContain(res.status)
  })

  test.each(SHOP_PATHS)('OFF: %s is unchanged', (p) => {
    setMode('false')
    const res = call(p)
    expect(rewriteTarget(res)).toBeNull()
    expect(isPassThrough(res)).toBe(true)
  })

  test('matcher entries match SHOP_ROUTE_PREFIXES exactly (matcher must be literal for Next)', () => {
    const { SHOP_ROUTE_MATCHERS } = require('../lib/maintenance-gate')
    const shopEntries = config.matcher.filter((m) => SHOP_ROUTE_MATCHERS.includes(m))
    expect(shopEntries.sort()).toEqual([...SHOP_ROUTE_MATCHERS].sort())
    const src = fs.readFileSync(path.join(__dirname, '../proxy.ts'), 'utf8')
    expect(src).not.toMatch(/\.\.\.SHOP_ROUTE_MATCHERS/)
  })

  test('matcher runs the proxy on every shop route', () => {
    for (const prefix of ['/products', '/product', '/collection', '/collections', '/cart', '/checkout', '/checkouts', '/search', '/wishlist']) {
      expect(config.matcher).toContain(prefix)
      expect(config.matcher).toContain(`${prefix}/:path*`)
    }
  })

  test('matcher does not cover policies, webhooks, auth, or health additions', () => {
    const joined = config.matcher.join(' ')
    expect(joined).not.toMatch(/policies|webhooks|\/api\/auth\/:|\/api\/account/)
  })
})

describe('homepage serves the page the gate rewrites to', () => {
  test('pages/index.tsx returns the 503 maintenance page from the same helper', () => {
    const src = fs.readFileSync(path.join(__dirname, '../pages/index.tsx'), 'utf8')
    expect(src).toMatch(/if \(isMaintenanceMode\(\)\)/)
    expect(src).toMatch(/sendMaintenanceResponse\(res, html\)/)
  })
})

describe('/api/agent/cart maintenance behavior', () => {
  const handler = require('../pages/api/agent/cart').default
  const mockRes = () => {
    const res = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis(), end: jest.fn().mockReturnThis() }
    return res
  }
  const post = (body) => ({
    method: 'POST',
    headers: { origin: 'https://www.displaycellpros.com' },
    body,
    query: {},
    socket: { remoteAddress: '127.0.0.1' },
  })

  test.each(['create_cart', 'add_lines', 'refresh_checkout'])('ON: %s returns 503 with Retry-After', async (action) => {
    setMode(undefined)
    const res = mockRes()
    await handler(post({ action, lines: [{ variantId: 'gid://shopify/ProductVariant/1', quantity: 1 }] }), res)
    expect(res.status).toHaveBeenCalledWith(503)
    expect(res.setHeader).toHaveBeenCalledWith('Retry-After', '3600')
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }))
  })

  test('ON: read-only actions are not blocked by maintenance', async () => {
    setMode(undefined)
    const res = mockRes()
    await handler(post({ action: 'check_inventory' }), res)
    expect(res.status).not.toHaveBeenCalledWith(503)
    expect(res.status).toHaveBeenCalledWith(400)
  })

  test.each(['create_cart', 'add_lines', 'refresh_checkout'])('OFF: %s is not blocked by maintenance', async (action) => {
    setMode('false')
    const res = mockRes()
    await handler(post({ action }), res)
    const codes = res.status.mock.calls.map((c) => c[0])
    expect(codes).not.toContain(503)
  })
})

describe('next.config.js inlines the client flag from the same rule', () => {
  const flagFor = (mode) => {
    setMode(mode)
    let flag
    jest.isolateModules(() => {
      flag = require('../next.config.js')().env.NEXT_PUBLIC_MAINTENANCE_MODE
    })
    return flag
  }
  test('unset / true => "true"; false => "false"', () => {
    expect(flagFor(undefined)).toBe('true')
    expect(flagFor('true')).toBe('true')
    expect(flagFor('false')).toBe('false')
  })
})
