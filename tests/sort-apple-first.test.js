const fs = require('fs')
const path = require('path')
const ts = require('typescript')

// Load lib/sort-apple-first.ts by transpiling it on the fly (no ts-jest here).
function load() {
  const src = fs.readFileSync(path.join(__dirname, '../lib/sort-apple-first.ts'), 'utf8')
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const m = { exports: {} }
  new Function('module', 'exports', out)(m, m.exports)
  return m.exports
}
const { sortAppleFirst, isAppleProduct } = load()

const p = (title, extra = {}) => ({ title, availableForSale: true, ...extra })
const titles = (list) => list.map((x) => x.title)

describe('isAppleProduct', () => {
  test('matches iPhone / iPad / Apple in the title, case-insensitive', () => {
    expect(isAppleProduct(p('LCD Screen Replacement for iPhone 13'))).toBe(true)
    expect(isAppleProduct(p('iPad 10th Gen Glass Repair'))).toBe(true)
    expect(isAppleProduct(p('IPHONE 16 battery'))).toBe(true)
    expect(isAppleProduct(p('Apple Watch screen'))).toBe(true)
  })
  test('Samsung Galaxy and the mail-in kit are not Apple', () => {
    expect(isAppleProduct(p('Samsung Galaxy S24 Ultra Screen Replacement'))).toBe(false)
    expect(isAppleProduct(p('Galaxy S23 OLED'))).toBe(false)
    expect(isAppleProduct(p('Mail-In Diagnostic Kit'))).toBe(false)
    expect(isAppleProduct(p('PS5 HDMI Port Repair'))).toBe(false)
  })
  test('falls back to vendor, then tags, when the title has no Apple word', () => {
    expect(isAppleProduct(p('Screen Replacement 6.1"', { vendor: 'Apple' }))).toBe(true)
    expect(isAppleProduct(p('Screen Replacement 6.1"', { vendor: ' apple ' }))).toBe(true)
    expect(isAppleProduct(p('Screen Replacement 6.1"', { tags: ['screen', 'Apple'] }))).toBe(true)
    expect(isAppleProduct(p('Screen Replacement 6.1"', { vendor: 'Samsung', tags: ['screen'] }))).toBe(false)
  })
})

describe('sortAppleFirst', () => {
  test('lists Apple products before Samsung and other brands', () => {
    const input = [
      p('Samsung Galaxy S22 Ultra Screen'),
      p('Samsung Galaxy S21 Ultra Screen'),
      p('iPhone 15 Screen'),
      p('Xbox Series X HDMI Port'),
      p('iPhone 14 OLED'),
      p('Mail-In Diagnostic Kit'),
    ]
    expect(titles(sortAppleFirst(input))).toEqual([
      'iPhone 15 Screen',
      'iPhone 14 OLED',
      'Samsung Galaxy S22 Ultra Screen',
      'Samsung Galaxy S21 Ultra Screen',
      'Xbox Series X HDMI Port',
      'Mail-In Diagnostic Kit',
    ])
  })

  test('is stable: original order is kept inside each group', () => {
    const input = ['G', 'iPhone 3', 'B', 'iPhone 1', 'A', 'iPad 2'].map((t) => p(t))
    expect(titles(sortAppleFirst(input))).toEqual(['iPhone 3', 'iPhone 1', 'iPad 2', 'G', 'B', 'A'])
  })

  test('available items come before sold-out ones inside each group', () => {
    const input = [
      p('Galaxy sold out', { availableForSale: false }),
      p('iPhone 16 battery sold out', { availableForSale: false }),
      p('Galaxy in stock'),
      p('iPhone 15 in stock'),
    ]
    expect(titles(sortAppleFirst(input))).toEqual([
      'iPhone 15 in stock',
      'iPhone 16 battery sold out',
      'Galaxy in stock',
      'Galaxy sold out',
    ])
  })

  test('uses the first variant when availableForSale is missing', () => {
    const soldOut = { title: 'iPhone A', variants: { edges: [{ node: { availableForSale: false } }] } }
    const inStock = { title: 'iPhone B', variants: { edges: [{ node: { availableForSale: true } }] } }
    expect(titles(sortAppleFirst([soldOut, inStock]))).toEqual(['iPhone B', 'iPhone A'])
  })

  test('does not mutate the input and handles empty lists', () => {
    const input = [p('Galaxy'), p('iPhone')]
    const copy = [...input]
    const result = sortAppleFirst(input)
    expect(input).toEqual(copy)
    expect(result).not.toBe(input)
    expect(sortAppleFirst([])).toEqual([])
  })

  test('only reorders: the same products come back, nothing added or changed', () => {
    const input = [p('Galaxy', { price: 1 }), p('iPhone', { price: 2 })]
    const result = sortAppleFirst(input)
    expect(result).toHaveLength(2)
    expect(result[0]).toBe(input[1])
    expect(result[1]).toBe(input[0])
  })
})

describe('Apple-first wiring', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')

  test('home and /products opt in; collection pages and Builder blocks do not', () => {
    // The homepage catalog band (components/home/LightCatalogGrid.tsx) renders the grid for pages/index.tsx.
    expect(read('pages/index.tsx')).toContain('<HomeRedesign')
    expect(read('components/home/LightCatalogGrid.tsx')).toMatch(/<ProductGrid[\s\S]*?\bappleFirst\b[\s\S]*?\/>/)
    expect(read('pages/products.tsx')).toMatch(/<ProductGrid[\s\S]*?\bappleFirst\b[\s\S]*?\/>/)
    expect(read('pages/collection/[handle].tsx')).not.toMatch(/appleFirst/)
    expect(read('pages/[...path].tsx')).not.toMatch(/appleFirst/)
    expect(read('blocks/ProductGrid/ProductGrid.tsx')).not.toMatch(/appleFirst/)
  })

  test('ProductGrid applies it only for the default relevance sort with no search text', () => {
    const src = read('components/products/ProductGrid.tsx')
    // The helper is called exactly once, inside the 'relevance' case.
    expect(src.match(/sortAppleFirst\(/g)).toHaveLength(1)
    const relevanceCase = src.slice(src.indexOf("case 'relevance':"), src.indexOf("case 'best-selling':"))
    expect(relevanceCase).toMatch(/appleFirst && !searchQuery\.trim\(\)/)
    // Explicit sorts keep their own comparators and never call the helper.
    for (const key of ['price-asc', 'price-desc', 'title-asc', 'title-desc']) {
      const start = src.indexOf(`case '${key}':`)
      const end = src.indexOf('break', start)
      expect(src.slice(start, end)).not.toMatch(/sortAppleFirst/)
    }
  })

  test('no prices or Admin API in the helper', () => {
    const src = read('lib/sort-apple-first.ts')
    expect(src).not.toMatch(/priceRange|\bamount\b|shopify-admin/)
  })
})
