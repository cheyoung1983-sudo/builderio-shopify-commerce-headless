/**
 * Pre-checkout physical street address (bag -> Shopify Checkout).
 */
const fs = require('fs')
const path = require('path')
const ts = require('typescript')

function loadTs(rel) {
  const file = path.join(__dirname, '..', rel)
  const src = fs.readFileSync(file, 'utf8')
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, esModuleInterop: true },
    fileName: file,
  })
  const mod = { exports: {} }
  const req = (id) => {
    if (id.startsWith('.')) {
      const base = path.join(path.dirname(file), id)
      for (const ext of ['.ts', '.tsx', '/index.ts']) {
        if (fs.existsSync(base + ext)) return loadTs(path.relative(path.join(__dirname, '..'), base + ext))
      }
    }
    return require(id)
  }
  new Function('require', 'module', 'exports', outputText)(req, mod, mod.exports)
  return mod.exports
}

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')
const lib = loadTs('lib/precheckout-address.ts')

const good = { street: ' 123 W  Main St ', unit: 'Apt 4', city: 'Spokane', state: 'wa', zip: '99201' }

describe('validation', () => {
  test('accepts a complete address and normalizes it', () => {
    const r = lib.validateAddress(good)
    expect(r.valid).toBe(true)
    expect(r.address).toEqual({ street: '123 W Main St', unit: 'Apt 4', city: 'Spokane', state: 'WA', zip: '99201', returnShipping: '' })
  })

  test('apartment/unit and return-shipping address are optional', () => {
    expect(lib.validateAddress({ ...good, unit: '', returnShipping: '' }).valid).toBe(true)
  })

  test.each(['street', 'city', 'state', 'zip'])('%s is required', (field) => {
    const r = lib.validateAddress({ ...good, [field]: '   ' })
    expect(r.valid).toBe(false)
    expect(r.errors[field]).toBeTruthy()
  })

  test('missing input is invalid', () => {
    expect(lib.validateAddress(undefined).valid).toBe(false)
    expect(lib.validateAddress(null).valid).toBe(false)
  })

  test.each([
    ['99201', true],
    ['99201-1234', true],
    [' 99201 ', true],
    ['9920', false],
    ['992011', false],
    ['99201-123', false],
    ['99201 1234', false],
    ['ABCDE', false],
    ['99201-', false],
  ])('ZIP %s -> %s', (zip, ok) => {
    expect(lib.isValidUsZip(zip)).toBe(ok)
    expect(lib.validateAddress({ ...good, zip }).valid).toBe(ok)
  })

  test('state accepts full names and rejects unknown values', () => {
    expect(lib.validateAddress({ ...good, state: 'Washington' }).address.state).toBe('WA')
    expect(lib.validateAddress({ ...good, state: 'ZZ' }).valid).toBe(false)
  })

  test.each(['PO Box 123', 'P.O. Box 9', 'P O Box 44', 'Post Office Box 7'])('rejects non-physical %s', (street) => {
    const r = lib.validateAddress({ ...good, street })
    expect(r.valid).toBe(false)
    expect(r.errors.street).toMatch(/physical/i)
  })

  test('does not reject streets that merely contain similar letters', () => {
    expect(lib.validateAddress({ ...good, street: '45 Boxwood Ln' }).valid).toBe(true)
  })
})

describe('attribute and note serialization', () => {
  const a = lib.normalizeAddress({ ...good, returnShipping: 'PO Box 5\nSpokane, WA 99210' })

  test('attribute keys and values', () => {
    expect(lib.buildAddressAttributes(a)).toEqual([
      { key: 'Physical Street Address', value: '123 W Main St' },
      { key: 'Physical Apartment/Unit', value: 'Apt 4' },
      { key: 'Physical City', value: 'Spokane' },
      { key: 'Physical State', value: 'WA' },
      { key: 'Physical ZIP', value: '99201' },
      { key: 'Physical Address', value: '123 W Main St, Apt 4, Spokane, WA 99201' },
      { key: 'Return Shipping Address', value: 'PO Box 5, Spokane, WA 99210' },
    ])
  })

  test('optional empty fields are omitted', () => {
    const keys = lib.buildAddressAttributes(lib.normalizeAddress({ ...good, unit: '' })).map((x) => x.key)
    expect(keys).not.toContain('Physical Apartment/Unit')
    expect(keys).not.toContain('Return Shipping Address')
  })

  test('merge keeps unrelated cart attributes and replaces stale address ones', () => {
    const merged = lib.mergeCartAttributes(
      [
        { key: '_source', value: 'agent' },
        { key: 'Physical ZIP', value: '00000' },
        { key: 'Physical Apartment/Unit', value: 'Old' },
      ],
      lib.buildAddressAttributes(lib.normalizeAddress({ ...good, unit: '' }))
    )
    expect(merged[0]).toEqual({ key: '_source', value: 'agent' })
    expect(merged.filter((x) => x.key === 'Physical ZIP')).toEqual([{ key: 'Physical ZIP', value: '99201' }])
    expect(merged.some((x) => x.key === 'Physical Apartment/Unit')).toBe(false)
  })

  test('note block format', () => {
    expect(lib.buildAddressNoteBlock(lib.normalizeAddress(good))).toBe(
      [
        '--- Physical street address ---',
        'Street address: 123 W Main St',
        'Apartment / unit: Apt 4',
        'City: Spokane',
        'State: WA',
        'ZIP: 99201',
        'Full address: 123 W Main St, Apt 4, Spokane, WA 99201',
        '--- End physical street address ---',
      ].join('\n')
    )
  })
})

describe('note preservation', () => {
  const a = lib.normalizeAddress(good)
  const b = lib.normalizeAddress({ ...good, street: '9 Oak Ave', unit: '' })

  test('empty note gets only the block', () => {
    expect(lib.mergeAddressIntoNote(null, a)).toBe(lib.buildAddressNoteBlock(a))
    expect(lib.mergeAddressIntoNote('', a)).toBe(lib.buildAddressNoteBlock(a))
  })

  test('existing customer note is kept above the block', () => {
    const out = lib.mergeAddressIntoNote('Please call before returning.\nGate code on file.', a)
    expect(out.startsWith('Please call before returning.\nGate code on file.\n\n--- Physical street address ---')).toBe(true)
    expect(out.endsWith('--- End physical street address ---')).toBe(true)
  })

  test('retry replaces the old block instead of duplicating it, keeping the customer note', () => {
    const first = lib.mergeAddressIntoNote('Leave at desk', a)
    const second = lib.mergeAddressIntoNote(first, b)
    const third = lib.mergeAddressIntoNote(second, b)
    expect(third).toBe(second)
    expect(second.startsWith('Leave at desk\n\n')).toBe(true)
    expect(second.match(/--- Physical street address ---/g)).toHaveLength(1)
    expect(second).toContain('9 Oak Ave')
    expect(second).not.toContain('123 W Main St')
  })

  test('customer text after the block is preserved too', () => {
    const note = lib.buildAddressNoteBlock(a) + '\n\nAfter note'
    const out = lib.mergeAddressIntoNote(note, b)
    expect(out).toContain('After note')
    expect(out.match(/--- Physical street address ---/g)).toHaveLength(1)
  })
})

describe('saveAddressToCart', () => {
  const a = lib.normalizeAddress(good)
  const cart = (extra = {}) => ({ id: 'c1', note: 'Customer note', checkoutUrl: 'https://checkout.example/c1', attributes: [{ key: '_source', value: 'x' }], ...extra })
  const ok = (key, c) => ({ ok: true, data: { [key]: { cart: c, userErrors: [] } } })

  function api(overrides = {}) {
    return {
      fetchCart: jest.fn(async () => ({ ok: true, data: { cart: cart() } })),
      updateAttributes: jest.fn(async () => ok('cartAttributesUpdate', cart())),
      updateNote: jest.fn(async () => ok('cartNoteUpdate', cart())),
      ...overrides,
    }
  }

  test('writes merged attributes and preserved note, returns checkoutUrl', async () => {
    const m = api()
    const r = await lib.saveAddressToCart(m, 'c1', a)
    expect(r).toEqual({ ok: true, checkoutUrl: 'https://checkout.example/c1' })
    expect(m.updateAttributes.mock.calls[0][1][0]).toEqual({ key: '_source', value: 'x' })
    const note = m.updateNote.mock.calls[0][1]
    expect(note.startsWith('Customer note\n\n')).toBe(true)
    expect(note).toContain('Street address: 123 W Main St')
  })

  test('fails when attribute update has userErrors, and does not write the note', async () => {
    const m = api({ updateAttributes: jest.fn(async () => ({ ok: true, data: { cartAttributesUpdate: { cart: null, userErrors: [{ message: 'bad' }] } } })) })
    expect((await lib.saveAddressToCart(m, 'c1', a)).ok).toBe(false)
    expect(m.updateNote).not.toHaveBeenCalled()
  })

  test('fails when note update fails', async () => {
    const m = api({ updateNote: jest.fn(async () => ({ ok: false, errors: [{ message: 'down' }] })) })
    expect((await lib.saveAddressToCart(m, 'c1', a)).ok).toBe(false)
  })

  test('fails when the cart cannot be fetched or a call throws', async () => {
    expect((await lib.saveAddressToCart(api({ fetchCart: jest.fn(async () => ({ ok: true, data: { cart: null } })) }), 'c1', a)).ok).toBe(false)
    expect((await lib.saveAddressToCart(api({ updateAttributes: jest.fn(async () => { throw new Error('network') }) }), 'c1', a)).ok).toBe(false)
  })
})

describe('wiring', () => {
  test('approved notice text is exact', () => {
    expect(lib.PRECHECKOUT_ADDRESS_NOTICE).toBe(
      'Please provide your complete physical street address, including any apartment or unit number, city, state, and ZIP code. We need this information for service documentation and efficient repair intake. We also keep this address for tax and service documentation. Complete, accurate details help us avoid delays. If your return-shipping address is different, please provide it separately.'
    )
  })

  test('drawer and /cart share CartSidebarView, which renders the address form', () => {
    expect(read('pages/cart.tsx')).toMatch(/CartSidebarView/)
    expect(read('components/common/Layout.tsx')).toMatch(/<CartSidebarView \/>/)
    expect(read('components/cart/CartSidebarView/CartSidebarView.tsx')).toMatch(/<PrecheckoutAddressForm \/>/)
  })

  test('the form disables checkout until the address is valid', () => {
    const src = read('components/cart/PrecheckoutAddressForm/PrecheckoutAddressForm.tsx')
    expect(src).toMatch(/disabled=\{!valid \|\| busy\}/)
    expect(src).toMatch(/PRECHECKOUT_ADDRESS_NOTICE/)
  })

  test('CartContext saves the address after reconcile and before navigating', () => {
    const src = read('context/CartContext.tsx')
    const body = src.slice(src.indexOf('const proceedToCheckout = useCallback'))
    const iRec = body.indexOf('await enqueueReconcile()')
    const iSave = body.indexOf('await saveAddressToCart(')
    const iNav = body.indexOf('window.location.href = url')
    expect(iRec).toBeGreaterThan(-1)
    expect(iSave).toBeGreaterThan(iRec)
    expect(iNav).toBeGreaterThan(iSave)
    expect(body).toMatch(/if \(!address \|\| !checked\.valid\)/)
  })
})
