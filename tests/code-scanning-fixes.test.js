/**
 * Regression tests for the Dec 2026 CodeQL fixes.
 */
const fs = require('node:fs')
const path = require('node:path')

const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8')

describe('predictive search highlightHtml', () => {
  const { highlightHtml } = require('../pages/api/search/suggest')

  it('escapes markup in both the text and the highlighted match', () => {
    const out = highlightHtml('<img src=x onerror=alert(1)>', '<img')
    expect(out).toBe('<b>&lt;img</b> src=x onerror=alert(1)&gt;')
    expect(out).not.toMatch(/<img/)
  })

  it('returns escaped text when there is no match', () => {
    expect(highlightHtml('"iPhone"', 'samsung')).toBe('&quot;iPhone&quot;')
  })
})

describe('source-level hardening', () => {
  it('customer account cookies are always Secure and HttpOnly', () => {
    for (const f of ['pages/api/account/login.ts', 'pages/api/account/callback.ts']) {
      const src = read(f)
      expect(src).not.toMatch(/isSecure \?/)
      expect(src).toMatch(/HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/)
    }
  })

  it('mail-in draft never stores the device passcode', () => {
    const src = read('components/MailInRepairRequest.tsx')
    const saveBlock = src.slice(src.indexOf('const draftData = {'), src.indexOf("sessionStorage.setItem('dcp_mail_in_repair_draft'"))
    expect(saveBlock).not.toMatch(/\bpasscode\b,/)
    expect(src).not.toMatch(/setPasscode\(parsed\.passcode\)/)
  })

  it('tribal verification redirect only allows exact Persona hosts', () => {
    const src = read('components/tribal/TribalVerificationModal.tsx')
    expect(src).not.toMatch(/endsWith\('withpersona\.com'\)/)
    expect(src).toMatch(/endsWith\('\.withpersona\.com'\)/)
  })

  it('workflows declare least-privilege token permissions', () => {
    for (const f of ['.github/workflows/ci.yml', '.github/workflows/stale-branches.yml']) {
      expect(read(f)).toMatch(/^permissions:\n  contents: read$/m)
    }
  })
})
