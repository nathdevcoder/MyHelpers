# Formatter

Plain functions for prices, numbers, dates and text. Import them one by one, or use them all through `Formatter`.

```js
import { money, shopifyMoney, Formatter } from '@nathdevcoder/myhelpers'
```

<script setup>
import FormatterPlayground from '../components/FormatterPlayground.vue'
</script>

<FormatterPlayground />

## Set the shop's format once

`Formatter.with` gives every function with your defaults filled in. Nothing global changes, and a call can still
pass its own options.

::: v-pre
```js
// In a Shopify theme: <script>window.theme = { moneyFormat: {{ shop.money_format | json }} }</script>
const f = Formatter.with({ moneyFormat: theme.moneyFormat, locale: Shopify.locale })
f.money(1999)                  // in the shop's own format, from cents
f.date(order.created_at)       // in the shop's language

const eur = Formatter.with({ currency: 'EUR', locale: 'de-DE', cents: true })
eur.money(123450)              // "1.234,50 €"
eur.with({ locale: 'fr-FR' })  // more defaults on top
```
:::

| Default | Used by |
| --- | --- |
| `locale` | Everything that formats for a language. |
| `currency`, `cents` | `money`. |
| `moneyFormat` | `money` and `shopifyMoney`: the shop's `money_format`. A call with its own `currency` or `locale` uses those instead. |

## Prices

```js
money(19.99)                                              // "$19.99"
money(1999, { cents: true })                              // "$19.99" (Shopify stores cents)
money(1234.5, { currency: 'EUR', locale: 'de-DE' })       // "1.234,50 €"
shopifyMoney(249900)                                      // "$2,499.00"
shopifyMoney(249900, '{{amount_with_comma_separator}} €') // "2.499,00 €"
shopifyMoney('19.9')                                      // "$19.90": a string with a dot is an amount
percentOff(2999, 1999)                                    // "33%": rounded down; "" when not on sale
```

::: v-pre
`shopifyMoney` takes the shop's `money_format` (in Liquid: `{{ shop.money_format | json }}`). A number is cents (`/products/x.js`,
`{{ product.price }}`); a string with a dot is an amount (`/products.json`). It supports
`amount`, `amount_no_decimals`, `amount_with_comma_separator`, `amount_no_decimals_with_comma_separator`,
`amount_with_apostrophe_separator`, `amount_no_decimals_with_space_separator`, `amount_with_space_separator` and
`amount_with_period_and_space_separator`.
:::

## Numbers and dates

```js
number(1234567.891, { maximumFractionDigits: 1 })   // "1,234,567.9"
percent(0.256)                                      // "26%"
compact(1250)                                       // "1.3K"
date('2026-12-08', 'long')                          // "December 8, 2026" (a calendar date, not UTC midnight)
relativeTime(Date.now() - 3_600_000)                // "1 hour ago"
countdown(saleEnd).text                             // "2d 4h 13m": call it each second to tick
```

`countdown` also gives `days`, `hours`, `minutes`, `seconds`, `total` (ms left) and `done`, for your own layout:

```js
setInterval(() => {
  const left = countdown(saleEnd)
  timer.textContent = left.done ? 'Sale ended' : `Ends in ${left.text}`
}, 1000)
```

## Text

```js
plural(3, 'box', 'boxes')               // "3 boxes"
plural(1200, 'item')                    // "1,200 items"
list(['Red', 'Blue', 'Green'])          // "Red, Blue, and Green" ({ type: 'disjunction' } for "or")
stripHtml(product.description)          // the text only: tags, scripts and styles gone; nothing runs
truncate('Heavy duty ball mount', 16)   // "Heavy duty ball…"
handleize(`Men's 2" Ball Mount!`)       // "mens-2-ball-mount"
titleCase('heavy-duty hitch pin')       // "Heavy-Duty Hitch Pin"
capitalize('hello')                     // "Hello"
```
