const fs = require('fs')
const path = require('path')
const vm = require('vm')

const script = fs.readFileSync(path.join(__dirname, '../scripts/check-prod-audit.cjs'), 'utf8')

function runAudit(result, offline = '1') {
  const messages = []
  let exitCode = 0
  const context = {
    __dirname: path.join(__dirname, '../scripts'),
    require: (name) => name === 'node:child_process' ? { spawnSync: () => result } : require(name),
    process: {
      env: { AUDIT_SKIP_OFFLINE: offline },
      platform: process.platform,
      exit: (code) => { throw { exitCode: code } },
    },
    console: {
      warn: (message) => messages.push(message),
      error: (message) => messages.push(message),
      log: (message) => messages.push(message),
    },
  }
  try {
    vm.runInNewContext(script, context)
  } catch (error) {
    if (typeof error.exitCode !== 'number') throw error
    exitCode = error.exitCode
  }
  return { exitCode, messages }
}

describe('production audit offline bypass', () => {
  const failure = (code) => ({
    status: 1,
    stdout: JSON.stringify({ error: { code, summary: 'audit failed' } }),
    stderr: '',
  })

  test.each(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT'])(
    'skips a recognized network error %s only when enabled',
    (code) => {
      expect(runAudit(failure(code)).exitCode).toBe(0)
      expect(runAudit(failure(code), '0').exitCode).toBe(1)
    },
  )

  test.each(['ENOLOCK', 'E401', 'E403', 'E500'])('does not skip %s', (code) => {
    expect(runAudit(failure(code)).exitCode).toBe(1)
  })

  test('does not skip malformed output or subprocess failures', () => {
    expect(runAudit({ status: 1, stdout: 'not json', stderr: 'ENOTFOUND' }).exitCode).toBe(1)
    expect(runAudit({ status: null, stdout: '', stderr: '', error: { code: 'ENOENT' } }).exitCode).toBe(1)
    expect(runAudit({ ...failure('ENOTFOUND'), error: { code: 'ENOBUFS' } }).exitCode).toBe(1)
    expect(runAudit({ ...failure('ENOTFOUND'), status: null, signal: 'SIGTERM' }).exitCode).toBe(1)
    expect(runAudit({ ...failure('ENOTFOUND'), status: 0 }).exitCode).toBe(1)
    expect(runAudit({ ...failure('ENOTFOUND'), status: undefined }).exitCode).toBe(1)
  })

  test('continues to enforce the configured severity threshold', () => {
    const report = (severity) => ({
      status: 1,
      stdout: JSON.stringify({ vulnerabilities: { example: { name: 'example', severity } } }),
      stderr: '',
    })
    expect(runAudit(report('moderate')).exitCode).toBe(0)
    expect(runAudit(report('high')).exitCode).toBe(1)
  })
})
