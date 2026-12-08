const path = require('node:path')
const { spawnSync } = require('node:child_process')

const projectDir = path.resolve(__dirname, '..')
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const env = { ...process.env, NODE_ENV: 'production' }

for (const command of [['run', 'precheck:build'], ['exec', 'next', '--', 'build']]) {
  // Only Windows needs a shell (npm.cmd); there we pass one command string so
  // Node doesn't emit DEP0190 (shell:true + args array). The args are fixed.
  const isWindows = process.platform === 'win32'
  const result = isWindows
    ? spawnSync(`${npmCommand} ${command.join(' ')}`, { cwd: projectDir, env, stdio: 'inherit', shell: true })
    : spawnSync(npmCommand, command, { cwd: projectDir, env, stdio: 'inherit' })

  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

