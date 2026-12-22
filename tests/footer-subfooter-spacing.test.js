const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.resolve(__dirname, '..')
const footer = fs.readFileSync(path.join(repoRoot, 'components/common/Footer.tsx'), 'utf8')

// The sub-footer legal row: from its flex container to the cookie preferences button.
const rowStart = footer.indexOf('footer-privacy-policy-link')
const rowEnd = footer.indexOf('footer-cookie-preferences-btn')
const row = footer.slice(footer.lastIndexOf('<div', rowStart), footer.indexOf('</button>', rowEnd))

const LABELS = [
  'Privacy Policy',
  'Terms of Service',
  'SMS Terms',
  'Shipping Information',
  'Return &amp; Refund Policy',
  'Mail-In Diagnostic Fee Policy',
  'Cookie Preferences',
]

describe('sub-footer legal links are separated consistently', () => {
  test('the row is the wrapping flex row with a column gap', () => {
    expect(row).toContain('flex flex-wrap items-center justify-center gap-x-6 gap-y-2')
  })

  test('every neighbouring pair of links has an explicit space between them', () => {
    for (let i = 0; i < LABELS.length - 1; i++) {
      const a = row.indexOf(LABELS[i])
      const b = row.indexOf(LABELS[i + 1], a + LABELS[i].length)
      expect(a).toBeGreaterThan(-1)
      expect(b).toBeGreaterThan(a)
      const between = row.slice(a + LABELS[i].length, b)
      // close the current element, then an explicit {' '} (flex ignores it visually, text extraction keeps it)
      expect(between).toMatch(/<\/(Link|button)>\s*\{' '\}\s*<(Link|button)/)
    }
  })

  test('"Return & Refund Policy" and "Mail-In Diagnostic Fee Policy" are not run together', () => {
    const a = row.indexOf('Return &amp; Refund Policy')
    const b = row.indexOf('Mail-In Diagnostic Fee Policy')
    expect(b).toBeGreaterThan(a)
    expect(row.slice(a, b)).toContain("{' '}")
    expect(row).not.toMatch(/Return &amp; Refund Policy\s*<\/Link>\s*<Link/)
  })

  test('the explicit spaces are identical for all six gaps', () => {
    expect((row.match(/\{' '\}/g) || []).length).toBe(LABELS.length - 1)
  })
})
