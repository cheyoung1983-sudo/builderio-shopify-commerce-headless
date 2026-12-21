import React from 'react'
import { HeroSplit5050 } from './HeroSplit5050'
import { DarkDiagnosticChecker } from './DarkDiagnosticChecker'
import { LightCatalogGrid } from './LightCatalogGrid'
import { DarkTrustAndFooter } from './DarkTrustAndFooter'
import { StickyMobileCtaBar } from './StickyMobileCtaBar'
import { FAQAccordion } from '@components/common/FAQAccordion'
import type { ShopifyProductNode } from '@services/shopify'

/**
 * Homepage redesign: Band 1 HeroSplit5050, Band 2 DarkDiagnosticChecker, Band 3 LightCatalogGrid
 * (then the existing Repair Warranties & Timelines FAQ), Band 4 DarkTrustAndFooter + sticky mobile CTA bar.
 * Products come from live Shopify Storefront data passed in by pages/index.tsx.
 */
export function HomeRedesign({ products }: { products: ShopifyProductNode[] }) {
  return (
    <div className="font-dcp-sans text-dcp-ink">
      <HeroSplit5050 />
      <DarkDiagnosticChecker products={products} />
      <LightCatalogGrid products={products} />
      <div className="bg-dcp-canvas">
        <FAQAccordion
          id="homepage-faq"
          title="Repair Warranties & Timelines FAQ"
          subtitle="Clear answers on our 1-year replacement warranty, mail-in repair, and turnaround times."
        />
      </div>
      <DarkTrustAndFooter />
      <StickyMobileCtaBar />
    </div>
  )
}

export default HomeRedesign
