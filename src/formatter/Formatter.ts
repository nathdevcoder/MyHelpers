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
 * Formats cents with a Shopify `money_format` string such as `"${{amount}}"` or `"{{amount_with_comma_separator}} €"`,
 * like `Shopify.formatMoney` in themes.
 */
export function shopifyMoney(cents: number | string, format = '${{amount}}'): string {
  const value = toNumber(String(cents).replace('.', ''))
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

/** `plural(1, 'item')` → `"1 item"`, `plural(3, 'box', 'boxes')` → `"3 boxes"`. */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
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

function toDate(value: Date | string | number): Date {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number]
    return new Date(y, m - 1, d)
  }
  const result = new Date(value)
  if (Number.isNaN(result.getTime())) throw new TypeError(`Not a date: ${String(value)}`)
  return result
}

/** Every formatter in one object, as exposed on `MyHelpers.Formatter` in the browser bundle. */
export const Formatter = { money, shopifyMoney, number, percent, compact, date, relativeTime, plural, truncate, handleize, capitalize, titleCase } as const
