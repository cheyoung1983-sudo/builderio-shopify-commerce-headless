#!/usr/bin/env node

/**
 * Production Dependency Audit
 * Mirrors the CI step `npm audit --omit=dev --audit-level=high` so advisories
 * (e.g. sanitize-html / domutils) are caught before push or build instead of in CI.
 * Fix path: `npm audit fix` (or bump the direct dependency), then commit package-lock.json.
 *
 * Env:
 *   AUDIT_LEVEL         minimum failing severity (default: high)
 *   AUDIT_SKIP_OFFLINE  set to "1" to warn instead of fail when the registry is unreachable
 */

const { spawnSync } = require('node:child_process')
const path = require('node:path')

const REPO_ROOT = path.resolve(__dirname, '..')
const LEVELS = ['info', 'low', 'moderate', 'high', 'critical']
const level = LEVELS.includes(process.env.AUDIT_LEVEL) ? process.env.AUDIT_LEVEL : 'high'

const result = spawnSync('npm', ['audit', '--omit=dev', '--json'], {
  cwd: REPO_ROOT,
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
  shell: process.platform === 'win32',
})

let report
try {
  report = JSON.parse(result.stdout)
} catch {
  report = null
}

if (result.error || result.signal || result.status === null || !report || report.error) {
  const reason = result.error?.message || report?.error?.summary || result.stderr?.trim() || 'unparseable npm audit output'
  const networkErrors = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT']
  if (!result.error && !result.signal && Number.isInteger(result.status) && result.status > 0 &&
      process.env.AUDIT_SKIP_OFFLINE === '1' && networkErrors.includes(report?.error?.code)) {
    console.warn(`check-prod-audit: SKIPPED (audit unavailable: ${reason})`)
    process.exit(0)
  }
  console.error(`check-prod-audit: FAILED (audit unavailable: ${reason})`)
  process.exit(1)
}

const threshold = LEVELS.indexOf(level)
const offenders = Object.values(report.vulnerabilities || {}).filter(
  (v) => LEVELS.indexOf(v.severity) >= threshold,
)

if (offenders.length > 0) {
  console.error(`check-prod-audit: FAILED (${offenders.length} production vulnerabilities >= ${level})`)
  for (const v of offenders) {
    const fix = v.fixAvailable
    const hint =
      fix && typeof fix === 'object'
        ? `fix: ${fix.name}@${fix.version}${fix.isSemVerMajor ? ' (major)' : ''}`
        : fix
          ? 'fix: npm audit fix'
          : 'no fix available'
    console.error(`- ${v.name} [${v.severity}] range ${v.range} — ${hint}`)
  }
  console.error('Run `npm audit fix`, then commit package-lock.json.')
  process.exit(1)
}

console.log(`check-prod-audit: OK (no production vulnerabilities >= ${level})`)
