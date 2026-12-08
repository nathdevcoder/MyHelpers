import { Formatter, compact, date, handleize, money, percent, plural, relativeTime, shopifyMoney, titleCase, truncate } from '../src/formatter/Formatter'

describe('money', () => {
  it('formats amounts and cents', () => {
    expect(money(19.99, { locale: 'en-US' })).toBe('$19.99')
    expect(money(1999, { cents: true, locale: 'en-US' })).toBe('$19.99')
    expect(money('1234.5', { currency: 'EUR', locale: 'de-DE' })).toBe('1.234,50 €')
    expect(() => money('abc')).toThrow(TypeError)
  })

  it('follows Shopify money_format placeholders', () => {
    expect(shopifyMoney(123456)).toBe('$1,234.56')
    expect(shopifyMoney(123456, '{{ amount_no_decimals }} USD')).toBe('1,235 USD')
    expect(shopifyMoney(123456, '{{amount_with_comma_separator}} €')).toBe('1.234,56 €')
    expect(shopifyMoney(123456, "CHF {{amount_with_apostrophe_separator}}")).toBe("CHF 1'234.56")
    expect(shopifyMoney(-5000)).toBe('$-50.00')
    expect(shopifyMoney(100, '{{unknown}}')).toBe('{{unknown}}')
  })
})

describe('numbers and dates', () => {
  it('formats percentages and compact numbers', () => {
    expect(percent(0.256, { locale: 'en-US' })).toBe('26%')
    expect(percent(0.256, { decimals: 1, locale: 'en-US' })).toBe('25.6%')
    expect(compact(1250, 'en-US')).toBe('1.3K')
  })

  it('reads a date-only string as a calendar date', () => {
    expect(date('2026-12-08', 'long', 'en-US')).toBe('December 8, 2026')
    expect(date(new Date(2026, 0, 2), { month: 'short', day: 'numeric' }, 'en-US')).toBe('Jan 2')
    expect(() => date('nope')).toThrow(TypeError)
  })

  it('says how long ago or how far ahead', () => {
    const now = new Date(2026, 11, 8, 12).getTime()
    expect(relativeTime(now - 24 * 3600 * 1000, now, 'en-US')).toBe('yesterday')
    expect(relativeTime(now + 3 * 3600 * 1000, now, 'en-US')).toBe('in 3 hours')
    expect(relativeTime(now - 20 * 1000, now, 'en-US')).toBe('20 seconds ago')
    expect(relativeTime(now, now, 'en-US')).toBe('now')
  })
})

describe('text', () => {
  it('pluralizes', () => {
    expect(plural(1, 'item')).toBe('1 item')
    expect(plural(0, 'item')).toBe('0 items')
    expect(plural(3, 'box', 'boxes')).toBe('3 boxes')
  })

  it('truncates at a word boundary when close', () => {
    expect(truncate('Heavy duty ball mount', 50)).toBe('Heavy duty ball mount')
    expect(truncate('Heavy duty ball mount', 16)).toBe('Heavy duty ball…')
    expect(truncate('Supercalifragilistic', 8)).toBe('Superca…')
  })

  it('makes Shopify handles and title case', () => {
    expect(handleize(`Men's 2" Ball Mount!`)).toBe('mens-2-ball-mount')
    expect(handleize('  Crème Brûlée  ')).toBe('creme-brulee')
    expect(titleCase('heavy-duty hitch pin')).toBe('Heavy-Duty Hitch Pin')
  })

  it('groups everything on Formatter', () => {
    expect(Formatter.handleize('A B')).toBe('a-b')
  })
})
