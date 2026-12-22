const fs = require('node:fs')
const path = require('node:path')

const repoRoot = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8').replace(/\s+/g, ' ')

const LABEL = 'Mail-In Diagnostic Fee Policy'

describe('Mail-In Diagnostic Fee Policy wording is consistent with the footer', () => {
  const policies = read('lib/shopify-policies.ts')

  test('/policies/refund-policy displays "Mail-In Diagnostic Fee Policy" even when Shopify titles it "Refund Policy"', () => {
    expect(policies).toContain(`'refund-policy': { field: 'refundPolicy', title: '${LABEL}' },`)
    expect(policies).toContain("if (handle === 'refund-policy') return POLICY_ROUTES['refund-policy'].title")
    expect(policies).not.toContain("title: 'Refund Policy'")
  })

  test('the /policies/refund-policy URL and Shopify refundPolicy field are unchanged', () => {
    expect(policies).toContain(`'refund-policy': { field: 'refundPolicy', title: '${LABEL}' },`)
    expect(read('pages/policies/[handle].tsx')).toContain('canonical={`${getBaseUrl()}/policies/${handle}`}')
  })

  test('other policy pages keep their Shopify titles', () => {
    expect(policies).toContain("return shopifyTitle || POLICY_ROUTES[handle].title")
    expect(policies).toContain("'privacy-policy': { field: 'privacyPolicy', title: 'Privacy Policy' },")
    expect(policies).toContain("'shipping-policy': { field: 'shippingPolicy', title: 'Shipping Policy' },")
  })

  test('policy page uses the display-title helper for H1, breadcrumb, and meta title', () => {
    expect(read('pages/policies/[handle].tsx')).toContain('title: getPolicyDisplayTitle(handle, policy?.title),')
  })

  test('/return-policy bottom note links to /policies/refund-policy as "Mail-In Diagnostic Fee Policy"', () => {
    const page = read('pages/return-policy.tsx')
    expect(page).toMatch(
      /<Link href="\/policies\/refund-policy"[^>]*> Mail-In Diagnostic Fee Policy <\/Link>/
    )
    expect(page).not.toMatch(/<Link href="\/policies\/refund-policy"[^>]*> Refund Policy <\/Link>/)
  })

  test('footer link to /policies/refund-policy reads "Mail-In Diagnostic Fee Policy"', () => {
    expect(read('components/common/Footer.tsx')).toMatch(
      /href="\/policies\/refund-policy"[^>]*> Mail-In Diagnostic Fee Policy <\/Link>/
    )
  })
})
