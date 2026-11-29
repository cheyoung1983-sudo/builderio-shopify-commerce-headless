/**
 * @jest-environment node
 *
 * Regression test for /admin hanging on "Synchronizing system health...".
 * Admin pages used to send the Firebase ID token as `Authorization: Bearer`,
 * which replaces the browser's cached HTTP Basic credentials, so proxy.ts
 * answered 401 and Chrome opened its native Sign in box. They now send it on
 * X-Firebase-ID-Token; after Basic passes, the proxy forwards it as
 * `Authorization: Bearer` to the API route, which still verifies it.
 */
const { execFileSync } = require('node:child_process')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { NextRequest } = require('next/server')
const { createFirebaseJwtMock } = require('./helpers/firebase-jwt-mock')

const repoRoot = path.resolve(__dirname, '..')
const url = (rel) => pathToFileURL(path.join(repoRoot, rel)).href

const jwtMock = createFirebaseJwtMock('dcpllcrev4')
const OWNER_TOKEN = jwtMock.signIdToken({ email: 'ryan@displaycellpros.com', email_verified: true })
const OUTSIDER_TOKEN = jwtMock.signIdToken({ email: 'staff@displaycellpros.com', email_verified: true })
const UNVERIFIED_OWNER_TOKEN = jwtMock.signIdToken({ email: 'ryan@displaycellpros.com', email_verified: false })

const BASIC = 'Basic ' + Buffer.from('owner:strong-test-password').toString('base64')
const HEALTH = 'https://www.displaycellpros.com/api/health'

/** Runs lib/tribal/admin-auth.ts isAdminSession for each Authorization value (undefined = none). */
function isAdminSessionFor(authorizations) {
  const script = `
    const realFetch = globalThis.fetch
    globalThis.fetch = async (u, init) => {
      if (String(u).includes('securetoken@system.gserviceaccount.com')) {
        return new Response(JSON.stringify(${JSON.stringify(jwtMock.certsPayload)}), {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' },
        })
      }
      return realFetch(u, init)
    }
    const auth = await import(${JSON.stringify(url('lib/tribal/admin-auth.ts'))})
    const values = ${JSON.stringify(authorizations)}
    const out = []
    for (const a of values) out.push(await auth.isAdminSession({ headers: a ? { authorization: a } : {}, query: {} }))
    console.log(JSON.stringify(out))
  `
  const out = execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', '--input-type=module', '-e', script], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'test', AUTH0_DOMAIN: '', AUTH0_CLIENT_ID: '', AUTH0_SECRET: '' },
  })
  return JSON.parse(out.trim().split('\n').pop())
}

describe('admin Firebase ID token header (X-Firebase-ID-Token)', () => {
  const { proxy } = require('../proxy')
  const { ADMIN_ID_TOKEN_HEADER, adminIdTokenHeaders, looksLikeIdToken } = require('../lib/admin-id-token-header')
  const ORIGINAL = { ...process.env }

  beforeEach(() => {
    process.env.ADMIN_USERNAME = 'owner'
    process.env.ADMIN_PASSWORD = 'strong-test-password'
  })
  afterEach(() => {
    process.env = { ...ORIGINAL }
  })

  /** Authorization header the API route will see after the proxy (null = proxy rejected). */
  const forwardedAuthorization = (res) => {
    if (res.status !== 200) return null
    const overridden = (res.headers.get('x-middleware-override-headers') || '').split(',')
    return overridden.includes('authorization') ? res.headers.get('x-middleware-request-authorization') : undefined
  }

  test('client helper never touches Authorization', () => {
    expect(adminIdTokenHeaders(OWNER_TOKEN)).toEqual({ [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN })
    expect(adminIdTokenHeaders(null)).toEqual({})
    expect(Object.keys(adminIdTokenHeaders(OWNER_TOKEN)).map((k) => k.toLowerCase())).not.toContain('authorization')
    expect(looksLikeIdToken(OWNER_TOKEN)).toBe(true)
    expect(looksLikeIdToken('not a jwt')).toBe(false)
    expect(looksLikeIdToken('a.b.c'.repeat(5000))).toBe(false)
  })

  test('still fails closed (503) when the admin password is not configured, even with an ID token', () => {
    delete process.env.ADMIN_USERNAME
    delete process.env.ADMIN_PASSWORD
    const res = proxy(new NextRequest(HEALTH, { headers: { [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN } }))
    expect(res.status).toBe(503)
  })

  test('no auth -> 401 at the proxy', () => {
    expect(proxy(new NextRequest(HEALTH)).status).toBe(401)
  })

  test('ID token header alone (no Basic) -> 401 at the proxy', () => {
    expect(proxy(new NextRequest(HEALTH, { headers: { [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN } })).status).toBe(401)
  })

  test('Bearer on Authorization does not skip Basic -> 401 at the proxy', () => {
    expect(proxy(new NextRequest(HEALTH, { headers: { authorization: `Bearer ${OWNER_TOKEN}` } })).status).toBe(401)
  })

  test('wrong Basic password + valid ID token -> 401 at the proxy', () => {
    const bad = 'Basic ' + Buffer.from('owner:wrong').toString('base64')
    const res = proxy(new NextRequest(HEALTH, { headers: { authorization: bad, [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN } }))
    expect(res.status).toBe(401)
  })

  test('Basic + ID token header -> proxy forwards Bearer to the route and drops the custom header', () => {
    const res = proxy(new NextRequest(HEALTH, { headers: { authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN } }))
    expect(res.status).toBe(200)
    expect(forwardedAuthorization(res)).toBe(`Bearer ${OWNER_TOKEN}`)
    expect(res.headers.get('x-middleware-request-x-firebase-id-token')).toBeNull()
  })

  test('Basic + junk ID token header -> Authorization is left as Basic', () => {
    const res = proxy(new NextRequest(HEALTH, { headers: { authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: 'junk' } }))
    expect(res.status).toBe(200)
    expect(forwardedAuthorization(res)).toBe(BASIC)
  })

  test('end to end: only Basic + a verified allowlisted owner token passes isAdminSession', () => {
    const through = (headers) => forwardedAuthorization(proxy(new NextRequest(HEALTH, { headers })))
    const basicOnly = through({ authorization: BASIC })
    const owner = through({ authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN })
    const outsider = through({ authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: OUTSIDER_TOKEN })
    const unverified = through({ authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: UNVERIFIED_OWNER_TOKEN })
    const tampered = through({ authorization: BASIC, [ADMIN_ID_TOKEN_HEADER]: OWNER_TOKEN.slice(0, -4) + 'AAAA' })

    // Basic only: the password alone is not an owner session (route answers 403).
    expect(isAdminSessionFor([basicOnly, owner, outsider, unverified, tampered])).toEqual([false, true, false, false, false])
  })
})
