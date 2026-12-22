/**
 * In-stock vs. overnight-order status for storefront product cards (homepage redesign, item #7).
 *
 * Approved rule (Ryan, Dec 21, 2026): a product shows IN STOCK · SPOKANE SHOP only when it carries the
 * Shopify product tag `in-stock-spokane` (case-insensitive). Everything else, tagged or not, shows
 * OVERNIGHT VIA WHOLESALE GADGET PARTS. Flow confirmed the Storefront API returns ACCESS_DENIED for
 * `quantityAvailable`, and `availableForSale` stays true at zero stock when "continue selling" is on,
 * so neither is used. Tags already come back in the existing Storefront product queries.
 */

export type StockStatus = 'in-stock' | 'overnight'

export const IN_STOCK_TAG = 'in-stock-spokane'

export const STOCK_LABELS: Record<StockStatus, string> = {
  'in-stock': 'IN STOCK · SPOKANE SHOP',
  overnight: 'OVERNIGHT VIA WHOLESALE GADGET PARTS',
}

export interface StockProductShape {
  tags?: string[] | null
}

export function getStockStatus(product: StockProductShape): StockStatus {
  const tagged = (product.tags ?? []).some((tag) => (tag ?? '').trim().toLowerCase() === IN_STOCK_TAG)
  return tagged ? 'in-stock' : 'overnight'
}
