/**
 * Locked copy for the homepage redesign (spec: 2026-12-21 homepage hero spec, approved enhancements #1-#9).
 * Policy numbers are deliberately NOT here: warranty / return terms are only ever shown when
 * WARRANTY_RETURNS_TERM is set to wording Ryan has verified.
 */
import { BUSINESS_INFO } from './business-info'

export const HOME_HEADLINE = 'Mail-In Screen & Device Repair, Built to Spec'
export const HOME_SUBTITLE =
  'Veteran-Owned Electronics Repair Specialist. Precision screen and battery replacement, plus mail-in repair, from Spokane.'

/** Required wording on every overnight same-arrival reassurance line (enhancement #2). */
export const OVERNIGHT_QUALIFIER = 'ordered overnight on business days'

export const HERO_PROOF = {
  veteran: { label: 'VETERAN-OWNED', value: 'Spokane, WA' },
  fitment: { label: 'FITMENT', value: 'Guaranteed Fit' },
  sourcing: { label: 'PARTS SOURCING', value: 'Overnight OEM-grade parts sourcing' },
} as const

export const CHECKER_HEADING = 'Find your exact replacement display'
export const CHECKER_REASSURANCE = `Don't see your model in the menu? Don't be discouraged — message, email, or call ${BUSINESS_INFO.phoneDisplay}, however you prefer to reach out, and your parts are ${OVERNIGHT_QUALIFIER} from Wholesale Gadget Parts.`
export const CHECKER_EMPTY_STATE = `We run on an ultra-lean model — not in stock today? We order direct from Wholesale Gadget Parts. Parts are ${OVERNIGHT_QUALIFIER}.`

export const TRUST_STRIP_COPY = `We run on an ultra-lean model to keep costs honest — if we don't have your part in stock, it's ${OVERNIGHT_QUALIFIER} from Wholesale Gadget Parts so your replacement part and your phone arrive at the shop at the same time.`

export const RESOURCEFUL_COPY = `Don't see your model or part on the grid? Don't worry — we're resourceful. Message us, email us, or call ${BUSINESS_INFO.phoneDisplay}. Your screen or part is ${OVERNIGHT_QUALIFIER} from Wholesale Gadget Parts, so it's waiting right here when your phone arrives.`

export const SAMSUNG_TAB_LABEL = 'Samsung · Overnight Order'
export const SAMSUNG_BANNER_HEADLINE = 'Samsung screens & batteries are ordered overnight to arrive with your phone.'
export const SAMSUNG_BANNER_BODY = `Pick your Galaxy and the screen or battery is ${OVERNIGHT_QUALIFIER} from Wholesale Gadget Parts, so it's waiting at our Spokane shop when your phone arrives.`

export const CATALOG_EYEBROW = 'SCREENS & BATTERIES'
export const CATALOG_HEADING = 'Screens & batteries, fitted right.'

/**
 * Returns & warranty wording for the product-card badge, confirmed by Ryan (Dec 22, 2026).
 * Sources: site footer "30-Day Hassle-Free Returns"; homepage FAQ warranty tiers (1-year screen and
 * battery, 6-month component, 90-day micro-solder), hence "up to" 1 year.
 * Full badge: RETURNS & WARRANTY COVERED · 30-DAY RETURNS · UP TO 1-YEAR WARRANTY
 */
export const WARRANTY_RETURNS_TERM: string | null = '30-DAY RETURNS · UP TO 1-YEAR WARRANTY'
export const WARRANTY_BADGE_PREFIX = 'RETURNS & WARRANTY COVERED'
export const WARRANTY_BADGE_FALLBACK = 'SEE TERMS'
/** On-page Repair Warranties & Timelines FAQ (FAQAccordion id on the homepage). */
export const WARRANTY_FAQ_HREF = '/#homepage-faq'

/** Screens-only wording is required by tests/tribal-screens-only-copy.test.js. Never say "parts" or "all repairs". */
export const TRIBAL_DISCOUNT_LINE = '20% Tribal Member Discount on screen repairs, applied automatically at checkout'
export const TRIBAL_DISCOUNT_PRELAUNCH_LINE = '20% Tribal Member Discount on screen repairs, planned for our February 1, 2027 relaunch'
