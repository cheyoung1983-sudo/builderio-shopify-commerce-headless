'use client'

import { useEffect, useState, type RefObject } from 'react'
import { launcherOverlapsContent } from '@lib/launcher-overlap'

/**
 * Watches the floating Repair AI launcher and reports whether it sits on top of page content.
 * Re-checks on scroll, resize and DOM changes, throttled to one check per animation frame.
 */
export function useLauncherOverlap(rootRef: RefObject<HTMLElement | null>, enabled = true): boolean {
  const [overlapping, setOverlapping] = useState(false)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document.elementsFromPoint !== 'function') {
      setOverlapping(false)
      return
    }
    let frame = 0

    const check = () => {
      frame = 0
      const root = rootRef.current
      const launcher = root?.querySelector<HTMLElement>('#elevenlabs-agent-toggle-btn') ?? null
      // Open panel: the shopper is using the agent, so never dim it.
      const open = Boolean(root?.querySelector('#elevenlabs-agent-card'))
      if (!launcher || open) {
        setOverlapping(false)
        return
      }
      const rect = launcher.getBoundingClientRect()
      const next = launcherOverlapsContent(rect, (x, y) => document.elementsFromPoint(x, y))
      setOverlapping((prev) => (prev === next ? prev : next))
    }

    const schedule = () => {
      if (frame) return
      frame = window.requestAnimationFrame(check)
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true, capture: true })
    window.addEventListener('resize', schedule)
    const mutations = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null
    mutations?.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden'] })
    // Late-loading images/fonts change layout without scroll events.
    const interval = window.setInterval(schedule, 1000)

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule, { capture: true } as EventListenerOptions)
      window.removeEventListener('resize', schedule)
      mutations?.disconnect()
      window.clearInterval(interval)
    }
  }, [rootRef, enabled])

  return overlapping
}

export default useLauncherOverlap
