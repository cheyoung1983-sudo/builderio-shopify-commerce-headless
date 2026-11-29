/**
 * Cart reconciliation: makes the Shopify Storefront cart (the one checkout
 * uses) match the local CartContext items exactly.
 *
 * Every cart mutation queues one reconcile. The reconcile reads the latest
 * cart id and items (never a stale closure), fetches the remote cart, and adds,
 * updates or removes lines by variant id. That means removes always hit the
 * same cart checkout uses, even for lines whose Shopify line id was never
 * mapped locally, and leftover lines (for example a removed Trip Fee) are
 * dropped. An emptied cart drops its id so the next add starts a fresh cart.
 *
 * Line item properties (Storefront `attributes` on a cart line) and the cart
 * note are carried through too, so they land on the Shopify order.
 */

export type CartAttribute = { key: string; value: string }
export type DesiredLine = { variantId: string; quantity: number; attributes?: CartAttribute[] | null }
export type RemoteLine = { id: string; variantId: string; quantity: number; attributes: CartAttribute[] }

export type CartLineAdd = { merchandiseId: string; quantity: number; attributes?: CartAttribute[] }
export type CartLineUpdate = { id: string; quantity: number; attributes?: CartAttribute[] }

export type CartDiff = {
  add: CartLineAdd[]
  update: CartLineUpdate[]
  remove: string[]
}

const MAX_ATTRIBUTE_KEY = 255
const MAX_ATTRIBUTE_VALUE = 1000
// Never send device passcodes or passwords to Shopify as line properties.
const BLOCKED_ATTRIBUTE_KEY = /pass(code|word)/i

/**
 * Cleans line/cart attributes before they go to Shopify: accepts
 * `{ key, value }` pairs (or legacy `{ [key]: value }` objects), drops empty
 * or passcode-like keys, trims and bounds lengths, and keeps the last value
 * for a repeated key.
 */
export function sanitizeAttributes(raw: unknown): CartAttribute[] {
  if (!Array.isArray(raw)) return []
  const byKey = new Map<string, string>()
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const pairs: Array<[unknown, unknown]> =
      'key' in (entry as any)
        ? [[(entry as any).key, (entry as any).value]]
        : Object.entries(entry as Record<string, unknown>)
    for (const [k, v] of pairs) {
      if (typeof k !== 'string' || v === undefined || v === null) continue
      const key = k.trim().slice(0, MAX_ATTRIBUTE_KEY)
      const value = String(v).trim().slice(0, MAX_ATTRIBUTE_VALUE)
      if (!key || !value || BLOCKED_ATTRIBUTE_KEY.test(key)) continue
      byKey.delete(key)
      byKey.set(key, value)
    }
  }
  return Array.from(byKey, ([key, value]) => ({ key, value }))
}


function sameAttributes(a: CartAttribute[], b: CartAttribute[]): boolean {
  if (a.length !== b.length) return false
  const norm = (list: CartAttribute[]) =>
    list
      .map((x) => `${x.key}\u0000${x.value}`)
      .sort()
      .join('\u0001')
  return norm(a) === norm(b)
}

export function remoteLinesFromCart(cart: any): RemoteLine[] {
  const edges = cart?.lines?.edges || []
  return edges
    .map((e: any) => e?.node)
    .filter((n: any) => n && n.id && n.merchandise?.id)
    .map((n: any) => ({
      id: n.id,
      variantId: n.merchandise.id,
      quantity: Number(n.quantity) || 0,
      attributes: sanitizeAttributes(n.attributes),
    }))
}

/**
 * Pure diff between what Shopify holds and what the shopper sees.
 * With `compareAttributes` (default), a line whose properties differ is
 * updated too; the verify pass turns it off so a property Shopify rewrites
 * can never cause a fresh cart on every sync.
 */
export function diffCartLines(
  remote: RemoteLine[],
  desired: DesiredLine[],
  options: { compareAttributes?: boolean } = {}
): CartDiff {
  const compareAttributes = options.compareAttributes !== false
  const want = new Map<string, { quantity: number; attributes: CartAttribute[] }>()
  for (const d of desired) {
    if (!d.variantId || d.quantity <= 0) continue
    const prev = want.get(d.variantId)
    const attrs = sanitizeAttributes(d.attributes)
    want.set(d.variantId, {
      quantity: (prev?.quantity || 0) + d.quantity,
      attributes: prev && prev.attributes.length > 0 ? prev.attributes : attrs,
    })
  }
  const diff: CartDiff = { add: [], update: [], remove: [] }
  const seen = new Set<string>()
  for (const line of remote) {
    const w = want.get(line.variantId)
    if (w === undefined || seen.has(line.variantId)) {
      // Not wanted, or a duplicate line for the same variant
      diff.remove.push(line.id)
      continue
    }
    seen.add(line.variantId)
    const attrsDiffer =
      compareAttributes && !sameAttributes(line.attributes || [], w.attributes)
    if (line.quantity !== w.quantity || attrsDiffer) {
      diff.update.push(
        attrsDiffer
          ? { id: line.id, quantity: w.quantity, attributes: w.attributes }
          : { id: line.id, quantity: w.quantity }
      )
    }
  }
  want.forEach((w, variantId) => {
    if (!seen.has(variantId)) {
      diff.add.push(
        w.attributes.length > 0
          ? { merchandiseId: variantId, quantity: w.quantity, attributes: w.attributes }
          : { merchandiseId: variantId, quantity: w.quantity }
      )
    }
  })
  return diff
}

export type CartApi = {
  fetchCart: (id: string) => Promise<{ ok?: boolean; data?: any }>
  createCart: (lines: CartLineAdd[], extra?: { note?: string }) => Promise<{ ok?: boolean; data?: any }>
  addLines: (id: string, lines: CartLineAdd[]) => Promise<{ ok?: boolean; data?: any }>
  updateLines: (id: string, lines: CartLineUpdate[]) => Promise<{ ok?: boolean; data?: any }>
  removeLines: (id: string, lineIds: string[]) => Promise<{ ok?: boolean; data?: any }>
  /** Optional: sets the cart note (Shopify order note). */
  updateNote?: (id: string, note: string) => Promise<{ ok?: boolean; data?: any }>
}

export type ReconcileOptions = {
  /**
   * Cart note to keep on the Shopify cart. `undefined` leaves whatever note
   * Shopify has alone; a string (including '') is written when it differs.
   */
  note?: string
}

export type ReconcileResult = {
  cartId: string | null
  checkoutUrl: string | null
  cart: any | null
}

function pickCart(res: any, key: string) {
  return res?.ok !== false ? res?.data?.[key]?.cart ?? null : null
}

/**
 * Brings the remote cart in line with `desired`. Returns the cart id and the
 * checkoutUrl from the latest Shopify response, which is the only checkoutUrl
 * checkout should ever use.
 */
export async function reconcileCart(
  api: CartApi,
  cartId: string | null,
  desired: DesiredLine[],
  options: ReconcileOptions = {}
): Promise<ReconcileResult> {
  const note = typeof options.note === 'string' ? options.note : undefined
  const wanted = desired.filter((d) => d.variantId && d.quantity > 0)
  if (wanted.length === 0) {
    // Empty bag: forget the cart so its id/checkoutUrl can never resurface.
    if (cartId) {
      try {
        const res = await api.fetchCart(cartId)
        const ids = remoteLinesFromCart(res?.data?.cart).map((l) => l.id)
        if (ids.length) await api.removeLines(cartId, ids)
      } catch {
        // best effort; the id is dropped either way
      }
    }
    return { cartId: null, checkoutUrl: null, cart: null }
  }

  const create = async (): Promise<ReconcileResult> => {
    const lines = diffCartLines([], wanted).add
    const res = note !== undefined && note !== ''
      ? await api.createCart(lines, { note })
      : await api.createCart(lines)
    const cart = pickCart(res, 'cartCreate')
    return cart
      ? { cartId: cart.id, checkoutUrl: cart.checkoutUrl, cart }
      : { cartId: null, checkoutUrl: null, cart: null }
  }

  if (!cartId) return create()

  const fetched = await api.fetchCart(cartId)
  let cart = fetched?.ok !== false ? fetched?.data?.cart ?? null : null
  if (!cart) return create() // expired or completed cart

  const diff = diffCartLines(remoteLinesFromCart(cart), wanted)
  if (diff.remove.length) cart = pickCart(await api.removeLines(cartId, diff.remove), 'cartLinesRemove') || cart
  if (diff.update.length) cart = pickCart(await api.updateLines(cartId, diff.update), 'cartLinesUpdate') || cart
  if (diff.add.length) cart = pickCart(await api.addLines(cartId, diff.add), 'cartLinesAdd') || cart

  // Verify; if Shopify still disagrees on lines or quantities, start a clean
  // cart rather than send the shopper to checkout with the wrong lines.
  const verify = { compareAttributes: false }
  const check = diffCartLines(remoteLinesFromCart(cart), wanted, verify)
  if (check.add.length || check.update.length || check.remove.length) {
    const refetched = await api.fetchCart(cartId)
    const fresh = refetched?.data?.cart
    const again = fresh ? diffCartLines(remoteLinesFromCart(fresh), wanted, verify) : null
    if (!again || again.add.length || again.update.length || again.remove.length) return create()
    cart = fresh
  }

  if (note !== undefined && api.updateNote && (cart?.note ?? '') !== note) {
    try {
      cart = pickCart(await api.updateNote(cartId, note), 'cartNoteUpdate') || cart
    } catch {
      // best effort: a note failure must never block checkout
    }
  }
  return { cartId, checkoutUrl: cart.checkoutUrl, cart }
}
