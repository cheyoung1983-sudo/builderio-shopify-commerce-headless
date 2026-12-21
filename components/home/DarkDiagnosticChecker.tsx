import React from 'react'
import Link from 'next/link'
import { Mail, MessageSquare, Phone } from 'lucide-react'
import { DeviceCompatibilityChecker } from '../products/DeviceCompatibilityChecker'
import { CornerBracketFrame } from './CornerBracketFrame'
import { useDeviceCompatibility } from '../../context/DeviceCompatibilityContext'
import type { ShopifyProductNode } from '@services/shopify'
import { BUSINESS_INFO } from '@lib/business-info'
import { buildDiagnosisHref } from '@lib/diagnosis-prefill'
import { getStockStatus } from '@lib/stock-status'
import {
  CHECKER_EMPTY_STATE,
  CHECKER_HEADING,
  CHECKER_REASSURANCE,
} from '@lib/home-content'

const quickAction =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-white/25 px-4 font-dcp-sans text-[13px] font-semibold text-white transition-colors hover:border-dcp-emerald-bright hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-dcp-emerald-bright'

/** Result slot under the checker: live match count from the same Shopify products the catalog shows. */
function CheckerResult({ products }: { products: ShopifyProductNode[] }) {
  const { selectedBrand, selectedModel, selectedCategory, isCompatible } = useDeviceCompatibility()
  if (!selectedModel || products.length === 0) {
    return (
      <p className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-white/60" data-testid="checker-result-idle">
        Select your phone to see matching parts: in stock, or ordered overnight on business days.
      </p>
    )
  }
  const matches = products.filter((p) => isCompatible(p))
  const inStock = matches.filter((p) => getStockStatus(p) === 'in-stock').length
  const href = buildDiagnosisHref({
    brandId: selectedBrand?.id,
    modelId: selectedModel.id,
    categoryId: selectedCategory?.id,
  })
  return (
    <div data-testid="checker-result" aria-live="polite" className="border-t border-white/10 pt-4">
      {matches.length > 0 ? (
        <p className="font-dcp-sans text-[15px] leading-6 text-white">
          <span className="font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-dcp-emerald-bright">Match found · </span>
          <span className="tabular-nums">{matches.length}</span> {matches.length === 1 ? 'part' : 'parts'} for {selectedModel.name}
          {' '}(<span className="tabular-nums">{inStock}</span> in stock).{' '}
          <Link href="#catalog" className="font-semibold text-dcp-emerald-bright underline-offset-2 hover:underline">
            See matches below
          </Link>
        </p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl font-dcp-sans text-[14px] leading-5 text-white/85">{CHECKER_EMPTY_STATE}</p>
          <Link
            href={href}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-md bg-dcp-emerald px-5 font-dcp-sans text-sm font-semibold text-white hover:bg-dcp-emerald-badge"
          >
            Request Overnight Part
          </Link>
        </div>
      )}
    </div>
  )
}

/** Band 2: dark blueprint band holding the existing Phone Model Compatibility Checker. */
export function DarkDiagnosticChecker({ products }: { products: ShopifyProductNode[] }) {
  return (
    <section id="checker" aria-labelledby="home-checker-title" className="dcp-blueprint scroll-mt-20 bg-dcp-navy px-4 py-12 sm:px-8 md:py-[72px]">
      <div className="relative mx-auto flex w-full max-w-[1040px] flex-col gap-6">
        <p className="inline-flex items-center gap-2 font-dcp-mono text-[11px] uppercase tracking-[0.08em] text-dcp-emerald-bright">
          <span aria-hidden="true" className="h-1.5 w-1.5 rotate-45 bg-dcp-emerald-bright" />
          Device compatibility
        </p>
        <h2 id="home-checker-title" className="font-dcp-sans text-[32px] font-semibold leading-10 text-white">
          {CHECKER_HEADING}
        </h2>

        <div className="dcp-checker-card relative flex flex-col gap-5 rounded-xl border border-dcp-emerald-bright/35 bg-dcp-navy-alt p-5 md:p-8">
          <CornerBracketFrame tone="dark" className="inset-2" />
          <DeviceCompatibilityChecker variant="dark" />

          <div className="border-l-2 border-dcp-emerald-bright bg-white/5 px-4 py-3" data-testid="checker-reassurance">
            <p className="text-[13.5px] leading-5 text-white/90">{CHECKER_REASSURANCE}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`sms:${BUSINESS_INFO.telephone}`} className={quickAction}>
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Send a Message
              </a>
              <a href={`mailto:${BUSINESS_INFO.email}`} className={quickAction}>
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email Us
              </a>
              <a href={BUSINESS_INFO.phoneHref} className={quickAction}>
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call <span className="font-dcp-mono tabular-nums">{BUSINESS_INFO.phoneDisplay}</span>
              </a>
            </div>
          </div>

          <CheckerResult products={products} />
        </div>
      </div>
    </section>
  )
}

export default DarkDiagnosticChecker
