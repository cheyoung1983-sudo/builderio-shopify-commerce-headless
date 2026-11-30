/**
 * Client cart under maintenance mode (NEXT_PUBLIC_MAINTENANCE_MODE inlined by
 * next.config.js): add-to-cart and checkout redirect are disabled with a
 * friendly message and no Storefront cart is created. When off, unchanged.
 */
const React = require('react')
const { act } = require('react-dom/test-utils')
const { createRoot } = require('react-dom/client')
const { CartProvider, useCart } = require('../context/CartContext')
const shopify = require('../services/shopify')

jest.mock('../services/shopify', () => ({
  createStorefrontCart: jest.fn(async () => ({
    ok: true,
    data: { cartCreate: { cart: { id: 'gid://shopify/Cart/1', checkoutUrl: 'https://checkout.example/c/1', lines: { edges: [] } } } },
  })),
  fetchStorefrontCart: jest.fn(async () => ({ ok: false })),
  addStorefrontCartLines: jest.fn(async () => ({ ok: false })),
  updateStorefrontCartLines: jest.fn(async () => ({ ok: false })),
  removeStorefrontCartLines: jest.fn(async () => ({ ok: false })),
}))
jest.mock('../lib/cart-reconcile', () => ({
  reconcileCart: jest.fn(async (api) => {
    await api.createCart([{ merchandiseId: 'v1', quantity: 1 }])
    return { cartId: 'gid://shopify/Cart/1', checkoutUrl: 'https://checkout.example/c/1', cart: null }
  }),
  remoteLinesFromCart: jest.fn(() => []),
  sanitizeAttributes: jest.requireActual('../lib/cart-reconcile').sanitizeAttributes,
}))

global.IS_REACT_ACT_ENVIRONMENT = true
const ORIGINAL = process.env.NEXT_PUBLIC_MAINTENANCE_MODE

async function mountCart() {
  const ref = { current: null }
  function Probe() {
    ref.current = useCart()
    return null
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => {
    root.render(React.createElement(CartProvider, null, React.createElement(Probe)))
  })
  return { ref, unmount: () => act(async () => root.unmount()) }
}

let warnSpy
beforeEach(() => {
  jest.clearAllMocks()
  window.localStorage.clear()
  warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.NEXT_PUBLIC_MAINTENANCE_MODE
  else process.env.NEXT_PUBLIC_MAINTENANCE_MODE = ORIGINAL
  warnSpy.mockRestore()
})

describe('client cart while maintenance is on', () => {
  test('addItem adds nothing, shows a friendly message, creates no Storefront cart', async () => {
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'true'
    const { ref, unmount } = await mountCart()
    await act(async () => {
      await ref.current.addItem({ variantId: 'gid://shopify/ProductVariant/1', title: 'Screen', quantity: 1 })
    })
    expect(ref.current.items).toHaveLength(0)
    expect(ref.current.notification).toEqual(
      expect.objectContaining({ type: 'error', title: 'Online ordering is paused', message: expect.stringContaining('(509) 255-3852') })
    )
    expect(shopify.createStorefrontCart).not.toHaveBeenCalled()
    expect(shopify.addStorefrontCartLines).not.toHaveBeenCalled()
    await unmount()
  })

  test('proceedToCheckout does not redirect or call Shopify', async () => {
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'true'
    const { ref, unmount } = await mountCart()
    await act(async () => {
      await ref.current.proceedToCheckout()
    })
    expect(ref.current.notification).toEqual(expect.objectContaining({ title: 'Online ordering is paused' }))
    expect(shopify.createStorefrontCart).not.toHaveBeenCalled()
    expect(ref.current.checkoutUrl).toBeNull()
    await unmount()
  })
})

describe('client cart while maintenance is off', () => {
  test('addItem adds the item and syncs a Storefront cart as before', async () => {
    process.env.NEXT_PUBLIC_MAINTENANCE_MODE = 'false'
    const { ref, unmount } = await mountCart()
    await act(async () => {
      await ref.current.addItem({ variantId: 'gid://shopify/ProductVariant/1', title: 'Screen', quantity: 1 })
    })
    expect(ref.current.items).toHaveLength(1)
    expect(ref.current.notification).not.toEqual(expect.objectContaining({ title: 'Online ordering is paused' }))
    expect(shopify.createStorefrontCart).toHaveBeenCalled()
    await unmount()
  })
})
