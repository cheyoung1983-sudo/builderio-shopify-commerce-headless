import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import { CornerBracketFrame } from './CornerBracketFrame'
import { StatusBadgeMono } from './StatusBadgeMono'
import { HERO_PROOF, HOME_HEADLINE, HOME_SUBTITLE } from '@lib/home-content'

export const HERO_CTA_ID = 'home-hero-cta'

/** Band 1: 50/50 hero. Proof bar stays text-only (the WGP logo lives in the Band 3 trust strip). */
export function HeroSplit5050() {
  const proof = [HERO_PROOF.veteran, HERO_PROOF.fitment, HERO_PROOF.sourcing]
  return (
    <section
      aria-labelledby="home-hero-title"
      className="mx-auto flex w-full max-w-[1440px] flex-col bg-dcp-canvas md:min-h-[640px] md:flex-row"
    >
      <div className="relative flex w-full flex-col justify-center gap-6 px-5 py-10 sm:px-8 md:w-1/2 md:px-16 md:py-[72px]">
        <CornerBracketFrame tone="light" />
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-0 top-0 hidden w-12 bg-dcp-mint md:block"
        />

        <div className="relative flex flex-wrap items-center gap-3">
          <StatusBadgeMono icon>Guaranteed Fit</StatusBadgeMono>
          <span className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-dcp-emerald">
            Spokane, WA · Veteran-Owned
          </span>
        </div>

        <h1
          id="home-hero-title"
          className="relative font-dcp-display text-[36px] font-normal leading-[40px] tracking-[-0.02em] text-dcp-display md:text-[48px] md:leading-[54px]"
        >
          {HOME_HEADLINE}
        </h1>

        <p className="relative max-w-[480px] font-dcp-sans text-[18px] leading-7 text-dcp-ink/80">{HOME_SUBTITLE}</p>

        <div id={HERO_CTA_ID} className="relative flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="#checker"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-dcp-emerald px-6 py-[14px] font-dcp-sans text-[15px] font-semibold text-white transition-colors hover:bg-dcp-emerald-badge focus:outline-none focus-visible:ring-2 focus-visible:ring-dcp-emerald focus-visible:ring-offset-2"
          >
            Check Your Model
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="#catalog"
            className="inline-flex items-center justify-center rounded-md border border-dcp-ink/25 px-6 py-[14px] font-dcp-sans text-[15px] font-semibold text-dcp-ink transition-colors hover:border-dcp-emerald hover:text-dcp-emerald focus:outline-none focus-visible:ring-2 focus-visible:ring-dcp-emerald focus-visible:ring-offset-2"
          >
            Browse All Parts
          </Link>
        </div>

        <dl className="relative mt-2 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-dcp-ink/10 pt-6 sm:grid-cols-[auto_auto_1fr]">
          {proof.map((item, index) => (
            <div
              key={item.label}
              className={`min-w-0 sm:pl-6 sm:first:pl-0 sm:[&:not(:first-child)]:border-l sm:[&:not(:first-child)]:border-dcp-ink/10 ${index === 2 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <dt className="whitespace-nowrap font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-dcp-emerald">
                {item.label}
              </dt>
              <dd className="mt-1 font-dcp-sans text-[13px] leading-5 text-dcp-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="relative aspect-[16/10] w-full overflow-hidden md:aspect-auto md:w-1/2">
        <Image
          src="/images/brand/workbench-crop.jpg"
          alt="Phone repair bench in Spokane with precision screwdrivers, tweezers, a replacement display flex and a game controller"
          fill
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover"
        />
        <CornerBracketFrame tone="photo" />
        <span className="absolute bottom-8 left-8 hidden bg-dcp-navy/85 px-3 py-2 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white md:inline-flex">
          Repair bench · Spokane, WA
        </span>
      </div>
    </section>
  )
}

export default HeroSplit5050
