const {
  RELAUNCH_DATE,
  BUSINESS_TIME_ZONE,
  SUPPORT_HOURS,
  calendarDateInTimeZone,
  isOnOrAfterRelaunchDate,
  isOnSiteServiceOffered,
  isTribalDiscountLinkVisible,
} = require('../lib/launch-schedule')

describe('launch schedule', () => {
  test('relaunch date and hours constants are the approved values', () => {
    expect(RELAUNCH_DATE).toBe('2027-02-01')
    expect(BUSINESS_TIME_ZONE).toBe('America/Los_Angeles')
    expect(SUPPORT_HOURS.footerLine).toBe('Hours: Wednesday – Saturday, 10:00 AM – 8:00 PM PT')
    expect(SUPPORT_HOURS.compact).toBe('Wed–Sat 10:00 AM – 8:00 PM PT')
    expect(SUPPORT_HOURS.spoken).toMatch(/Wednesday through Saturday/)
    expect(SUPPORT_HOURS.openingHours).toEqual([
      'We 10:00-20:00',
      'Th 10:00-20:00',
      'Fr 10:00-20:00',
      'Sa 10:00-20:00',
    ])
  })

  test('calendarDateInTimeZone returns YYYY-MM-DD in America/Los_Angeles', () => {
    // 2027-02-01 00:00 PT is 2027-02-01T08:00:00.000Z
    expect(calendarDateInTimeZone(new Date('2027-02-01T08:00:00.000Z'))).toBe('2027-02-01')
    // 2027-01-31 23:59:59 PT is 2027-02-01T07:59:59.000Z
    expect(calendarDateInTimeZone(new Date('2027-02-01T07:59:59.000Z'))).toBe('2027-01-31')
  })

  test('on-site service and tribal promo links stay off until Feb 1, 2027 PT', () => {
    const before = new Date('2027-02-01T07:59:59.000Z')
    expect(isOnOrAfterRelaunchDate(before)).toBe(false)
    expect(isOnSiteServiceOffered(before)).toBe(false)
    expect(isTribalDiscountLinkVisible(before)).toBe(false)
  })

  test('on-site service and tribal promo links turn on at Feb 1, 2027 00:00 PT', () => {
    const start = new Date('2027-02-01T08:00:00.000Z')
    expect(isOnOrAfterRelaunchDate(start)).toBe(true)
    expect(isOnSiteServiceOffered(start)).toBe(true)
    expect(isTribalDiscountLinkVisible(start)).toBe(true)
  })
})
