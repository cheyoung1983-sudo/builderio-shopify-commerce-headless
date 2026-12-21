import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Phone } from 'lucide-react'
import { HERO_CTA_ID } from './HeroSplit5050'
import { BUSINESS_INFO } from '@lib/business-info'

/** Mobile-only (<768px) fixed bar. Appears once the hero CTA row has scrolled out of view. */
export function StickyMobileCtaBar() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const target = document.getElementById(HERO_CTA_ID)
    if (!target || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => {
      // Show once the CTA row is gone off the TOP of the viewport (not before it has been seen).
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      data-testid="sticky-mobile-cta"
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-dcp-emerald-bright/35 bg-dcp-navy/95 px-4 pt-3 backdrop-blur-md transition-transform duration-200 motion-reduce:transition-none md:hidden ${
        visible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
      }`}
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
    >
      <Link
        href="#checker"
        tabIndex={visible ? 0 : -1}
        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md bg-dcp-emerald px-4 font-dcp-sans text-[14px] font-semibold text-white"
      >
        Check Your Model
      </Link>
      <a
        href={BUSINESS_INFO.phoneHref}
        tabIndex={visible ? 0 : -1}
        aria-label={`Call ${BUSINESS_INFO.phoneDisplay}`}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/25 text-white"
      >
        <Phone className="h-5 w-5" aria-hidden="true" />
      </a>
    </div>
  )
}

export default StickyMobileCtaBar
