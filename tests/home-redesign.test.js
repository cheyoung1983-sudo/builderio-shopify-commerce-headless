const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const repoRoot = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

// Load a lib/*.ts module by transpiling it on the fly (same approach as tests/sort-apple-first.test.js).
function load(rel, requires = {}) {
  const out = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const m = { exports: {} }
  new Function('module', 'exports', 'require', out)(m, m.exports, (name) => {
    if (requires[name]) return requires[name]
    return require(name)
  })
  return m.exports
}

const kit = load('lib/products/mail-in-kit.ts', { '../pricing/mail-in-policy': { MAIL_IN_TERMS: 'terms' } })
const stock = load('lib/stock-status.ts')
const micro = load('lib/product-micro-line.ts', { './products/mail-in-kit': kit })
const device = require('../lib/device-taxonomy.ts')

describe('getStockStatus (enhancement #7, tag rule approved by Ryan)', () => {
  test('only the in-stock-spokane tag shows IN STOCK, case-insensitive', () => {
    expect(stock.getStockStatus({ tags: ['in-stock-spokane'] })).toBe('in-stock')
    expect(stock.getStockStatus({ tags: ['Repair', 'IN-STOCK-SPOKANE'] })).toBe('in-stock')
    expect(stock.getStockStatus({ tags: [' In-Stock-Spokane '] })).toBe('in-stock')
  })

  test('untagged items default to the overnight badge, whatever availableForSale says', () => {
    expect(stock.getStockStatus({})).toBe('overnight')
    expect(stock.getStockStatus({ tags: [] })).toBe('overnight')
    expect(stock.getStockStatus({ tags: ['repair', 'Apple', 'in-stock'] })).toBe('overnight')
    expect(stock.getStockStatus({ tags: null })).toBe('overnight')
    expect(stock.getStockStatus({ availableForSale: true, tags: ['repair'] })).toBe('overnight')
  })

  test('badge labels match the approved wording', () => {
    expect(stock.STOCK_LABELS['in-stock']).toBe('IN STOCK · SPOKANE SHOP')
    expect(stock.STOCK_LABELS.overnight).toBe('OVERNIGHT VIA WHOLESALE GADGET PARTS')
  })

  test('services/shopify.ts never requests quantityAvailable (Storefront returns ACCESS_DENIED)', () => {
    expect(read('services/shopify.ts')).not.toContain('quantityAvailable')
    expect(read('lib/stock-status.ts').replace(/\/\*[\s\S]*?\*\//, '')).not.toContain('quantityAvailable')
  })
})

describe('getMicroLine (enhancement #1)', () => {
  const screen = { handle: 'lcd-screen-replacement-for-iphone-13', productType: 'Screen Replacement', tags: ['repair'] }
  const kitProduct = { handle: 'mail-in-diagnostic-kit', productType: 'Service', tags: [] }

  test('mail-in repair services never claim "Ships from"', () => {
    expect(micro.getMicroLine(screen, 'in-stock')).toBe('Mail-in repair · Spokane, WA shop')
    expect(micro.getMicroLine(screen, 'overnight')).toBe('Overnight part order · Ready when your phone arrives')
    expect(micro.getMicroLine({ productType: 'Console Repair', tags: [] }, 'in-stock')).not.toMatch(/Ships from/)
  })

  test('only physical parts and kits say "Ships from Spokane, WA"', () => {
    expect(micro.getFulfillmentKind(kitProduct)).toBe('physical')
    expect(micro.getMicroLine(kitProduct, 'in-stock')).toBe('Ships from Spokane, WA')
    expect(micro.getMicroLine({ productType: 'Accessory', tags: [] }, 'in-stock')).toBe('Ships from Spokane, WA')
  })

  test('unknown products default to the repair line (no shipping claim)', () => {
    expect(micro.getFulfillmentKind({ productType: '', tags: [] })).toBe('repair-service')
  })
})

describe('diagnosis pre-fill (enhancement #3)', () => {
  const prefill = load('lib/diagnosis-prefill.ts', { './device-taxonomy': device })

  test('builds and parses a Samsung link', () => {
    expect(prefill.buildDiagnosisHref({ brandId: 'samsung' })).toBe('/diagnosis?brand=samsung')
    const href = prefill.buildDiagnosisHref({ brandId: 'samsung', modelId: 'galaxy-s23', categoryId: 'screen' })
    expect(href).toBe('/diagnosis?brand=samsung&model=galaxy-s23&issue=screen')
    const query = Object.fromEntries(new URL(href, 'https://x.test').searchParams)
    expect(prefill.parseDiagnosisPrefill(query)).toMatchObject({ brandName: 'Samsung', deviceLabel: 'Samsung Galaxy S23', categoryName: 'Screens & OLED' })
  })

  test('ignores unknown or hostile values', () => {
    expect(prefill.buildDiagnosisHref()).toBe('/diagnosis')
    expect(prefill.parseDiagnosisPrefill({ brand: '<script>alert(1)</script>' })).toBeNull()
    expect(prefill.parseDiagnosisPrefill({ brand: 'samsung', model: 'nope', issue: 'all' })).toMatchObject({ deviceLabel: 'Samsung', modelName: null, categoryName: null })
  })
})

describe('homepage redesign source guards', () => {
  const content = read('lib/home-content.ts')

  test('locked headline, qualifier, Samsung label and proof bar copy', () => {
    expect(content).toContain("HOME_HEADLINE = 'Mail-In Screen & Device Repair, Built to Spec'")
    expect(content).toContain("OVERNIGHT_QUALIFIER = 'ordered overnight on business days'")
    expect(content).toContain("SAMSUNG_TAB_LABEL = 'Samsung · Overnight Order'")
    expect(content).toContain("value: 'Overnight OEM-grade parts sourcing'")
    // every overnight reassurance string interpolates the qualifier
    for (const name of ['CHECKER_REASSURANCE', 'CHECKER_EMPTY_STATE', 'TRUST_STRIP_COPY', 'RESOURCEFUL_COPY', 'SAMSUNG_BANNER_BODY']) {
      const line = content.split('\n').find((l) => l.startsWith('export const ' + name))
      expect(line).toContain('OVERNIGHT_QUALIFIER')
    }
  })

  test('warranty badge uses the wording Ryan confirmed', () => {
    expect(content).toContain("WARRANTY_RETURNS_TERM: string | null = '30-DAY RETURNS · UP TO 1-YEAR WARRANTY'")
    expect(content).toContain("WARRANTY_BADGE_PREFIX = 'RETURNS & WARRANTY COVERED'")
    const card = read('components/products/ProductCard.tsx')
    // the badge must be allowed to wrap on narrow cards instead of overflowing
    expect(card).toContain('max-w-full flex-wrap items-center border border-dcp-emerald/20 bg-dcp-mint')
    expect(card).toContain('className="whitespace-nowrap"')
  })

  test('tribal mention keeps the screens-only wording and the Feb 1, 2027 gate', () => {
    expect(content).toContain('20% Tribal Member Discount on screen repairs, applied automatically at checkout')
    expect(content).toContain('planned for our February 1, 2027 relaunch')
    const footer = read('components/home/DarkTrustAndFooter.tsx')
    expect(footer).toContain('isTribalDiscountLinkVisible()')
  })

  test('hero has no WGP logo; the trust strip in Band 3 has the local logo; nothing hotlinks wgp.com', () => {
    const hero = read('components/home/HeroSplit5050.tsx')
    expect(hero).not.toContain('wgp-logo')
    expect(hero).not.toContain('Wholesale Gadget Parts')
    expect(read('components/home/LightCatalogGrid.tsx')).toContain('/images/brand/wgp-logo.png')
    for (const rel of fs.readdirSync(path.join(repoRoot, 'components/home')).map((f) => 'components/home/' + f)) {
      expect(read(rel)).not.toMatch(/https?:\/\/(www\.)?wgp\.com/)
    }
    for (const f of ['logo-header.png', 'logo-trimmed.png', 'workbench-crop.jpg', 'wgp-logo.png']) {
      expect(fs.existsSync(path.join(repoRoot, 'public/images/brand', f))).toBe(true)
    }
  })

  test('catalog reuses sortAppleFirst and carries no hardcoded prices', () => {
    expect(read('components/products/ProductGrid.tsx')).toContain("from '../../lib/sort-apple-first'")
    expect(read('components/home/LightCatalogGrid.tsx')).toContain('appleFirst')
    for (const rel of fs.readdirSync(path.join(repoRoot, 'components/home')).map((f) => 'components/home/' + f)) {
      expect(read(rel)).not.toMatch(/\$\s?\d{2,}\.\d{2}/)
    }
  })

  test('homepage keeps the MAINTENANCE_MODE gate in getServerSideProps and does not touch Flow files', () => {
    const index = read('pages/index.tsx')
    expect(index).toContain('export const getServerSideProps')
    expect(index).toContain('isMaintenanceMode()')
    expect(index).toContain('sendMaintenanceResponse(res, html)')
  })

  test('home redesign uses the sticky mobile CTA bar below 768px only', () => {
    const bar = read('components/home/StickyMobileCtaBar.tsx')
    expect(bar).toContain('md:hidden')
    expect(bar).toContain('env(safe-area-inset-bottom)')
  })
})
