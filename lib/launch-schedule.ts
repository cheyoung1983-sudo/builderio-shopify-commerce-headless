/**
 * Pre-relaunch schedule for Display & Cell Pros.
 *
 * Until February 1, 2027 (America/Los_Angeles):
 *  - Support hours are Wednesday–Saturday, 10:00 AM – 8:00 PM PT.
 *  - Device repair is mail-in only; on-site / mobile / trip-fee service is not offered.
 *  - The storefront "Tribal 20%" promo link is hidden.
 *
 * On and after that date, on-site copy and the tribal promo link may show again.
 * Dates are compared as calendar days in America/Los_Angeles, not the server's zone.
 */

export const BUSINESS_TIME_ZONE = 'America/Los_Angeles'

/** First calendar day the relaunch (on-site service and tribal promo link) is active. */
export const RELAUNCH_DATE = '2027-02-01'

export const SUPPORT_HOURS = {
  daysLabel: 'Wednesday–Saturday',
  daysLabelSpaced: 'Wednesday – Saturday',
  timeLabel: '10:00 AM – 8:00 PM PT',
  timeLabelShort: '10 AM – 8 PM PT',
  footerLine: 'Hours: Wednesday – Saturday, 10:00 AM – 8:00 PM PT',
  spoken: 'Wednesday through Saturday, 10:00 AM to 8:00 PM Pacific',
  compact: 'Wed–Sat 10:00 AM – 8:00 PM PT',
  compactHyphen: 'Wed-Sat 10am - 8pm PT',
  availabilityLine: 'Our certified technicians are available Wednesday–Saturday.',
  openingHours: ['We 10:00-20:00', 'Th 10:00-20:00', 'Fr 10:00-20:00', 'Sa 10:00-20:00'],
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification' as const,
      dayOfWeek: ['Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '10:00',
      closes: '20:00',
    },
  ],
} as const

/**
 * Returns the calendar date (YYYY-MM-DD) of `date` in the given IANA time zone.
 */
export function calendarDateInTimeZone(
  date: Date = new Date(),
  timeZone: string = BUSINESS_TIME_ZONE
): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** True on or after February 1, 2027 in America/Los_Angeles. */
export function isOnOrAfterRelaunchDate(now: Date = new Date()): boolean {
  return calendarDateInTimeZone(now) >= RELAUNCH_DATE
}

/** On-site / mobile / trip-fee service is offered only on or after the relaunch date. */
export function isOnSiteServiceOffered(now: Date = new Date()): boolean {
  return isOnOrAfterRelaunchDate(now)
}

/** Storefront "Tribal 20%" promo links are shown only on or after the relaunch date. */
export function isTribalDiscountLinkVisible(now: Date = new Date()): boolean {
  return isOnOrAfterRelaunchDate(now)
}
