import type { GetServerSideProps } from 'next'
import Head from 'next/head'
import Link from 'next/link'
import { DynamicSEO } from '@components/common/DynamicSEO'
import { isOnSiteServiceOffered } from '@lib/launch-schedule'

// On-site / mobile Spokane repair is not offered until Feb 1, 2027
// (America/Los_Angeles). Until then this route 404s so the on-site and
// OEM-grade claims are not public. The page returns automatically on
// the relaunch date via isOnSiteServiceOffered().
export const getServerSideProps: GetServerSideProps = async () => {
  if (!isOnSiteServiceOffered()) {
    return { notFound: true }
  }
  return { props: {} }
}

const localBusinessJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  name: 'Display & Cell Pros LLC',
  url: 'https://www.displaycellpros.com/mobile-repair-spokane',
  telephone: '+1-509-255-3852',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Spokane',
    addressRegion: 'WA',
    addressCountry: 'US',
  },
  areaServed: [
    'Spokane, WA',
    'Spokane Valley, WA',
    'Liberty Lake, WA',
    'Cheney, WA',
  ],
  priceRange: '$$',
}

export default function MobileRepairSpokanePage() {
  return (
    <>
      <DynamicSEO
        title="Mobile Phone & Screen Repair in Spokane, WA | DisplayCellPros"
        description="On-site and mail-in smartphone, tablet, and console repair in Spokane, WA. Transparent pricing, OEM-grade parts, and WA Right-to-Repair aligned service."
      />
      <Head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(localBusinessJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      </Head>
      <main className="min-h-screen bg-neutral-50/50 py-12">
        <section className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-tight text-neutral-900 sm:text-5xl">
            Mobile Phone &amp; Screen Repair in Spokane, WA
          </h1>
          <p className="mt-4 text-lg text-neutral-600">
            Display &amp; Cell Pros LLC provides transparent, technician-led
            device repair across Spokane, Spokane Valley, Liberty Lake, and
            Cheney.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <h2 className="text-xl font-semibold text-neutral-900">
                On-Site &amp; Mail-In Options
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Choose mobile on-site repair in the Spokane area or prepaid USPS
                Ground Advantage mail-in service (\$100 coverage).
              </p>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-6">
              <h2 className="text-xl font-semibold text-neutral-900">
                Need Help Now?
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Call or text{' '}
                <a
                  href="tel:+15092553852"
                  className="font-medium text-emerald-700 underline"
                >
                  (509) 255-3852
                </a>{' '}
                or{' '}
                <Link
                  href="/services"
                  className="font-medium text-emerald-700 underline"
                >
                  view our repair services
                </Link>
                .
              </p>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
