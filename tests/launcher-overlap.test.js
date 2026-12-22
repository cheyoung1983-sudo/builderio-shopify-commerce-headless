const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const repoRoot = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

function load(rel) {
  const out = ts.transpileModule(read(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const m = { exports: {} }
  new Function('module', 'exports', 'require', out)(m, m.exports, require)
  return m.exports
}

const { launcherOverlapsContent, isContentElement, samplePoints, pointHasContent } = load('lib/launcher-overlap.ts')

const el = (html) => {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild
}
const rect = { left: 100, top: 100, width: 160, height: 48 }

describe('isContentElement', () => {
  test('text, badges, headings, images, svg and controls count as content', () => {
    expect(isContentElement(el('<p>Mail-in repair</p>'))).toBe(true)
    expect(isContentElement(el('<span>RETURNS &amp; WARRANTY COVERED</span>'))).toBe(true)
    expect(isContentElement(el('<h2>Screens</h2>'))).toBe(true)
    expect(isContentElement(el('<img alt="" src="/x.png">'))).toBe(true)
    expect(isContentElement(el('<svg></svg>'))).toBe(true)
    expect(isContentElement(el('<button>Quick Add</button>'))).toBe(true)
    expect(isContentElement(el('<a href="/x">View</a>'))).toBe(true)
    expect(isContentElement(el('<div role="article"></div>'))).toBe(true)
  })

  test('plain page and section background containers do not count', () => {
    document.body.innerHTML = '<main><section id="s"><div id="d"></div></section></main>'
    expect(isContentElement(document.body)).toBe(false)
    expect(isContentElement(document.documentElement)).toBe(false)
    expect(isContentElement(document.querySelector('main'))).toBe(false)
    expect(isContentElement(document.getElementById('s'))).toBe(false)
    expect(isContentElement(document.getElementById('d'))).toBe(false)
    expect(isContentElement(el('<span>   </span>'))).toBe(false)
  })

  test('the launcher itself never counts', () => {
    document.body.innerHTML =
      '<aside id="floating-voice-agent-root-container"><div id="elevenlabs-voice-agent-container"><button id="elevenlabs-agent-toggle-btn"><span>Repair AI</span></button></div></aside>'
    expect(isContentElement(document.getElementById('elevenlabs-agent-toggle-btn'))).toBe(false)
    expect(isContentElement(document.querySelector('#elevenlabs-agent-toggle-btn span'))).toBe(false)
  })
})

describe('launcherOverlapsContent', () => {
  const launcherStack = () => {
    document.body.innerHTML =
      '<aside id="floating-voice-agent-root-container"><button id="elevenlabs-agent-toggle-btn"><span>Repair AI</span></button></aside><section id="bg"></section><p id="copy">Warranty text</p>'
    return document
  }

  test('samples a grid of points inside the rect', () => {
    const pts = samplePoints(rect)
    expect(pts).toHaveLength(12)
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(rect.left)
      expect(x).toBeLessThanOrEqual(rect.left + rect.width)
      expect(y).toBeGreaterThanOrEqual(rect.top)
      expect(y).toBeLessThanOrEqual(rect.top + rect.height)
    }
  })

  test('true when the element under the launcher is text', () => {
    const d = launcherStack()
    const stack = [d.getElementById('elevenlabs-agent-toggle-btn'), d.getElementById('copy'), d.body]
    expect(launcherOverlapsContent(rect, () => stack)).toBe(true)
  })

  test('true when the element under the launcher is an image', () => {
    const d = launcherStack()
    const img = el('<img alt="" src="/x.png">')
    expect(launcherOverlapsContent(rect, () => [d.getElementById('elevenlabs-agent-toggle-btn'), img])).toBe(true)
  })

  test('false over a plain background, even with the launcher on top of the stack', () => {
    const d = launcherStack()
    const stack = [d.querySelector('#elevenlabs-agent-toggle-btn span'), d.getElementById('elevenlabs-agent-toggle-btn'), d.getElementById('bg'), d.body, d.documentElement]
    expect(launcherOverlapsContent(rect, () => stack)).toBe(false)
    expect(pointHasContent(stack)).toBe(false)
  })

  test('only overlapping when at least one sample point hits content', () => {
    const d = launcherStack()
    const bg = [d.getElementById('bg'), d.body]
    const text = [d.getElementById('copy'), d.body]
    let calls = 0
    expect(launcherOverlapsContent(rect, () => (++calls === 7 ? text : bg))).toBe(true)
    expect(launcherOverlapsContent(rect, () => bg)).toBe(false)
  })

  test('false for an empty rect', () => {
    expect(launcherOverlapsContent({ left: 0, top: 0, width: 0, height: 0 }, () => [el('<p>x</p>')])).toBe(false)
  })
})

describe('Repair AI launcher wiring', () => {
  const wrapper = read('components/voice/FloatingVoiceAgentWrapper.tsx')
  const hook = read('hooks/useLauncherOverlap.ts')
  const css = read('styles/globals.css')

  test('wrapper tracks overlap and exposes it as data-overlapping', () => {
    expect(wrapper).toContain('useLauncherOverlap(rootRef')
    expect(wrapper).toContain("data-overlapping={overlapping ? 'true' : 'false'}")
    expect(wrapper).toContain('ref={rootRef}')
  })

  test('checks are throttled with requestAnimationFrame on scroll and resize and use elementsFromPoint', () => {
    expect(hook).toContain('window.requestAnimationFrame(check)')
    expect(hook).toContain("window.addEventListener('scroll', schedule")
    expect(hook).toContain("window.addEventListener('resize', schedule)")
    expect(hook).toContain('document.elementsFromPoint(x, y)')
    expect(hook).toContain("#elevenlabs-agent-card")
  })

  test('overlapping idle launcher goes translucent, hover/focus/active restore full opacity', () => {
    expect(css).toContain('#floating-voice-agent-root-container[data-overlapping="true"] #elevenlabs-agent-toggle-btn {\n  opacity: 0.3;')
    for (const state of [':hover', ':focus-visible', ':active']) {
      expect(css).toContain('#elevenlabs-agent-toggle-btn' + state)
    }
    expect(css).toContain(':has(#elevenlabs-agent-card)')
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*#floating-voice-agent-root-container #elevenlabs-agent-toggle-btn \{\s*transition: none;/)
  })

  test('below md the launcher sits above the sticky mobile CTA bar', () => {
    const block = css.slice(css.indexOf('@media (max-width: 767.98px)'))
    expect(block).toContain('#elevenlabs-voice-agent-container')
    expect(block).toContain('bottom: calc(5.75rem + env(safe-area-inset-bottom, 0px))')
    // sticky bar: pt-3 (12px) + 44px button + >=12px bottom padding = ~68px; 5.75rem = 92px leaves clearance
    expect(5.75 * 16).toBeGreaterThan(12 + 44 + 12 + 8)
    expect(read('components/home/StickyMobileCtaBar.tsx')).toContain('md:hidden')
  })
})
