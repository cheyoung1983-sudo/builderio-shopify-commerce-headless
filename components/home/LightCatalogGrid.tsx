import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Mail, MessageSquare, Phone } from 'lucide-react'
import { ProductGrid } from '../products/ProductGrid'
import { StatusBadgeMono } from './StatusBadgeMono'
import { useDeviceCompatibility } from '../../context/DeviceCompatibilityContext'
import type { ShopifyProductNode } from '@services/shopify'
import { BUSINESS_INFO } from '@lib/business-info'
import { buildDiagnosisHref } from '@lib/diagnosis-prefill'
import { isAppleProduct } from '@lib/sort-apple-first'
import { SUPPORTED_BRANDS } from '@lib/device-taxonomy'
import {
  CATALOG_EYEBROW,
  RESOURCEFUL_COPY,
  SAMSUNG_BANNER_BODY,
  SAMSUNG_BANNER_HEADLINE,
  SAMSUNG_TAB_LABEL,
  TRUST_STRIP_COPY,
} from '@lib/home-content'

export type CatalogTab = 'apple' | 'all' | 'samsung' | 'google' | 'other'

const TABS: Array<{ id: CatalogTab; label: string }> = [
  { id: 'apple', label: 'Apple (Featured)' },
  { id: 'all', label: 'All Parts' },
  { id: 'samsung', label: SAMSUNG_TAB_LABEL },
  { id: 'google', label: 'Google' },
  { id: 'other', label: 'Other Brands' },
]

const INITIAL_VISIBLE = 12

export function brandTabOf(product: Pick<ShopifyProductNode, 'title' | 'vendor' | 'tags'>): Exclude<CatalogTab, 'all'> {
  if (isAppleProduct(product)) return 'apple'
  const haystack = `${product.vendor ?? ''} ${product.title ?? ''}`.toLowerCase()
  if (/\b(samsung|galaxy)\b/.test(haystack)) return 'samsung'
  if (/\b(google|pixel)\b/.test(haystack)) return 'google'
  return 'other'
}

const contactBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-dcp-ink/25 px-4 font-dcp-sans text-[13px] font-semibold text-dcp-ink transition-colors hover:border-dcp-emerald hover:text-dcp-emerald'

function ContactActions() {
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`sms:${BUSINESS_INFO.telephone}`} className={contactBtn}>
        <MessageSquare className="h-4 w-4" aria-hidden="true" /> Send a Message
      </a>
      <a href={`mailto:${BUSINESS_INFO.email}`} className={contactBtn}>
        <Mail className="h-4 w-4" aria-hidden="true" /> Email Us
      </a>
      <a href={BUSINESS_INFO.phoneHref} className={contactBtn}>
        <Phone className="h-4 w-4" aria-hidden="true" /> Call <span className="font-dcp-mono tabular-nums">{BUSINESS_INFO.phoneDisplay}</span>
      </a>
    </div>
  )
}

/** Samsung banner: explains the overnight order and sends the visitor to /diagnosis pre-filled. */
function SamsungOvernightBanner() {
  const { selectedBrand, selectedModel, selectedCategory, setSelectedBrand, setSelectedModel } = useDeviceCompatibility()
  const samsung = SUPPORTED_BRANDS.find((b) => b.id === 'samsung')
  const model = selectedBrand?.id === 'samsung' ? selectedModel : null
  const href = buildDiagnosisHref({
    brandId: 'samsung',
    modelId: model?.id,
    categoryId: selectedBrand?.id === 'samsung' ? selectedCategory?.id : null,
  })
  return (
    <div
      id="samsung-overnight-banner"
      data-testid="samsung-overnight-banner"
      className="mb-6 flex flex-col gap-4 border border-dcp-emerald/25 bg-dcp-mint px-5 py-4 md:flex-row md:items-center md:justify-between"
    >
      <div className="min-w-0">
        <StatusBadgeMono>Overnight order</StatusBadgeMono>
        <p className="mt-2 font-dcp-sans text-[16px] font-semibold leading-6 text-dcp-ink">{SAMSUNG_BANNER_HEADLINE}</p>
        <p className="mt-1 max-w-2xl font-dcp-sans text-[14px] leading-5 text-dcp-ink/80">{SAMSUNG_BANNER_BODY}</p>
      </div>
      <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
        <Link
          href={href}
          data-testid="samsung-diagnosis-cta"
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-dcp-emerald px-5 font-dcp-sans text-sm font-semibold text-white transition-colors hover:bg-dcp-emerald-badge"
        >
          Start my diagnosis
        </Link>
        <Link
          href="#checker"
          onClick={() => {
            if (samsung && selectedBrand?.id !== 'samsung') {
              setSelectedBrand(samsung)
              setSelectedModel(null)
            }
          }}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-dcp-ink/25 bg-white px-5 font-dcp-sans text-sm font-semibold text-dcp-ink transition-colors hover:border-dcp-emerald hover:text-dcp-emerald"
        >
          Choose my Galaxy
        </Link>
      </div>
    </div>
  )
}

/** Band 3: light catalog fed by live Shopify products (no hardcoded lists, prices or stock labels). */
export function LightCatalogGrid({ products }: { products: ShopifyProductNode[] }) {
  const hasApple = useMemo(() => products.some((p) => brandTabOf(p) === 'apple'), [products])
  const [tab, setTab] = useState<CatalogTab>(hasApple ? 'apple' : 'all')
  const { selectedBrand } = useDeviceCompatibility()

  // A device picked in the checker jumps the catalog to that brand so matches are visible.
  useEffect(() => {
    if (!selectedBrand) return
    const next: CatalogTab = selectedBrand.id === 'apple' || selectedBrand.id === 'samsung' || selectedBrand.id === 'google'
      ? (selectedBrand.id as CatalogTab)
      : 'all'
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTab(next)
  }, [selectedBrand])

  const tabProducts = useMemo(
    () => (tab === 'all' ? products : products.filter((p) => brandTabOf(p) === tab)),
    [products, tab]
  )

  return (
    <section id="catalog" aria-labelledby="home-catalog-title" className="scroll-mt-20 bg-dcp-canvas px-4 py-12 sm:px-8 md:py-[72px]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8">
        {/* Ultra-lean trust strip: the only place the (locally bundled) WGP logo appears */}
        <div
          data-testid="ultra-lean-strip"
          className="flex flex-col gap-3 border border-dcp-emerald/20 bg-dcp-mint px-4 py-3 md:flex-row md:items-center"
        >
          <StatusBadgeMono className="self-start whitespace-nowrap">Ultra-lean model</StatusBadgeMono>
          <p className="flex-1 font-dcp-sans text-[14px] leading-5 text-dcp-ink">{TRUST_STRIP_COPY}</p>
          <Image
            src="/images/brand/wgp-logo.png"
            alt="Wholesale Gadget Parts"
            width={440}
            height={69}
            className="h-6 w-auto shrink-0 self-start md:self-center"
          />
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-dcp-emerald">{CATALOG_EYEBROW}</p>
            <h2 id="home-catalog-title" className="mt-3 font-dcp-display text-[36px] leading-[40px] tracking-[-0.015em] text-dcp-display md:text-[52px] md:leading-[54px]">
              Screens &amp; batteries, <em className="text-dcp-emerald">fitted right.</em>
            </h2>
            <p className="mt-3 font-dcp-sans text-[14px] leading-5 text-dcp-ink/70">
              Live from our Shopify catalog. Pricing and stock update automatically.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <div role="group" aria-label="Filter parts by brand" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {TABS.map((t) => {
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`catalog-tab-${t.id}`}
                    onClick={() => setTab(t.id)}
                    className={`whitespace-nowrap rounded-full border px-4 py-2 font-dcp-sans text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-dcp-emerald ${
                      active
                        ? 'border-dcp-emerald bg-dcp-mint text-dcp-emerald'
                        : 'border-dcp-ink/15 bg-white text-dcp-ink hover:border-dcp-emerald'
                    }`}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>
            <Link href="/products" className="font-dcp-sans text-[14px] font-semibold text-dcp-emerald underline-offset-4 hover:underline">
              Browse All Parts →
            </Link>
          </div>
        </div>

        <div>
          {tab === 'samsung' && <SamsungOvernightBanner />}
          {products.length === 0 ? (
            // Server-side Storefront fetch returned nothing: let the grid retry on the client (loading + error states).
            <ProductGrid variant="home" maxVisible={INITIAL_VISIBLE} showControls={false} appleFirst enableModalQuickView />
          ) : tabProducts.length > 0 ? (
            <ProductGrid
              key={tab}
              initialProducts={tabProducts}
              variant="home"
              maxVisible={INITIAL_VISIBLE}
              showControls={false}
              appleFirst
              enableModalQuickView
            />
          ) : (
            <div className="mx-auto max-w-xl border border-dashed border-dcp-ink/20 bg-white px-5 py-10 text-center" data-testid="catalog-empty-tab">
              <p className="font-dcp-sans text-[15px] leading-6 text-dcp-ink/85">{RESOURCEFUL_COPY}</p>
              <div className="mt-5 flex justify-center">
                <Link
                  href={buildDiagnosisHref()}
                  className="inline-flex min-h-[44px] items-center rounded-md bg-dcp-emerald px-5 font-dcp-sans text-sm font-semibold text-white hover:bg-dcp-emerald-badge"
                >
                  Request Overnight Part
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Persistent fallback card: zero dead ends below the grid */}
        <div data-testid="resourceful-card" className="flex flex-col gap-4 border border-dcp-ink/10 bg-white px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-2xl font-dcp-sans text-[15px] leading-6 text-dcp-ink/85">{RESOURCEFUL_COPY}</p>
          <ContactActions />
        </div>
      </div>
    </section>
  )
}

export default LightCatalogGrid
