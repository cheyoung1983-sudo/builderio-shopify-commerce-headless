/**
 * www.displaycellpros.com cart fixes:
 *  1. /cart must not flash "Your bag is empty" while a known cart exists.
 *  2. Line item properties (attributes) and the cart note reach Shopify.
 *  4. The legacy CommerceProvider never creates an empty Shopify cart on load.
 * (3, the voice-agent serviceType default, is in agent-cart-service-type.test.js.)
 */
const fs = require('fs')
const path = require('path')
const ts = require('typescript')
const React = require('react')
const { act } = require('react-dom/test-utils')
const { createRoot } = require('react-dom/client')

function loadTs(rel) {
  const src = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8')
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText
  const m = { exports: {} }
  new Function('module', 'exports', 'require', out)(m, m.exports, require)
  return m.exports
}
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')

jest.mock('../services/shopify', () => ({
  createStorefrontCart: jest.fn(async (lines) => ({
    ok: true,
    data: { cartCreate: { cart: { id: 'gid://shopify/Cart/new', checkoutUrl: 'https://checkout.example/new', lines: { edges: (lines || []).map((l, i) => ({ node: { id: `L${i}`, quantity: l.quantity, attributes: l.attributes || [], merchandise: { id: l.merchandiseId } } })) } } } },
  })),
  fetchStorefrontCart: jest.fn(async () => ({ ok: true, data: { cart: null } })),
  addStorefrontCartLines: jest.fn(async () => ({ ok: false })),
  updateStorefrontCartLines: jest.fn(async () => ({ ok: false })),
  removeStorefrontCartLines: jest.fn(async () => ({ ok: false })),
  updateStorefrontCartNote: jest.fn(async () => ({ ok: false })),
}))
jest.mock('shopify-buy', () => ({ __esModule: true, default: { buildClient: () => ({}) }, buildClient: () => ({}) }))

global.IS_REACT_ACT_ENVIRONMENT = true

const shopify = require('../services/shopify')
const { reconcileCart, diffCartLines, sanitizeAttributes } = loadTs('lib/cart-reconcile.ts')

const node = (id, variant, quantity, attributes = []) => ({ node: { id, quantity, attributes, merchandise: { id: variant } } })
const cartOf = (id, lines, note) => ({ id, note: note ?? null, checkoutUrl: `https://checkout.example/${id}`, lines: { edges: lines } })

function fakeApi(carts) {
  let n = 0
  const calls = []
  const linesOf = (id) => carts[id].lines.edges
  const set = (id, edges, note) => { carts[id] = cartOf(id, edges, note === undefined ? carts[id]?.note : note); return carts[id] }
  return {
    calls,
    carts,
    fetchCart: async (id) => { calls.push(['fetch', id]); return { ok: true, data: { cart: carts[id] || null } } },
    createCart: async (lines, extra) => { calls.push(['create', lines, extra]); const id = `new${++n}`; const c = set(id, lines.map((l, i) => node(`${id}-l${i}`, l.merchandiseId, l.quantity, l.attributes || [])), extra?.note ?? null); return { ok: true, data: { cartCreate: { cart: c } } } },
    addLines: async (id, lines) => { calls.push(['add', id, lines]); const c = set(id, [...linesOf(id), ...lines.map((l, i) => node(`${id}-a${i}`, l.merchandiseId, l.quantity, l.attributes || []))]); return { ok: true, data: { cartLinesAdd: { cart: c } } } },
    updateLines: async (id, lines) => { calls.push(['update', id, lines]); const c = set(id, linesOf(id).map((e) => { const u = lines.find((l) => l.id === e.node.id); return u ? node(e.node.id, e.node.merchandise.id, u.quantity, u.attributes ?? e.node.attributes) : e })); return { ok: true, data: { cartLinesUpdate: { cart: c } } } },
    removeLines: async (id, ids) => { calls.push(['remove', id, ids]); const c = set(id, linesOf(id).filter((e) => !ids.includes(e.node.id))); return { ok: true, data: { cartLinesRemove: { cart: c } } } },
    updateNote: async (id, note) => { calls.push(['note', id, note]); const c = set(id, linesOf(id), note); return { ok: true, data: { cartNoteUpdate: { cart: c } } } },
  }
}

describe('2. line item properties and cart note reach Shopify', () => {
  const attrs = [{ key: 'Device', value: 'iPhone 14 Pro' }, { key: 'Issue', value: 'Cracked screen' }]

  test('new cart is created with line attributes and the note', async () => {
    const api = fakeApi({})
    const r = await reconcileCart(api, null, [{ variantId: 'v1', quantity: 1, attributes: attrs }], { note: 'Leave at front desk' })
    const create = api.calls.find((c) => c[0] === 'create')
    expect(create[1]).toEqual([{ merchandiseId: 'v1', quantity: 1, attributes: attrs }])
    expect(create[2]).toEqual({ note: 'Leave at front desk' })
    expect(api.carts[r.cartId].lines.edges[0].node.attributes).toEqual(attrs)
  })

  test('adding to an existing cart sends attributes', async () => {
    const api = fakeApi({ c: cartOf('c', [node('L1', 'v0', 1)]) })
    await reconcileCart(api, 'c', [{ variantId: 'v0', quantity: 1 }, { variantId: 'v1', quantity: 2, attributes: attrs }])
    const add = api.calls.find((c) => c[0] === 'add')
    expect(add[2]).toEqual([{ merchandiseId: 'v1', quantity: 2, attributes: attrs }])
  })

  test('a line whose attributes changed is updated, and the note is written once', async () => {
    const api = fakeApi({ c: cartOf('c', [node('L1', 'v1', 1)]) })
    const r = await reconcileCart(api, 'c', [{ variantId: 'v1', quantity: 1, attributes: attrs }], { note: 'Gate code at door' })
    expect(r.cartId).toBe('c')
    expect(api.calls.find((c) => c[0] === 'update')[2]).toEqual([{ id: 'L1', quantity: 1, attributes: attrs }])
    expect(api.carts.c.note).toBe('Gate code at door')
    // Second sync: nothing left to change
    api.calls.length = 0
    await reconcileCart(api, 'c', [{ variantId: 'v1', quantity: 1, attributes: attrs }], { note: 'Gate code at door' })
    expect(api.calls.map((c) => c[0])).toEqual(['fetch'])
  })

  test('no note option leaves the Shopify note alone', async () => {
    const api = fakeApi({ c: cartOf('c', [node('L1', 'v1', 1)], 'existing') })
    await reconcileCart(api, 'c', [{ variantId: 'v1', quantity: 1 }])
    expect(api.calls.some((c) => c[0] === 'note')).toBe(false)
    expect(api.carts.c.note).toBe('existing')
  })

  test('an attribute mismatch Shopify keeps never forces a fresh cart', async () => {
    const api = fakeApi({ c: cartOf('c', [node('L1', 'v1', 1)]) })
    api.updateLines = async (id, lines) => ({ ok: true, data: { cartLinesUpdate: { cart: api.carts[id] } } }) // ignores attributes
    const r = await reconcileCart(api, 'c', [{ variantId: 'v1', quantity: 1, attributes: attrs }])
    expect(r.cartId).toBe('c')
    expect(api.calls.some((c) => c[0] === 'create')).toBe(false)
  })

  test('sanitizeAttributes drops empty and passcode keys, accepts legacy {key: value}', () => {
    expect(
      sanitizeAttributes([
        { key: 'Device', value: ' iPad ' },
        { key: 'Device passcode', value: '123456' },
        { key: 'password', value: 'x' },
        { key: '', value: 'x' },
        { key: 'Empty', value: '' },
        { Color: 'Black' },
      ])
    ).toEqual([{ key: 'Device', value: 'iPad' }, { key: 'Color', value: 'Black' }])
  })

  test('quantity-only diff is unchanged for lines without attributes', () => {
    expect(diffCartLines([{ id: 'L1', variantId: 'v', quantity: 2, attributes: [] }], [{ variantId: 'v', quantity: 1 }])).toEqual({ add: [], update: [{ id: 'L1', quantity: 1 }], remove: [] })
  })

  test('CartContext sends item customAttributes and the note to reconcile', () => {
    const src = read('context/CartContext.tsx')
    expect(src).toMatch(/attributes: it\.customAttributes/)
    expect(src).toMatch(/\{ note: noteRef\.current \}/)
    expect(src).toMatch(/updateNote: updateStorefrontCartNote/)
  })

  test('Storefront cart fragment reads line attributes and the cart note', () => {
    const src = read('services/shopify.ts')
    const fragment = src.slice(src.indexOf('fragment CartFragment'), src.indexOf('export const CART_QUERY'))
    expect(fragment).toMatch(/\r?\n\s+note\r?\n/)
    expect(fragment).toMatch(/quantity\r?\n\s+attributes \{\r?\n\s+key\r?\n\s+value/)
    expect(src).toMatch(/cartNoteUpdate\(cartId: \$cartId, note: \$note\)/)
  })
})

describe('1. /cart does not flash empty for a known cart', () => {
  const { CartProvider, useCart } = require('../context/CartContext')
  const stored = [{ id: 'v1', variantId: 'gid://shopify/ProductVariant/1', title: 'Screen', quantity: 1, price: { amount: '10.00', currencyCode: 'USD' } }]

  beforeEach(() => {
    jest.clearAllMocks()
    window.localStorage.clear()
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'false'
  })

  async function mount() {
    const renders = []
    function Probe() {
      const c = useCart()
      renders.push({ isHydrated: c.isHydrated, count: c.items.length })
      return null
    }
    const container = document.createElement('div')
    const root = createRoot(container)
    await act(async () => {
      root.render(React.createElement(CartProvider, null, React.createElement(Probe)))
    })
    return { renders, unmount: () => act(async () => root.unmount()) }
  }

  test('first mount reports not-hydrated until the stored cart is read, then the items', async () => {
    window.localStorage.setItem('shopify_bag_items_v2', JSON.stringify(stored))
    const { renders, unmount } = await mount()
    // Any render that shows zero items must be flagged as not hydrated yet.
    for (const r of renders) if (r.count === 0) expect(r.isHydrated).toBe(false)
    expect(renders[renders.length - 1]).toEqual({ isHydrated: true, count: 1 })
    await unmount()
  })

  test('a remount (e.g. Builder theme re-key) starts from the stored cart, never empty', async () => {
    window.localStorage.setItem('shopify_bag_items_v2', JSON.stringify(stored))
    const first = await mount()
    await first.unmount()
    const second = await mount()
    expect(second.renders[0]).toEqual({ isHydrated: true, count: 1 })
    await second.unmount()
  })

  test('the /cart view shows a loading state, not "Your bag is empty", before hydration', () => {
    const src = read('components/cart/CartSidebarView/CartSidebarView.tsx')
    expect(src).toMatch(/const isEmpty = isHydrated && items\.length === 0/)
    expect(src).toMatch(/isPending \? \(/)
    expect(src).toMatch(/Loading your bag/)
  })
})

describe('4. legacy CommerceProvider: no empty cartCreate on page load', () => {
  const { CommerceProvider, useAddItemToCart } = require('../lib/shopify/storefront-data-hooks')

  beforeEach(() => {
    jest.clearAllMocks()
    window.localStorage.clear()
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'false'
  })

  async function mountLegacy() {
    const ref = { current: null }
    function Probe() {
      ref.current = useAddItemToCart()
      return null
    }
    const root = createRoot(document.createElement('div'))
    await act(async () => {
      root.render(
        React.createElement(CommerceProvider, { domain: 'shop.example.com', storefrontAccessToken: 'tok' }, React.createElement(Probe))
      )
    })
    await act(async () => { await new Promise((r) => setTimeout(r, 0)) })
    return { ref, unmount: () => act(async () => root.unmount()) }
  }

  test('page load with no cart creates nothing', async () => {
    const { unmount } = await mountLegacy()
    expect(shopify.createStorefrontCart).not.toHaveBeenCalled()
    await unmount()
  })

  test('first add creates the cart with the item and its attributes', async () => {
    const { ref, unmount } = await mountLegacy()
    await act(async () => {
      await ref.current('gid://shopify/ProductVariant/9', 1, [{ key: 'Device', value: 'Pixel 8' }])
    })
    expect(shopify.createStorefrontCart).toHaveBeenCalledTimes(1)
    expect(shopify.createStorefrontCart.mock.calls[0][0]).toEqual([
      { merchandiseId: 'gid://shopify/ProductVariant/9', quantity: 1, attributes: [{ key: 'Device', value: 'Pixel 8' }] },
    ])
    await unmount()
  })
})
