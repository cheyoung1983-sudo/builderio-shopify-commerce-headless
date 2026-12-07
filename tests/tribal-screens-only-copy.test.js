const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

const COPY_FILES = [
  'components/tribal/VerificationStatusDashboard.tsx',
  'components/tribal/SuccessToast.tsx',
  'components/tribal/TribalAccountSection.tsx',
  'components/tribal/TribalEligibilityChecker.tsx',
  'components/services/TribalEligibilityCalculator.tsx',
  'components/services/ServicesFaqAccordion.tsx',
  'components/account/TribalDiscountAccountCard.tsx',
  'components/ElevenLabsAgent.jsx',
  'pages/services-faq.tsx',
  'pages/account/index.tsx',
  'pages/tribal-discount.tsx',
  'content/tribal-verification-guide.html',
  'public/tribal-guide/tribal-guide.js',
]

// Customer-facing surfaces we may edit. lib/tribal/* is Flow's and is reported, not rewritten here.
const SURFACE_GLOBS = [
  'components',
  'pages',
  'content',
  path.join('public', 'tribal-guide'),
]

const BANNED_PHRASES = [
  'qualifying parts and screens',
  'wholesale repair components',
  '20% Off Parts',
  '20% OFF PARTS',
  'all repairs and accessories',
  'repairs and accessories',
  'repairs & accessories',
  'all replacement screens, batteries',
  'all repair parts',
  'all qualified catalog items',
  'Automatically applied to all orders',
  '20% Off Display Assemblies & Batteries',
  '20% Off Wholesale Parts',
  '$129.00 - $189.00',
  '$199.00 - $279.00',
  '$69.00 - $99.00',
  '$149.00 - $229.00',
]

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, acc)
    } else if (/\.(tsx?|jsx?|html|js)$/.test(entry.name)) {
      acc.push(full)
    }
  }
  return acc
}

describe('tribal discount copy is screens-only', () => {
  test('key surfaces say screen repairs, keep fixed 20%, and apply automatically at checkout', () => {
    const dashboard = read('components/tribal/VerificationStatusDashboard.tsx')
    expect(dashboard).toContain('on screen repairs')
    expect(dashboard).toContain('The fixed 20% is applied automatically at checkout')
    expect(dashboard).toContain('Battery replacements, iPad glass, and camera lens repairs are full price')
    expect(dashboard).not.toContain('qualifying parts and screens')

    const calculator = read('components/services/TribalEligibilityCalculator.tsx')
    expect(calculator).toContain('discountPercentage: 20')
    expect(calculator).toContain('Scenario 2: Commercial Identity Privileges (20% Off Screen Repairs)')
    expect(calculator).toContain('official fixed 20% discount on screen repairs, applied automatically at checkout')
    expect(calculator).toContain('20% OFF SCREEN REPAIRS')
    expect(calculator).not.toContain('wholesale repair components')
    expect(calculator).not.toContain('20% Off Parts')
    expect(calculator).not.toContain('20% OFF PARTS')

    const accordion = read('components/services/ServicesFaqAccordion.tsx')
    expect(accordion).toContain('fixed 20% discount on screen repairs')
    expect(accordion).toContain('applied automatically at checkout')
    expect(accordion).toContain('Battery replacements, iPad glass, and camera lens repairs are full price')

    const faqPage = read('pages/services-faq.tsx')
    expect(faqPage).toContain('20% Off Screen Repairs')
    expect(faqPage).toContain('fixed 20% off screen repairs at checkout')
    expect(faqPage).not.toContain('20% Off Parts')

    const account = read('pages/account/index.tsx')
    expect(account).toContain('Tribal Member Discount: 20% off screen repairs')
    expect(account).toContain('A fixed 20% off screen repairs, applied automatically at checkout')

    const discountPage = read('pages/tribal-discount.tsx')
    expect(discountPage).toContain('20% off screen repairs for tribal members')
    expect(discountPage).toContain('The discount applies to screen repairs only')
    expect(discountPage).toContain(('{TRIBAL_DISCOUNT_LINE}'))

    const agent = read('components/ElevenLabsAgent.jsx')
    expect(agent).toContain('See current pricing on the product page. We do not quote a price range here.')
    expect(agent).not.toContain('$149.00 - $229.00')
    expect(agent).not.toContain('$129.00 - $189.00')
  })

  test('banned parts/battery/all-repairs discount phrasing is gone from editable surfaces', () => {
    const files = SURFACE_GLOBS.flatMap((rel) => walkFiles(path.join(repoRoot, rel)))
    const hits = []
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8')
      for (const phrase of BANNED_PHRASES) {
        if (text.includes(phrase)) {
          hits.push(`${path.relative(repoRoot, file)}: ${phrase}`)
        }
      }
    }
    expect(hits).toEqual([])
  })

  test('every updated copy file still exists and does not change the 20% rate', () => {
    for (const rel of COPY_FILES) {
      const content = read(rel)
      expect(content.length).toBeGreaterThan(0)
      if (rel !== 'components/ElevenLabsAgent.jsx') {
        expect(content).toMatch(/20%/)
      }
      expect(content).not.toMatch(/15%|25% tribal|tribal.{0,20}15%/)
    }
  })

  test('launch-date tribal gating copy is unchanged', () => {
    const html = read('content/maintenance-homepage.html')
    expect(html).toContain('A 20% tribal member discount is planned for our February 1, 2027 relaunch')
    const nav = read('components/common/Navbar.tsx')
    expect(nav).toContain('isTribalDiscountLinkVisible')
    expect(nav).toContain('showTribalDiscountLink &&')
  })

  test('example guide chart discounts only the screen repair example', () => {
    const js = read('public/tribal-guide/tribal-guide.js')
    expect(js).toContain("label: 'Approved member: 20% off screen repairs (example prices, before tax)'")
    expect(js).toContain('data: [144.00, 100.00, 30.00, 25.00, 40.00, 130.00]')
    expect(js).toContain('data: [180.00, 100.00, 30.00, 25.00, 40.00, 130.00]')
    expect(js).toContain("var DISCOUNT_ON = '20% off screen repairs'")
    expect(js).not.toContain('repairs and accessories')
  })
})
