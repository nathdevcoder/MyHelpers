import { Formatter, compact, countdown, date, handleize, list, money, percent, percentOff, plural, relativeTime, shopifyMoney, stripHtml, titleCase, truncate } from '../src/formatter/Formatter'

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

describe('shopifyMoney input', () => {
  it('reads a number as cents and a dotted string as an amount', () => {
    expect(shopifyMoney('19.9')).toBe('$19.90')
    expect(shopifyMoney('19.99')).toBe('$19.99')
    expect(shopifyMoney('1999')).toBe('$19.99')
    expect(shopifyMoney(1999)).toBe('$19.99')
    expect(shopifyMoney(1799.1)).toBe('$17.99')
    expect(shopifyMoney('0.1')).toBe('$0.10')
  })
})

describe('plural', () => {
  it('groups digits for the locale', () => {
    expect(plural(1200, 'item', undefined, 'en-US')).toBe('1,200 items')
    expect(plural(1200, 'Artikel', 'Artikel', 'de-DE')).toBe('1.200 Artikel')
  })
})

describe('percentOff', () => {
  it('rounds down, and is empty without a discount', () => {
    expect(percentOff(2999, 1999, 'en-US')).toBe('33%')
    expect(percentOff(100, 71, 'en-US')).toBe('29%')
    expect(percentOff('19.99', '9.99', 'en-US')).toBe('50%')
    expect(percentOff(1999, 1999)).toBe('')
    expect(percentOff(1000, 1200)).toBe('')
    expect(percentOff(null, 1999)).toBe('')
    expect(percentOff(10000, 9999)).toBe('')
  })
})

describe('countdown', () => {
  const now = new Date(2026, 11, 8, 12).getTime()
  const later = (d: number, h: number, m: number, s: number) => now + ((d * 24 + h) * 60 + m) * 60_000 + s * 1000

  it('gives the parts and up to three units of text', () => {
    expect(countdown(later(2, 4, 13, 5), now)).toEqual({ days: 2, hours: 4, minutes: 13, seconds: 5, total: later(2, 4, 13, 5) - now, done: false, text: '2d 4h 13m' })
    expect(countdown(later(0, 4, 0, 5), now).text).toBe('4h 0m 5s')
    expect(countdown(later(0, 0, 0, 5), now).text).toBe('5s')
  })

  it('stops at zero once the end has passed', () => {
    expect(countdown(now - 1000, now)).toMatchObject({ total: 0, done: true, text: '0s', days: 0 })
    expect(countdown('2026-12-09', now).text).toBe('12h 0m 0s')
  })
})

describe('list', () => {
  it('joins words for the locale', () => {
    expect(list(['Red', 'Blue', 'Green'], { locale: 'en-US' })).toBe('Red, Blue, and Green')
    expect(list(['S', 'M'], { type: 'disjunction', locale: 'en-US' })).toBe('S or M')
    expect(list(['Rot', 'Blau'], { locale: 'de-DE' })).toBe('Rot und Blau')
  })
})

describe('stripHtml', () => {
  it('keeps only the text, on one line, with blocks spaced apart', () => {
    const html = '<p>Heavy&nbsp;duty <strong>steel</strong>.</p><ul><li>2&quot; ball</li><li>Rust &amp; rain proof</li></ul><script>alert(1)</script><style>p{}</style>Fits most<br>trucks'
    expect(stripHtml(html)).toBe('Heavy duty steel. 2" ball Rust & rain proof Fits most trucks')
  })

  it('never runs anything in the HTML', () => {
    const onerror = vi.fn()
    ;(globalThis as Record<string, unknown>).__ran = onerror
    stripHtml('<img src=x onerror="__ran()">Text')
    expect(onerror).not.toHaveBeenCalled()
  })

  it('works without a DOM too', () => {
    vi.stubGlobal('DOMParser', undefined)
    expect(stripHtml('<p>A &amp; B</p><script>x()</script><div>C &lt;3</div>')).toBe('A & B C <3')
    vi.unstubAllGlobals()
  })
})

describe('Formatter.with', () => {
  /** Intl puts a no-break space before € and %. */
  const spaced = (text: string) => text.replace(/\s/g, ' ')

  it('fills defaults where a call leaves them out', () => {
    const f = Formatter.with({ currency: 'EUR', locale: 'de-DE', cents: true })
    expect(spaced(f.money(123450))).toBe('1.234,50 €')
    expect(f.money(5, { cents: false, currency: 'USD', locale: 'en-US' })).toBe('$5.00')
    expect(f.plural(1200, 'Artikel', 'Artikel')).toBe('1.200 Artikel')
    expect(f.date('2026-12-08', 'long')).toBe('8. Dezember 2026')
    expect(f.list(['Rot', 'Blau'])).toBe('Rot und Blau')
    expect(spaced(f.percentOff(2999, 1999))).toBe('33 %')
  })

  it('formats money like the shop with moneyFormat, and layers more defaults', () => {
    const f = Formatter.with({ moneyFormat: '{{amount_with_comma_separator}} €' })
    expect(f.money(123456)).toBe('1.234,56 €')
    expect(f.money('19.9')).toBe('19,90 €')
    expect(f.shopifyMoney(100)).toBe('1,00 €')
    expect(f.money(19.99, { currency: 'USD', locale: 'en-US' })).toBe('$19.99')
    expect(f.with({ locale: 'en-US' }).compact(1250)).toBe('1.3K')
    expect(Formatter.money(19.99, { locale: 'en-US' })).toBe('$19.99')
  })
})
