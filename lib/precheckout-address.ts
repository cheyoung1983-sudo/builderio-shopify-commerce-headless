/**
 * Pre-checkout physical street address (Option B, approved by Ryan Dec 19, 2026).
 *
 * Before a shopper can go from the bag (drawer or /cart) to Shopify Checkout,
 * they enter a complete physical street address. It is saved on the Shopify
 * cart as structured cart attributes (cartAttributesUpdate) AND appended to the
 * cart note (cartNoteUpdate), so it lands on the order and in the Orders CSV
 * under Note Attributes / Notes.
 *
 * Pure helpers live here so they can be unit tested without React or Shopify.
 */

export const PRECHECKOUT_ADDRESS_NOTICE =
  'Please provide your complete physical street address, including any apartment or unit number, city, state, and ZIP code. We need this information for service documentation and efficient repair intake. We also keep this address for tax and service documentation. Complete, accurate details help us avoid delays. If your return-shipping address is different, please provide it separately.'

/** Cart attribute keys (shown as Note Attributes on the Shopify order / CSV). */
export const ADDRESS_ATTRIBUTE_KEYS = {
  street: 'Physical Street Address',
  unit: 'Physical Apartment/Unit',
  city: 'Physical City',
  state: 'Physical State',
  zip: 'Physical ZIP',
  full: 'Physical Address',
  returnShipping: 'Return Shipping Address',
} as const

/** Lines that start/end the address block inside the cart note. */
export const ADDRESS_NOTE_HEADER = '--- Physical street address ---'
export const ADDRESS_NOTE_FOOTER = '--- End physical street address ---'

export type PrecheckoutAddress = {
  street: string
  unit?: string
  city: string
  state: string
  zip: string
  returnShipping?: string
}

export type NormalizedAddress = {
  street: string
  unit: string
  city: string
  state: string
  zip: string
  returnShipping: string
}

export type AddressField = keyof PrecheckoutAddress
export type AddressErrors = Partial<Record<AddressField, string>>

export const US_STATES: ReadonlyArray<{ code: string; name: string }> = [
  { code: 'AL', name: 'Alabama' }, { code: 'AK', name: 'Alaska' }, { code: 'AZ', name: 'Arizona' },
  { code: 'AR', name: 'Arkansas' }, { code: 'CA', name: 'California' }, { code: 'CO', name: 'Colorado' },
  { code: 'CT', name: 'Connecticut' }, { code: 'DE', name: 'Delaware' }, { code: 'DC', name: 'District of Columbia' },
  { code: 'FL', name: 'Florida' }, { code: 'GA', name: 'Georgia' }, { code: 'HI', name: 'Hawaii' },
  { code: 'ID', name: 'Idaho' }, { code: 'IL', name: 'Illinois' }, { code: 'IN', name: 'Indiana' },
  { code: 'IA', name: 'Iowa' }, { code: 'KS', name: 'Kansas' }, { code: 'KY', name: 'Kentucky' },
  { code: 'LA', name: 'Louisiana' }, { code: 'ME', name: 'Maine' }, { code: 'MD', name: 'Maryland' },
  { code: 'MA', name: 'Massachusetts' }, { code: 'MI', name: 'Michigan' }, { code: 'MN', name: 'Minnesota' },
  { code: 'MS', name: 'Mississippi' }, { code: 'MO', name: 'Missouri' }, { code: 'MT', name: 'Montana' },
  { code: 'NE', name: 'Nebraska' }, { code: 'NV', name: 'Nevada' }, { code: 'NH', name: 'New Hampshire' },
  { code: 'NJ', name: 'New Jersey' }, { code: 'NM', name: 'New Mexico' }, { code: 'NY', name: 'New York' },
  { code: 'NC', name: 'North Carolina' }, { code: 'ND', name: 'North Dakota' }, { code: 'OH', name: 'Ohio' },
  { code: 'OK', name: 'Oklahoma' }, { code: 'OR', name: 'Oregon' }, { code: 'PA', name: 'Pennsylvania' },
  { code: 'RI', name: 'Rhode Island' }, { code: 'SC', name: 'South Carolina' }, { code: 'SD', name: 'South Dakota' },
  { code: 'TN', name: 'Tennessee' }, { code: 'TX', name: 'Texas' }, { code: 'UT', name: 'Utah' },
  { code: 'VT', name: 'Vermont' }, { code: 'VA', name: 'Virginia' }, { code: 'WA', name: 'Washington' },
  { code: 'WV', name: 'West Virginia' }, { code: 'WI', name: 'Wisconsin' }, { code: 'WY', name: 'Wyoming' },
  { code: 'AS', name: 'American Samoa' }, { code: 'GU', name: 'Guam' },
  { code: 'MP', name: 'Northern Mariana Islands' }, { code: 'PR', name: 'Puerto Rico' },
  { code: 'VI', name: 'U.S. Virgin Islands' },
  { code: 'AA', name: 'Armed Forces Americas' }, { code: 'AE', name: 'Armed Forces Europe' },
  { code: 'AP', name: 'Armed Forces Pacific' },
]

const ZIP_RE = /^\d{5}(-\d{4})?$/
const PO_BOX_RE = /(^|\b)(p\.?\s*o\.?\s*box|post\s+office\s+box)(\b|$)/i
const MAX_FIELD = 255
const MAX_RETURN = 500

const clean = (v: unknown, max = MAX_FIELD): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/** Returns the 2-letter code for a US state/territory code or full name, or '' if unknown. */
export function normalizeState(input: unknown): string {
  const s = clean(input, 40)
  if (!s) return ''
  const upper = s.toUpperCase()
  if (US_STATES.some((st) => st.code === upper)) return upper
  const byName = US_STATES.find((st) => st.name.toUpperCase() === upper)
  return byName ? byName.code : ''
}

export function isValidUsZip(input: unknown): boolean {
  return typeof input === 'string' && ZIP_RE.test(input.trim())
}

export function normalizeAddress(
  input: Partial<PrecheckoutAddress> | null | undefined
): NormalizedAddress {
  const a = input || {}
  return {
    street: clean(a.street),
    unit: clean(a.unit, 60),
    city: clean(a.city, 100),
    state: normalizeState(a.state) || clean(a.state, 40),
    zip: clean(a.zip, 10),
    returnShipping:
      typeof a.returnShipping === 'string'
        ? a.returnShipping.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_RETURN)
        : '',
  }
}

export function validateAddress(input: Partial<PrecheckoutAddress> | null | undefined): {
  valid: boolean
  errors: AddressErrors
  address: NormalizedAddress
} {
  const address = normalizeAddress(input)
  const errors: AddressErrors = {}
  if (!address.street) errors.street = 'Enter your street address.'
  else if (address.street.length < 3 || !/[a-z]/i.test(address.street))
    errors.street = 'Enter a complete street address.'
  else if (PO_BOX_RE.test(address.street))
    errors.street = 'Enter a physical street address (not a P.O. Box).'
  if (!address.city) errors.city = 'Enter your city.'
  if (!address.state) errors.state = 'Select your state.'
  else if (!normalizeState(address.state)) errors.state = 'Select a valid U.S. state.'
  if (!address.zip) errors.zip = 'Enter your ZIP code.'
  else if (!isValidUsZip(address.zip))
    errors.zip = 'Enter a 5-digit ZIP code or ZIP+4 (e.g. 99201 or 99201-1234).'
  return { valid: Object.keys(errors).length === 0, errors, address }
}

/** One-line address, e.g. "123 W Main St, Apt 4, Spokane, WA 99201". */
export function formatAddressLine(a: NormalizedAddress): string {
  const streetPart = a.unit ? a.street + ', ' + a.unit : a.street
  return streetPart + ', ' + a.city + ', ' + a.state + ' ' + a.zip
}

type Attr = { key: string; value: string }

export function buildAddressAttributes(a: NormalizedAddress): Attr[] {
  const out: Attr[] = [
    { key: ADDRESS_ATTRIBUTE_KEYS.street, value: a.street },
    { key: ADDRESS_ATTRIBUTE_KEYS.unit, value: a.unit },
    { key: ADDRESS_ATTRIBUTE_KEYS.city, value: a.city },
    { key: ADDRESS_ATTRIBUTE_KEYS.state, value: a.state },
    { key: ADDRESS_ATTRIBUTE_KEYS.zip, value: a.zip },
    { key: ADDRESS_ATTRIBUTE_KEYS.full, value: formatAddressLine(a) },
    { key: ADDRESS_ATTRIBUTE_KEYS.returnShipping, value: a.returnShipping.replace(/\n/g, ', ') },
  ]
  // Shopify drops attributes with empty values; omit them explicitly.
  return out.filter((x) => x.value !== '')
}

/**
 * cartAttributesUpdate replaces the cart's attribute list, so merge: keep every
 * existing attribute that is not one of ours (e.g. other cart metadata), drop
 * stale address attributes, then add the new ones.
 */
export function mergeCartAttributes(existing: unknown, addressAttrs: Attr[]): Attr[] {
  const ours = new Set<string>(Object.values(ADDRESS_ATTRIBUTE_KEYS))
  const kept: Attr[] = Array.isArray(existing)
    ? existing
        .filter((x: any) => x && typeof x.key === 'string' && !ours.has(x.key))
        .map((x: any) => ({ key: x.key, value: x.value == null ? '' : String(x.value) }))
    : []
  return [...kept, ...addressAttrs]
}

export function buildAddressNoteBlock(a: NormalizedAddress): string {
  const lines = [
    ADDRESS_NOTE_HEADER,
    'Street address: ' + a.street,
    'Apartment / unit: ' + (a.unit || '-'),
    'City: ' + a.city,
    'State: ' + a.state,
    'ZIP: ' + a.zip,
    'Full address: ' + formatAddressLine(a),
  ]
  if (a.returnShipping) lines.push('Return shipping address: ' + a.returnShipping.replace(/\n/g, ', '))
  lines.push(ADDRESS_NOTE_FOOTER)
  return lines.join('\n')
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const BLOCK_RE = new RegExp(
  '\\n*' + escapeRe(ADDRESS_NOTE_HEADER) + '[\\s\\S]*?' + escapeRe(ADDRESS_NOTE_FOOTER) + '\\n*',
  'g'
)

/** Removes a previously written address block, keeping the rest of the note. */
export function stripAddressNoteBlock(note: string | null | undefined): string {
  if (typeof note !== 'string') return ''
  return note.replace(BLOCK_RE, '\n\n').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Keeps any existing cart note (customer / repair notes) and replaces only our
 * address block, so retrying checkout never duplicates the block.
 */
export function mergeAddressIntoNote(
  existingNote: string | null | undefined,
  a: NormalizedAddress
): string {
  const base = stripAddressNoteBlock(existingNote)
  const block = buildAddressNoteBlock(a)
  return base ? base + '\n\n' + block : block
}

export type CartMutationResult = { ok?: boolean; data?: any; errors?: any[] }

export type PrecheckoutApi = {
  fetchCart: (cartId: string) => Promise<CartMutationResult>
  updateAttributes: (cartId: string, attributes: Attr[]) => Promise<CartMutationResult>
  updateNote: (cartId: string, note: string) => Promise<CartMutationResult>
}

export type SaveAddressResult =
  | { ok: true; checkoutUrl: string | null }
  | { ok: false; reason: string }

function payloadCart(res: CartMutationResult | undefined, key: string): any | null {
  if (!res || res.ok === false) return null
  if (Array.isArray(res.errors) && res.errors.length > 0) return null
  const payload = res.data?.[key]
  if (!payload) return null
  if (Array.isArray(payload.userErrors) && payload.userErrors.length > 0) return null
  return payload.cart ?? null
}

/**
 * Saves the address on the Shopify cart and resolves ok only when BOTH the
 * attribute and note updates succeeded. Callers must not navigate otherwise.
 */
export async function saveAddressToCart(
  api: PrecheckoutApi,
  cartId: string,
  address: NormalizedAddress
): Promise<SaveAddressResult> {
  try {
    const fetched = await api.fetchCart(cartId)
    const current = fetched && fetched.ok !== false ? fetched.data?.cart ?? null : null
    if (!current) return { ok: false, reason: 'cart-not-found' }

    const attrs = mergeCartAttributes(current.attributes, buildAddressAttributes(address))
    const attrCart = payloadCart(await api.updateAttributes(cartId, attrs), 'cartAttributesUpdate')
    if (!attrCart) return { ok: false, reason: 'attributes-update-failed' }

    // Use the note from the attribute response when present so a note written
    // meanwhile is preserved.
    const existingNote = typeof attrCart.note === 'string' ? attrCart.note : current.note
    const note = mergeAddressIntoNote(existingNote, address)
    const noteCart = payloadCart(await api.updateNote(cartId, note), 'cartNoteUpdate')
    if (!noteCart) return { ok: false, reason: 'note-update-failed' }

    return {
      ok: true,
      checkoutUrl: noteCart.checkoutUrl || attrCart.checkoutUrl || current.checkoutUrl || null,
    }
  } catch (err: any) {
    return { ok: false, reason: 'exception: ' + (err?.message || String(err)) }
  }
}
