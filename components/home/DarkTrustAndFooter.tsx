import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { BUSINESS_INFO } from '@lib/business-info'
import { isTribalDiscountLinkVisible } from '@lib/launch-schedule'
import { TRIBAL_DISCOUNT_LINE, TRIBAL_DISCOUNT_PRELAUNCH_LINE } from '@lib/home-content'

const SHOP_LINKS = [
  { href: '/#catalog', label: 'Catalog' },
  { href: '/products', label: 'All Products' },
  { href: '/services-faq', label: 'Services & FAQ' },
  { href: '/diagnosis', label: 'Get a diagnosis' },
]

/** Band 4: dark trust row + brand row. The global site footer (policies, hours, newsletter) still follows. */
export function DarkTrustAndFooter() {
  const tribalLive = isTribalDiscountLinkVisible()
  return (
    <section aria-label="Trust and contact" className="dcp-blueprint bg-dcp-navy px-4 py-12 pb-24 text-white sm:px-8 md:py-16 md:pb-16">
      <div className="relative mx-auto flex w-full max-w-[1280px] flex-col gap-10">
        <div className="grid gap-6 border-b border-white/10 pb-8 sm:grid-cols-3">
          <div>
            <p className="font-dcp-sans text-[15px] font-semibold">Veteran-Owned</p>
            <p className="mt-1 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Spokane, WA</p>
          </div>
          <div>
            <p className="font-dcp-sans text-[15px] font-semibold">Guaranteed Fit</p>
            <p className="mt-1 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">On every matched part</p>
          </div>
          <div data-testid="tribal-discount-mention">
            <p className="font-dcp-sans text-[15px] font-semibold">
              {tribalLive ? (
                <Link href="/tribal-discount" className="underline-offset-4 hover:underline">
                  {TRIBAL_DISCOUNT_LINE}
                </Link>
              ) : (
                TRIBAL_DISCOUNT_PRELAUNCH_LINE
              )}
            </p>
            <p className="mt-1 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">
              Enrolled members of federally recognized tribes
            </p>
          </div>
        </div>

        <div className="grid gap-8 md:grid-cols-[auto_1fr_auto_auto] md:items-center">
          <div className="flex h-[96px] w-[160px] items-center justify-center rounded-lg border border-white/10 bg-dcp-canvas p-3">
            <Image src="/images/brand/logo-trimmed.png" alt="Display & Cell Pros" width={1511} height={722} className="h-full w-auto object-contain" />
          </div>
          <div>
            <p className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Display &amp; Cell Pros LLC</p>
            <p className="mt-2 font-dcp-display text-[28px] leading-8">Veteran-Owned Electronics Repair Specialist</p>
          </div>
          <nav aria-label="Shop links">
            <p className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Shop</p>
            <ul className="mt-2 space-y-1.5">
              {SHOP_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-dcp-sans text-[14px] text-white hover:text-dcp-emerald-bright">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">Contact</p>
            <p className="mt-2 font-dcp-mono text-[13px] text-white/80">
              <a href={BUSINESS_INFO.phoneHref} className="hover:text-white">{BUSINESS_INFO.phoneDisplay}</a> · displaycellpros.com
            </p>
            <p className="mt-1 font-dcp-mono text-[13px] text-white/80">Spokane, WA</p>
          </div>
        </div>

        <p className="border-t border-white/10 pt-6 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60">
          © 2026 Display &amp; Cell Pros LLC. All rights reserved.
        </p>
      </div>
    </section>
  )
}

export default DarkTrustAndFooter
