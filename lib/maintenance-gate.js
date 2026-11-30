/**
 * Shop gate for maintenance mode.
 *
 * Uses the SAME on/off signal as the homepage (`isMaintenanceMode()` in
 * lib/maintenance.js): maintenance is ON unless MAINTENANCE_MODE is the string
 * 'false'. While it is on, shop browsing, cart and checkout routes are blocked
 * (see proxy.ts), cart-mutating API actions return 503, and the client cart
 * refuses to create Shopify carts or redirect to checkout.
 *
 * To lift: set MAINTENANCE_MODE=false in Vercel and redeploy. Nothing else.
 */
const { isMaintenanceMode } = require('./maintenance')

const LOCALE_PREFIX = /^\/en-US(?=\/|$)/

// Shop browsing, cart and checkout routes blocked while maintenance is on.
// Everything not listed here (policies, contact, support, services and mail-in
// info pages, account/auth, admin, health, webhooks, ...) stays reachable.
const SHOP_ROUTE_PREFIXES = [
  '/products',
  '/product',
  '/collection',
  '/collections',
  '/cart',
  '/checkout',
  '/checkouts',
  '/search',
  '/wishlist',
]

// Matcher entries for proxy.ts `config.matcher` (kept next to the list above).
const SHOP_ROUTE_MATCHERS = SHOP_ROUTE_PREFIXES.flatMap((prefix) => [prefix, `${prefix}/:path*`])

// `/api/agent/cart` actions that create or change a Shopify cart / checkout.
const CART_MUTATING_AGENT_ACTIONS = ['create_cart', 'add_lines', 'refresh_checkout']

function normalizePath(pathname) {
  const stripped = String(pathname || '/').replace(LOCALE_PREFIX, '') || '/'
  return stripped.length > 1 ? stripped.replace(/\/+$/, '') : stripped
}

function isShopRoute(pathname) {
  const path = normalizePath(pathname).toLowerCase()
  return SHOP_ROUTE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}

/** True when this pathname must be blocked right now. */
function shouldGateShopRoute(pathname, maintenance = isMaintenanceMode()) {
  return Boolean(maintenance) && isShopRoute(pathname)
}

function isCartMutatingAgentAction(action) {
  return CART_MUTATING_AGENT_ACTIONS.includes(action)
}

module.exports = {
  SHOP_ROUTE_PREFIXES,
  SHOP_ROUTE_MATCHERS,
  CART_MUTATING_AGENT_ACTIONS,
  isShopRoute,
  shouldGateShopRoute,
  isCartMutatingAgentAction,
}
