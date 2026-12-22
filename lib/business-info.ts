import { SUPPORT_HOURS, RELAUNCH_DATE } from './launch-schedule'

/**
 * Verified public business details for Display & Cell Pros.
 *
 * Only add a field here once it has been confirmed. Every value below is
 * published as structured data (LocalBusiness JSON-LD) and shown to
 * customers, so a guessed phone number, address or set of hours is worse
 * than leaving it out. Hours below are the verified support hours.
 *
 * Sources (checked Oct 2026):
 * - legalName / city / state: WA business license for "Display & Cell Pros
 *   LLC", Spokane, WA (Spokane Journal of Business license listing, July 2026).
 * - email: the support address already published in the site footer.
 * - telephone: provided by Ryan (owner) as the public business line, Oct 2026.
 * - Mobile, service-area business with no public storefront, so no street
 *   address is published.
 *
 * Opening hours confirmed Nov 2026 (valid at least until the Feb 1, 2027 relaunch):
 * Wednesday–Saturday, 10:00 AM – 8:00 PM PT. Street address is still omitted
 * (mobile / service-area business with no public storefront).
 */
export const BUSINESS_INFO = {
  name: 'Display & Cell Pros',
  legalName: 'Display & Cell Pros LLC',
  url: 'https://www.displaycellpros.com',
  logo: 'https://www.displaycellpros.com/assets/logo-new.png',
  email: 'support@displaycellpros.com',
  /** E.164 form, used for schema.org and tel: links. */
  telephone: '+15092553852',
  /** Human-readable form shown on the site and spoken by the voice agent. */
  phoneDisplay: '(509) 255-3852',
  phoneHref: 'tel:+15092553852',
  addressLocality: 'Spokane',
  addressRegion: 'WA',
  addressCountry: 'US',
  areaServed: 'Spokane, WA',
} as const

export function buildLocalBusinessJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'ElectronicsRepairShop',
    '@id': `${BUSINESS_INFO.url}/#business`,
    name: BUSINESS_INFO.name,
    legalName: BUSINESS_INFO.legalName,
    url: BUSINESS_INFO.url,
    logo: BUSINESS_INFO.logo,
    image: BUSINESS_INFO.logo,
    email: BUSINESS_INFO.email,
    telephone: '+1-509-255-3852',
    address: {
      '@type': 'PostalAddress',
      addressLocality: BUSINESS_INFO.addressLocality,
      addressRegion: BUSINESS_INFO.addressRegion,
      addressCountry: BUSINESS_INFO.addressCountry,
    },
    areaServed: {
      '@type': 'City',
      name: BUSINESS_INFO.areaServed,
    },
    // Walk-in / storefront hours start on the Feb 1, 2027 relaunch. Until then
    // device repair is mail-in only, so the hours carry validFrom and the
    // unqualified openingHours string list (which would claim these hours now)
    // is intentionally omitted.
    openingHoursSpecification: SUPPORT_HOURS.openingHoursSpecification.map((spec) => ({
      ...spec,
      validFrom: RELAUNCH_DATE,
    })),
  }
}
