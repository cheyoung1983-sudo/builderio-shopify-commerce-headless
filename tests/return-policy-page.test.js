const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.resolve(__dirname, '..')
// Collapse whitespace so assertions are not broken by JSX line wrapping.
const read = (rel) =>
  fs.readFileSync(path.join(repoRoot, rel), 'utf8').replace(/\s+/g, ' ')

describe('Return & Refund Policy page (/return-policy)', () => {
  const pagePath = 'pages/return-policy.tsx'

  test('route file exists at pages/return-policy.tsx and uses the site layout conventions', () => {
    expect(fs.existsSync(path.join(repoRoot, pagePath))).toBe(true)
    const page = read(pagePath)
    expect(page).toContain('export const getStaticProps')
    expect(page).toContain('canonical={`${getBaseUrl()}/return-policy`}')
    expect(page).toContain('<Breadcrumbs')
    expect(page).toContain("const title = 'Return & Refund Policy'")
  })

  test('includes all six required scannable sections in order', () => {
    const page = read(pagePath)
    const headings = [
      '1. Return Window &amp; Eligibility',
      '2. Exchanges',
      '3. Return Shipping &amp; Fees',
      '4. How to Start a Return',
      '5. Refunds &amp; Processing Time',
      '6. Damaged or Defective Items',
    ]
    let last = -1
    for (const heading of headings) {
      const idx = page.indexOf(heading)
      expect(idx).toBeGreaterThan(last)
      last = idx
    }
  })

  test('states the exact Google Merchant Center policy details', () => {
    const page = read(pagePath)
    for (const detail of [
      'Display &amp; Cell Pros',
      'United States',
      '30 days from the delivery date',
      'both defective and non-defective products',
      'Exchanges are accepted within the 30-day window',
      'unused, in their original packaging, and in the same condition you received them, with proof of purchase',
      'exempt from the unused requirement',
      'The customer is responsible for return shipping costs',
      'covers return shipping',
      '$0 (no restocking fee)',
      '$0 restocking fee',
      'original payment method within 5–7 business days after we receive and inspect the returned item',
    ]) {
      expect(page).toContain(detail)
    }
  })

  test('shows the confirmed return address and the site support email as a mailto link', () => {
    const page = read(pagePath)
    expect(page).toContain('6325 N Monroe #18308, Spokane, WA 99208')
    expect(page).toContain('href={`mailto:${BUSINESS_INFO.email}`}')
    expect(page).toMatch(/\{BUSINESS_INFO\.email\} <\/a>/)
    expect(read('lib/business-info.ts')).toContain(
      "email: 'support@displaycellpros.com'"
    )
  })

  test('has no [support email] or [return address] placeholders left', () => {
    const page = read(pagePath)
    expect(page).not.toContain('[support email]')
    expect(page).not.toContain('[return address]')
    expect(page).not.toMatch(/\[(support email|return address)\]/i)
  })

  test('footer links to /return-policy and keeps the existing /policies/refund-policy link', () => {
    const footer = read('components/common/Footer.tsx')
    expect(footer).toMatch(
      /id="footer-return-policy-link"\s+href="\/return-policy"/
    )
    expect(footer).toContain('Return &amp; Refund Policy')
    expect(footer).toMatch(
      /id="footer-refund-policy-link"\s+href="\/policies\/refund-policy"/
    )
    expect(footer).toMatch(
      /href="\/policies\/refund-policy"[\s\S]*?>\s*Mail-In Diagnostic Fee Policy\s*<\/Link>/
    )
    expect(footer).not.toMatch(/>\s*Refund Policy\s*<\/Link>/)
    expect(footer.indexOf('id="footer-return-policy-link"')).toBeLessThan(
      footer.indexOf('id="footer-refund-policy-link"')
    )
  })
})
