/**
 * "Ships from" micro-line under the price on homepage product cards (homepage redesign, item #1).
 *
 * Mail-in repair services never say "Ships from Spokane" because the customer ships the phone to us.
 * Only physical parts / kits (for example the Mail-In Diagnostic Kit) use "Ships from Spokane, WA".
 */
import { isMailInDiagnosticKit } from './products/mail-in-kit'
import type { StockStatus } from './stock-status'

export type FulfillmentKind = 'repair-service' | 'physical'

export const MICRO_LINE = {
  mailInRepair: 'Mail-in repair · Spokane, WA shop',
  overnightPartOrder: 'Overnight part order · Ready when your phone arrives',
  shipsFromSpokane: 'Ships from Spokane, WA',
  overnightPhysical: 'Overnight part order · Ships from Spokane, WA',
} as const

export interface FulfillmentProductShape {
  handle?: string | null
  productType?: string | null
  tags?: string[] | null
  variants?: { edges?: Array<{ node?: { sku?: string | null } | null }> | null } | null
}

const REPAIR_TYPE_RE = /repair|replacement|service/i
const PHYSICAL_TYPE_RE = /\b(kit|accessor(?:y|ies)|tool|charger|cable|case|protector|adhesive|battery pack)\b/i

export function getFulfillmentKind(product: FulfillmentProductShape): FulfillmentKind {
  if (isMailInDiagnosticKit(product)) return 'physical'
  const tags = (product.tags ?? []).map((tag) => (tag ?? '').trim().toLowerCase())
  if (tags.includes('repair') || tags.includes('screen replacement')) return 'repair-service'
  const type = product.productType ?? ''
  if (REPAIR_TYPE_RE.test(type)) return 'repair-service'
  if (PHYSICAL_TYPE_RE.test(type) || tags.some((tag) => PHYSICAL_TYPE_RE.test(tag))) return 'physical'
  // Unknown items default to the repair-service line: it makes no shipping claim.
  return 'repair-service'
}

export function getMicroLine(product: FulfillmentProductShape, status: StockStatus): string {
  const kind = getFulfillmentKind(product)
  if (kind === 'physical') {
    return status === 'overnight' ? MICRO_LINE.overnightPhysical : MICRO_LINE.shipsFromSpokane
  }
  return status === 'overnight' ? MICRO_LINE.overnightPartOrder : MICRO_LINE.mailInRepair
}
