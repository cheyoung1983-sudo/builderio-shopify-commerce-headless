/**
 * Display-order helper for the storefront product grids.
 *
 * Puts Apple repairs ahead of every other brand, then keeps the existing
 * (Storefront API) order inside each group. It only reorders items that are
 * already loaded: nothing is published, archived or repriced, and it uses
 * Storefront API fields only (title, vendor, tags, availableForSale).
 */

/** The minimum product shape the sort needs. ShopifyProductNode satisfies it. */
export interface AppleSortable {
  title?: string | null
  vendor?: string | null
  tags?: string[] | null
  availableForSale?: boolean | null
  variants?: {
    edges?: Array<{ node?: { availableForSale?: boolean | null } | null }> | null
  } | null
}

// Word-ish match so "iPhone 16", "iPad 10th Gen" and "Apple Watch" count, but
// Samsung "Galaxy ..." titles and "Mail-In Diagnostic Kit" do not.
const APPLE_TITLE_RE = /\b(?:iphones?|ipads?|apple)\b/i

/** True when the product is an Apple repair/part (title, then vendor, then tags). */
export function isAppleProduct(product: AppleSortable): boolean {
  if (APPLE_TITLE_RE.test(product.title ?? '')) return true
  if ((product.vendor ?? '').trim().toLowerCase() === 'apple') return true
  return (product.tags ?? []).some((tag) => (tag ?? '').trim().toLowerCase() === 'apple')
}

function isAvailable(product: AppleSortable): boolean {
  return product.availableForSale ?? product.variants?.edges?.[0]?.node?.availableForSale ?? true
}

/**
 * Returns a new array: Apple products first, then everything else. Inside each
 * group, available items come before sold-out ones. Everything else keeps its
 * original relative order (the sort is stable). The input is never mutated.
 */
export function sortAppleFirst<T extends AppleSortable>(products: readonly T[]): T[] {
  const rank = (product: T) => (isAppleProduct(product) ? 0 : 2) + (isAvailable(product) ? 0 : 1)
  return products
    .map((product, index) => ({ product, index, rank: rank(product) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.product)
}
