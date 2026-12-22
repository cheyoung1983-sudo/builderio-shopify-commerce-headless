/**
 * Overlap check for the floating Repair AI launcher (components/voice/FloatingVoiceAgentWrapper.tsx).
 *
 * The launcher is "overlapping content" when any element under its footprint is text, a badge, an
 * image/SVG, a card, a heading or a control. The launcher itself and plain layout/background
 * containers (html, body, main, sections, wrappers with no text of their own) do not count.
 */

export interface RectLike {
  left: number
  top: number
  width: number
  height: number
}

export type ElementsFromPoint = (x: number, y: number) => Element[]

/** Launcher, its containers and anything else that must never count as "content underneath". */
export const LAUNCHER_SELECTOR =
  '#floating-voice-agent-root-container, #elevenlabs-voice-agent-container, #nprogress, #viewport-scroll-progress-bar'

const MEDIA_TAGS = new Set(['IMG', 'SVG', 'PICTURE', 'VIDEO', 'CANVAS'])
const CONTROL_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY'])
const TEXT_TAGS = new Set([
  'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'DT', 'DD', 'TD', 'TH', 'BLOCKQUOTE', 'FIGCAPTION',
  'SPAN', 'STRONG', 'EM', 'B', 'SMALL', 'CODE', 'TIME',
])

/** Sample points inside the rect: a 4 x 3 grid inset from the edges. */
export function samplePoints(rect: RectLike, cols = 4, rows = 3): Array<[number, number]> {
  const points: Array<[number, number]> = []
  const insetX = Math.min(6, rect.width / 4)
  const insetY = Math.min(6, rect.height / 4)
  for (let c = 0; c < cols; c++) {
    const x = rect.left + insetX + ((rect.width - 2 * insetX) * c) / (cols - 1)
    for (let r = 0; r < rows; r++) {
      const y = rect.top + insetY + ((rect.height - 2 * insetY) * r) / (rows - 1)
      points.push([x, y])
    }
  }
  return points
}

function hasDirectText(el: Element): boolean {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3 && (node.textContent ?? '').trim().length > 0) return true
  }
  return false
}

/** True when this single element is readable/visible content rather than a plain container. */
export function isContentElement(el: Element): boolean {
  if (typeof el.closest === 'function' && el.closest(LAUNCHER_SELECTOR)) return false
  const tag = el.tagName.toUpperCase()
  if (tag === 'HTML' || tag === 'BODY') return false
  if (MEDIA_TAGS.has(tag) || CONTROL_TAGS.has(tag)) return true
  const role = el.getAttribute('role')
  if (role === 'article' || role === 'button' || role === 'link' || role === 'img') return true
  if (TEXT_TAGS.has(tag) && hasDirectText(el)) return true
  // Generic containers (div, section, ...) only count when they hold text directly.
  return hasDirectText(el)
}

/**
 * elementsFromPoint lists the top-most element first, then its ancestors. Skip the launcher's own
 * layers, then judge the first element underneath it.
 */
export function pointHasContent(stack: Element[]): boolean {
  for (const el of stack) {
    if (typeof el.closest === 'function' && el.closest(LAUNCHER_SELECTOR)) continue
    return isContentElement(el)
  }
  return false
}

export function launcherOverlapsContent(rect: RectLike, elementsFromPoint: ElementsFromPoint): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false
  return samplePoints(rect).some(([x, y]) => pointHasContent(elementsFromPoint(x, y)))
}
