export interface MoneyOptions extends Omit<Intl.NumberFormatOptions, 'style' | 'currency'> {
  /** ISO currency code. Default `'USD'`. */
  currency?: string
  locale?: string | string[]
  /** The amount is in cents (how Shopify stores prices). Default `false`. */
  cents?: boolean
}

/**
 * Formats a price with `Intl.NumberFormat`.
 *
 * @example money(1999, { cents: true }) // "$19.99"
 */
export function money(amount: number | string, { currency = 'USD', locale, cents = false, ...rest }: MoneyOptions = {}): string {
  const value = toNumber(amount) / (cents ? 100 : 1)
  return new Intl.NumberFormat(locale, { style: 'currency', currency, ...rest }).format(value)
}

/**
 * Formats a price with a Shopify `money_format` string such as `"${{amount}}"` or `"{{amount_with_comma_separator}} €"`,
 * like `Shopify.formatMoney` in themes. A number is cents (`1999`, as in `/products/x.js`); a string with a dot is
 * an amount (`"19.90"`, as in `/products.json`).
 */
export function shopifyMoney(cents: number | string, format = '${{amount}}'): string {
  const value = toCents(cents)
  return format.replace(/\{\{\s*(\w+)\s*\}\}/, (placeholder, name: string) => {
    switch (name) {
      case 'amount':
        return groupDigits(value, 2, ',', '.')
      case 'amount_no_decimals':
        return groupDigits(value, 0, ',', '.')
      case 'amount_with_comma_separator':
        return groupDigits(value, 2, '.', ',')
      case 'amount_no_decimals_with_comma_separator':
        return groupDigits(value, 0, '.', ',')
      case 'amount_with_apostrophe_separator':
        return groupDigits(value, 2, "'", '.')
      case 'amount_no_decimals_with_space_separator':
        return groupDigits(value, 0, ' ', '.')
      case 'amount_with_space_separator':
        return groupDigits(value, 2, ' ', ',')
      case 'amount_with_period_and_space_separator':
        return groupDigits(value, 2, ' ', '.')
      default:
        return placeholder
    }
  })
}

function groupDigits(cents: number, decimals: number, thousands: string, decimal: string): string {
  const fixed = (cents / 100).toFixed(decimals)
  const [whole = '0', fraction] = fixed.split('.')
  const sign = whole.startsWith('-') ? '-' : ''
  const grouped = whole.replace('-', '').replace(/\B(?=(\d{3})+(?!\d))/g, thousands)
  return sign + grouped + (fraction ? decimal + fraction : '')
}

export function number(value: number | string, options: Intl.NumberFormatOptions & { locale?: string | string[] } = {}): string {
  const { locale, ...rest } = options
  return new Intl.NumberFormat(locale, rest).format(toNumber(value))
}

/** `percent(0.256)` → `"26%"`. */
export function percent(ratio: number, { decimals = 0, locale }: { decimals?: number; locale?: string | string[] } = {}): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(ratio)
}

/** `compact(1250)` → `"1.3K"`. */
export function compact(value: number, locale?: string | string[]): string {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export type DateStyle = 'short' | 'medium' | 'long' | 'full'

/** `date('2026-12-08', 'long')` → `"December 8, 2026"`. A date-only string is read as a calendar date, not UTC midnight. */
export function date(value: Date | string | number, style: DateStyle | Intl.DateTimeFormatOptions = 'medium', locale?: string | string[]): string {
  const options = typeof style === 'string' ? { dateStyle: style } : style
  return new Intl.DateTimeFormat(locale, options).format(toDate(value))
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
  ['second', 1],
]

/** `relativeTime(yesterday)` → `"yesterday"`, `relativeTime(inThreeHours)` → `"in 3 hours"`. */
export function relativeTime(value: Date | string | number, now: Date | number = Date.now(), locale?: string | string[]): string {
  const seconds = (toDate(value).getTime() - new Date(now).getTime()) / 1000
  const [unit, size] = UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? ['second', 1]
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(seconds / size), unit)
}

/** `plural(1, 'item')` → `"1 item"`, `plural(1200, 'box', 'boxes')` → `"1,200 boxes"`. */
export function plural(count: number, one: string, many = `${one}s`, locale?: string | string[]): string {
  return `${new Intl.NumberFormat(locale).format(count)} ${count === 1 ? one : many}`
}

/**
 * The discount for a "Save 33%" badge, rounded down so it never claims more than the real saving.
 * `''` when there is none, so `badge.hidden = !text` works. Any unit, as long as both prices use the same one.
 *
 * @example percentOff(2999, 1999) // "33%"
 */
export function percentOff(compareAt: number | string | null | undefined, price: number | string, locale?: string | string[]): string {
  if (compareAt === null || compareAt === undefined || compareAt === '') return ''
  const was = toNumber(compareAt)
  const now = toNumber(price)
  if (!(was > now) || was <= 0) return ''
  // Multiply before dividing, and allow for float noise, so 29% off is never shown as 28%.
  const off = Math.floor(((was - now) * 100) / was + 1e-9)
  return off > 0 ? percent(off / 100, { locale }) : ''
}

export interface Countdown {
  days: number
  hours: number
  minutes: number
  seconds: number
  /** Milliseconds left, never below 0. */
  total: number
  done: boolean
  /** Up to three units, such as `"2d 4h 13m"`, `"4h 13m 5s"` or `"5s"`. */
  text: string
}

/**
 * Time left until `end`, for "Sale ends in…" and "Order within…". Call it again each second to tick.
 *
 * @example countdown(saleEnd).text // "2d 4h 13m"
 */
export function countdown(end: Date | string | number, now: Date | number = Date.now()): Countdown {
  const total = Math.max(0, toDate(end).getTime() - new Date(now).getTime())
  const all = Math.floor(total / 1000)
  const parts = {
    days: Math.floor(all / 86_400),
    hours: Math.floor((all % 86_400) / 3600),
    minutes: Math.floor((all % 3600) / 60),
    seconds: all % 60,
  }
  const units: Array<[number, string]> = [[parts.days, 'd'], [parts.hours, 'h'], [parts.minutes, 'm'], [parts.seconds, 's']]
  const first = units.findIndex(([n]) => n > 0)
  const text = first === -1 ? '0s' : units.slice(first, first + 3).map(([n, unit]) => `${n}${unit}`).join(' ')
  return { ...parts, total, done: total === 0, text }
}

/** `list(['Red', 'Blue', 'Green'])` → `"Red, Blue, and Green"`, worded for the locale. `type: 'disjunction'` gives "or". */
export function list(
  items: readonly string[],
  { type = 'conjunction', style = 'long', locale }: { type?: 'conjunction' | 'disjunction' | 'unit'; style?: 'long' | 'short' | 'narrow'; locale?: string | string[] } = {},
): string {
  if (typeof Intl.ListFormat !== 'function') return items.join(', ')
  return new Intl.ListFormat(locale, { type, style }).format(items)
}

const BLOCK_END = /<(?:br|hr|\/(?:p|div|li|h[1-6]|tr|td|th|ul|ol|dl|dt|dd|section|article|aside|blockquote|header|footer|table|figure|figcaption))\b[^>]*>/gi

/**
 * The text of some HTML, such as a product description, on one line: tags, scripts and styles removed, entities
 * decoded, blocks separated by a space. Nothing in it runs. Pair it with `truncate` for excerpts.
 */
export function stripHtml(html: string): string {
  const spaced = html.replace(BLOCK_END, '$& ')
  let text: string
  if (typeof DOMParser === 'function') {
    const doc = new DOMParser().parseFromString(spaced, 'text/html')
    doc.querySelectorAll('script, style, template, noscript').forEach((el) => el.remove())
    text = doc.body.textContent ?? ''
  } else {
    text = spaced
      .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, '')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&amp;/g, '&')
  }
  return text.replace(/\s+/g, ' ').trim()
}

/** Cuts text to at most `max` characters, at a word boundary when one is near, and adds `suffix`. */
export function truncate(text: string, max: number, suffix = '…'): string {
  if (text.length <= max) return text
  const room = Math.max(0, max - suffix.length)
  const cut = text.slice(0, room)
  if (/\s/.test(text.charAt(room))) return cut.trimEnd() + suffix // the cut already ends a word
  const space = cut.lastIndexOf(' ')
  return (space > room * 0.6 ? cut.slice(0, space) : cut).trimEnd() + suffix
}

/** Shopify-style handle: `"Men's 2\" Ball Mount!"` → `"mens-2-ball-mount"`. */
export function handleize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Capitalizes each word, leaving the rest of each word as it is. */
export function titleCase(text: string): string {
  return text.replace(/(^|[\s-])(\p{L})/gu, (_, start: string, letter: string) => start + letter.toUpperCase())
}

function toNumber(value: number | string): number {
  const n = typeof value === 'number' ? value : Number.parseFloat(value)
  if (Number.isNaN(n)) throw new TypeError(`Not a number: ${String(value)}`)
  return n
}

/** Cents from a Shopify price: a number is cents, a string with a dot is an amount. */
function toCents(value: number | string): number {
  if (typeof value === 'string' && value.includes('.')) return Math.round(toNumber(value) * 100)
  return Math.round(toNumber(value))
}

function toDate(value: Date | string | number): Date {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number]
    return new Date(y, m - 1, d)
  }
  const result = new Date(value)
  if (Number.isNaN(result.getTime())) throw new TypeError(`Not a date: ${String(value)}`)
  return result
}

export interface FormatterDefaults {
  /** Used by every function that formats for a language. */
  locale?: string | string[]
  /** ISO currency code for `money`. */
  currency?: string
  /** `money` gets cents (how Shopify stores prices). */
  cents?: boolean
  /**
   * The shop's `money_format`. Then `money` formats like the shop does, from cents (or a dotted amount string),
   * unless a call passes its own `currency` or `locale`.
   */
  moneyFormat?: string
}

/**
 * Every formatter, with `defaults` filled in where a call leaves them out. Nothing global changes.
 *
 * @example
 * const f = Formatter.with({ moneyFormat: theme.moneyFormat, locale: Shopify.locale })
 * f.money(1999)   // in the shop's own format
 */
function withDefaults(defaults: FormatterDefaults = {}) {
  const { locale, currency, cents, moneyFormat } = defaults
  return {
    money(amount: number | string, options: MoneyOptions = {}): string {
      if (moneyFormat && options.currency === undefined && options.locale === undefined) return shopifyMoney(amount, moneyFormat)
      return money(amount, { ...(currency ? { currency } : {}), ...(locale ? { locale } : {}), ...(cents ? { cents } : {}), ...options })
    },
    shopifyMoney: (amount: number | string, format = moneyFormat): string => shopifyMoney(amount, format),
    number: (value: number | string, options: Intl.NumberFormatOptions & { locale?: string | string[] } = {}) => number(value, { locale, ...options }),
    percent: (ratio: number, options: { decimals?: number; locale?: string | string[] } = {}) => percent(ratio, { locale, ...options }),
    compact: (value: number, loc = locale) => compact(value, loc),
    date: (value: Date | string | number, style: DateStyle | Intl.DateTimeFormatOptions = 'medium', loc = locale) => date(value, style, loc),
    relativeTime: (value: Date | string | number, now: Date | number = Date.now(), loc = locale) => relativeTime(value, now, loc),
    plural: (count: number, one: string, many = `${one}s`, loc = locale) => plural(count, one, many, loc),
    percentOff: (compareAt: number | string | null | undefined, price: number | string, loc = locale) => percentOff(compareAt, price, loc),
    list: (items: readonly string[], options: Parameters<typeof list>[1] = {}) => list(items, { locale, ...options }),
    countdown,
    truncate,
    stripHtml,
    handleize,
    capitalize,
    titleCase,
    /** The same, with more defaults on top of these. */
    with: (more: FormatterDefaults) => withDefaults({ ...defaults, ...more }),
  }
}

export type FormatterSet = ReturnType<typeof withDefaults>

/** Every formatter in one object, as exposed on `MyHelpers.Formatter` in the browser bundle. `Formatter.with(...)` sets defaults. */
export const Formatter: FormatterSet = withDefaults()
