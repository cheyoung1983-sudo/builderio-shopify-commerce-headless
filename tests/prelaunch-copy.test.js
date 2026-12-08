const fs = require('node:fs')
const path = require('node:path')
const { SUPPORT_HOURS, isOnSiteServiceOffered } = require('../lib/launch-schedule')

const repoRoot = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

describe('prelaunch hours, mail-in-only, and tribal promo copy', () => {
  test('footer uses canonical hours and date-gates the Tribal 20% link', () => {
    const src = read('components/common/Footer.tsx')
    expect(src).toContain('SUPPORT_HOURS.footerLine')
    expect(src).not.toMatch(/Mon – Fri, 8:00 AM – 6:00 PM PT/)
    expect(src).toContain('isTribalDiscountLinkVisible()')
    expect(src).toContain('20% Tribal Discount')
  })

  test('navbar hides Tribal 20% pills until the relaunch date', () => {
    const src = read('components/common/Navbar.tsx')
    expect(src).toContain('isTribalDiscountLinkVisible')
    expect(src).toContain('showTribalDiscountLink &&')
    expect(src).toContain('Tribal 20%')
    expect(src).toContain("showTribalDiscountLink ? 'Services, 20% Tribal & FAQ' : 'Services & FAQ'")
  })

  test('maintenance page shows new hours and does not offer mobile service now', () => {
    const html = read('content/maintenance-homepage.html')
    expect(html).toContain('Wednesday – Saturday, 10:00 AM – 8:00 PM PT')
    expect(html).toContain('Wednesday through Saturday, 10 AM to 8 PM PT')
    expect(html).not.toMatch(/Wednesday – Friday, 10:00 AM – 6:00 PM/)
    expect(html).not.toMatch(/mobile service is available/)
    expect(html).not.toContain('Do you come to me?')
    expect(html).toContain('Mail-in device repair is available now')
    expect(html).toContain('A 20% tribal member discount is planned for our February 1, 2027 relaunch')
  })

  test('LocalBusiness JSON-LD publishes walk-in hours only from the relaunch date', () => {
    const src = read('lib/business-info.ts')
    // Mail-in only until Feb 1, 2027: hours are in openingHoursSpecification
    // with validFrom = RELAUNCH_DATE, and the unqualified openingHours list is gone.
    expect(src).toContain('openingHoursSpecification: SUPPORT_HOURS.openingHoursSpecification.map')
    expect(src).toContain('validFrom: RELAUNCH_DATE')
    expect(src).not.toContain('openingHours: [...SUPPORT_HOURS.openingHours]')
  })

  test('How Your Repair Works only renders the on-site track when it is offered', () => {
    const src = read('components/services/HowYourRepairWorks.tsx')
    expect(src).toContain('isOnSiteServiceOffered')
    expect(src).toContain("TRACKS.filter((track) => track.id === 'mail-in')")
    expect(src).toContain("title: 'We come to you'")
  })

  test('diagnosis trip-fee line is date-gated and mail-in remains the live path', () => {
    const src = read('pages/diagnosis.tsx')
    expect(src).toContain('isOnSiteServiceOffered()')
    expect(src).toContain('$25')
  })

  test('homepage and product surfaces no longer advertise live on-site service in default copy', () => {
    const index = read('pages/index.tsx')
    const catchAll = read('pages/[...path].tsx')
    const products = read('pages/products.tsx')
    expect(index).toContain('Mail-In Screen & Device Repair in Spokane')
    expect(index).not.toContain('Fast On-Site Screen')
    expect(catchAll).toContain('Mail-In Screen & Device Repair in Spokane')
    expect(products).toContain('mail-in diagnostic services')
    expect(products).not.toContain('on-site diagnostic services')
  })

  test('product labor badges and catalog pill are date-gated', () => {
    expect(read('components/products/ProductCard.tsx')).toContain('isOnSiteServiceOffered() &&')
    expect(read('components/products/QuickViewDrawer.tsx')).toContain('isOnSiteServiceOffered() &&')
    expect(read('components/products/ProductGrid.tsx')).toContain("isOnSiteServiceOffered() ? 'Spokane On-Site Services & Parts'")
    expect(read('components/products/ProductDetail.tsx')).toContain('!isOnSiteServiceOffered()')
  })

  test('FAQ hides on-site items and on-site JSON-LD before relaunch', () => {
    const src = read('components/common/FAQAccordion.tsx')
    expect(src).toContain("availability: 'onsite'")
    expect(src).toContain("availability: 'prelaunch'")
    expect(src).toContain('visibleItems.map((item)')
    expect(isOnSiteServiceOffered()).toBe(false)
  })

  test('order tracking and voice defaults use the new hours or mail-in copy', () => {
    expect(read('components/orders/OrderTracking.tsx')).toContain('SUPPORT_HOURS.compact')
    expect(read('lib/elevenlabs-variables.ts')).toContain('SUPPORT_HOURS.spoken')
    expect(read('components/voice/FloatingVoiceAgentWrapper.tsx')).toContain("isOnSiteServiceOffered() ? 'Spokane On-Site' : 'Mail-In Repair'")
  })


  test('mobile-repair-spokane returns notFound until on-site service is offered', () => {
    const src = read('pages/mobile-repair-spokane.tsx')
    expect(src).toContain('isOnSiteServiceOffered')
    expect(src).toContain('notFound: true')
  })

  test('canonical hours constant matches the approved schedule', () => {
    expect(SUPPORT_HOURS.footerLine).toBe('Hours: Wednesday – Saturday, 10:00 AM – 8:00 PM PT')
  })
})
