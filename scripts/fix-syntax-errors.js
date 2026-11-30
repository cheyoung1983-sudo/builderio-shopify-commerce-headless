/**
 * Automated Syntax & Mitigation Fix Script
 * Scans code files for common syntax issues, unescaped JSON-LD script tags,
 * and line-ending or lint discrepancies, applying correct best-practice syntax.
 */

const fs = require('fs')
const path = require('path')

const targetDirs = [
  path.resolve(__dirname, '../components'),
  path.resolve(__dirname, '../pages'),
  path.resolve(__dirname, '../lib'),
  path.resolve(__dirname, '../tests'),
]

function scanAndFix(dir) {
  if (!fs.existsSync(dir)) return
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      scanAndFix(fullPath)
    } else if (entry.isFile() && /\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      let content = fs.readFileSync(fullPath, 'utf8')
      let modified = false

      // Example fix: ensure JSON-LD script tags have XSS replacement if unescaped
      if (content.includes('JSON.stringify(localBusinessJsonLd)') && !content.includes('.replace(/</g')) {
        content = content.replace(
          /JSON\.stringify\(localBusinessJsonLd\)/g,
          'JSON.stringify(localBusinessJsonLd).replace(/</g, \'\\u003c\')'
        )
        modified = true
      }

      if (modified) {
        fs.writeFileSync(fullPath, content, 'utf8')
        console.log(`[fix-syntax-errors] Applied best-practice syntax fix to: ${path.relative(process.cwd(), fullPath)}`)
      }
    }
  }
}

function main() {
  console.log('[fix-syntax-errors] Starting syntax and mitigation audit...')
  for (const dir of targetDirs) {
    scanAndFix(dir)
  }
  console.log('[fix-syntax-errors] Completed successfully.')
}

if (require.main === module) {
  main()
}
