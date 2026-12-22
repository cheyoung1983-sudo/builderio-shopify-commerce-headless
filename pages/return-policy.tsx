import React from 'react'
import Link from 'next/link'
import type { GetStaticProps } from 'next'
import { DynamicSEO } from '@components/common/DynamicSEO'
import { Breadcrumbs } from '@components/common/Breadcrumbs'
import { getLayoutProps } from '@lib/get-layout-props'
import { getBaseUrl } from '@lib/seo'
import { BUSINESS_INFO } from '@lib/business-info'

/**
 * Return & Refund Policy for Google Merchant Center verification.
 *
 * Static page (not pulled from Shopify), so the wording stays exactly as
 * approved for Merchant Center. The Shopify-managed /policies/refund-policy
 * page (mail-in diagnostic fee) is separate and left unchanged.
 *
 * Support email comes from BUSINESS_INFO.email; return address confirmed by
 * Ryan on Dec 22, 2026.
 */
export const RETURN_POLICY_SECTIONS = [
  { id: 'return-window-eligibility', title: 'Return Window & Eligibility' },
  { id: 'exchanges', title: 'Exchanges' },
  { id: 'return-shipping-fees', title: 'Return Shipping & Fees' },
  { id: 'how-to-start-a-return', title: 'How to Start a Return' },
  { id: 'refunds-processing-time', title: 'Refunds & Processing Time' },
  { id: 'damaged-or-defective-items', title: 'Damaged or Defective Items' },
] as const

export const getStaticProps: GetStaticProps = async () => ({
  props: { ...(await getLayoutProps()) },
  revalidate: 3600,
})

const sectionHeading = 'text-xl sm:text-2xl font-semibold text-neutral-900 mb-3 scroll-mt-24'
const bodyText = 'text-sm sm:text-base leading-relaxed text-neutral-700'
const listClass = `${bodyText} list-disc pl-6 space-y-2`

export default function ReturnPolicyPage() {
  const title = 'Return & Refund Policy'
  const breadcrumbItems = [
    { label: 'Home', href: '/' },
    { label: title, isCurrent: true },
  ]

  return (
    <>
      <DynamicSEO
        title={`${title} | DisplayCellPros`}
        description={`Return, exchange, and refund policy for ${BUSINESS_INFO.name}. 30-day returns from the delivery date, exchanges accepted, and no restocking fee.`}
        canonical={`${getBaseUrl()}/return-policy`}
        breadcrumbs={breadcrumbItems}
      />
      <div className="min-h-screen bg-canvas py-4 sm:py-6">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <Breadcrumbs id="return-policy-breadcrumbs" items={breadcrumbItems} />

          <article id="return-policy" className="mt-6 mb-16">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 mb-4">{title}</h1>
            <p className={`${bodyText} mb-8`}>
              At {BUSINESS_INFO.name}, we want you to be happy with your purchase. If something isn&apos;t right, you
              can return or exchange eligible items within 30 days of delivery. Here is how it works.
            </p>

            {/* At-a-glance summary */}
            <dl
              id="return-policy-summary"
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-border-subtle bg-white p-6 mb-10"
            >
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Store</dt>
                <dd className="text-sm sm:text-base text-neutral-900">Display &amp; Cell Pros</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Country covered</dt>
                <dd className="text-sm sm:text-base text-neutral-900">United States</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Return window</dt>
                <dd className="text-sm sm:text-base text-neutral-900">30 days from the delivery date</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Exchanges</dt>
                <dd className="text-sm sm:text-base text-neutral-900">Accepted within the 30-day window</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Restocking fee</dt>
                <dd className="text-sm sm:text-base font-semibold text-neutral-900">$0 (no restocking fee)</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Refund timeline</dt>
                <dd className="text-sm sm:text-base text-neutral-900">
                  5–7 business days after we receive and inspect your return
                </dd>
              </div>
            </dl>

            {/* On this page */}
            <nav aria-label="On this page" className="mb-12">
              <p className="text-sm font-semibold text-neutral-900 mb-2">On this page</p>
              <ol className="list-decimal pl-6 space-y-1 text-sm sm:text-base text-neutral-700">
                {RETURN_POLICY_SECTIONS.map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className="underline hover:text-neutral-900">
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="space-y-12">
              <section aria-labelledby="return-window-eligibility">
                <h2 id="return-window-eligibility" className={sectionHeading}>
                  1. Return Window &amp; Eligibility
                </h2>
                <ul className={listClass}>
                  <li>
                    <strong className="text-neutral-900">Return window:</strong> You have 30 days from the delivery
                    date to request a return.
                  </li>
                  <li>
                    <strong className="text-neutral-900">Accepted returns:</strong> We accept returns of both
                    defective and non-defective products.
                  </li>
                  <li>
                    <strong className="text-neutral-900">Condition:</strong> Items must be unused, in their original
                    packaging, and in the same condition you received them, with proof of purchase.
                  </li>
                  <li>Items that arrived defective or damaged are exempt from the unused requirement.</li>
                  <li>
                    <strong className="text-neutral-900">Country covered:</strong> United States.
                  </li>
                </ul>
              </section>

              <section aria-labelledby="exchanges">
                <h2 id="exchanges" className={sectionHeading}>
                  2. Exchanges
                </h2>
                <p className={bodyText}>
                  Exchanges are accepted within the 30-day window. The same condition requirements apply: the item
                  must be unused, in its original packaging, and in the same condition you received it, with proof of
                  purchase. Items that arrived defective or damaged are exempt from the unused requirement.
                </p>
              </section>

              <section aria-labelledby="return-shipping-fees">
                <h2 id="return-shipping-fees" className={sectionHeading}>
                  3. Return Shipping &amp; Fees
                </h2>
                <div
                  id="return-policy-no-restocking-fee"
                  className="rounded-xl border border-border-subtle bg-white px-5 py-4 mb-5"
                >
                  <p className="text-base sm:text-lg font-semibold text-neutral-900">
                    $0 restocking fee. We never charge a restocking fee on returns.
                  </p>
                </div>
                <p className={`${bodyText} mb-3`}>Return shipping costs depend on why you are returning the item:</p>
                <ul className={listClass}>
                  <li>
                    <strong className="text-neutral-900">Non-defective returns or change of mind:</strong> The
                    customer is responsible for return shipping costs.
                  </li>
                  <li>
                    <strong className="text-neutral-900">Defective, damaged, or wrong items sent:</strong>{' '}
                    {BUSINESS_INFO.name} covers return shipping.
                  </li>
                </ul>
              </section>

              <section aria-labelledby="how-to-start-a-return">
                <h2 id="how-to-start-a-return" className={sectionHeading}>
                  4. How to Start a Return
                </h2>
                <ol className={`${bodyText} list-decimal pl-6 space-y-2`}>
                  <li>
                    Email us at <a className="font-semibold text-neutral-900 underline" href={`mailto:${BUSINESS_INFO.email}`}>
                      {BUSINESS_INFO.email}
                    </a> within 30 days of the
                    delivery date. Include your order number and whether you want a refund or an exchange.
                  </li>
                  <li>We will reply with return instructions and confirm who covers return shipping.</li>
                  <li>
                    Pack the item securely in its original packaging with your proof of purchase, and ship it to:{' '}
                    <strong className="text-neutral-900">6325 N Monroe #18308, Spokane, WA 99208</strong>
                  </li>
                </ol>
                <p className={`${bodyText} mt-4`}>
                  You can also call us at{' '}
                  <a className="font-semibold text-neutral-900 underline" href={BUSINESS_INFO.phoneHref}>
                    {BUSINESS_INFO.phoneDisplay}
                  </a>{' '}
                  if you have questions about a return.
                </p>
              </section>

              <section aria-labelledby="refunds-processing-time">
                <h2 id="refunds-processing-time" className={sectionHeading}>
                  5. Refunds &amp; Processing Time
                </h2>
                <p className={bodyText}>
                  Refunds are issued to your original payment method within 5–7 business days after we receive and
                  inspect the returned item. Your bank or card issuer may take a little longer to post the refund to
                  your account.
                </p>
              </section>

              <section aria-labelledby="damaged-or-defective-items">
                <h2 id="damaged-or-defective-items" className={sectionHeading}>
                  6. Damaged or Defective Items
                </h2>
                <ul className={listClass}>
                  <li>We accept returns of defective products within 30 days from the delivery date.</li>
                  <li>Items that arrived defective or damaged are exempt from the unused requirement.</li>
                  <li>
                    If your item is defective, damaged, or we sent the wrong item, {BUSINESS_INFO.name} covers return
                    shipping.
                  </li>
                  <li>
                    Please contact us at <a className="font-semibold text-neutral-900 underline" href={`mailto:${BUSINESS_INFO.email}`}>
                      {BUSINESS_INFO.email}
                    </a> with your order
                    number and a short description of the problem, and include photos if you can.
                  </li>
                </ul>
              </section>
            </div>

            <p className={`${bodyText} mt-12 pt-6 border-t border-border-subtle`}>
              Questions about a mail-in repair or the $40 mail-in diagnostic fee? See our{' '}
              <Link href="/policies/refund-policy" className="font-semibold text-neutral-900 underline">
                Mail-In Diagnostic Fee Policy
              </Link>
              .
            </p>
          </article>
        </div>
      </div>
    </>
  )
}
