# Formatter

Plain functions for prices, numbers, dates and text. Import them one by one, or use them all through `Formatter`.

```js
import { money, shopifyMoney, Formatter } from 'helpersmodule'
```

<script setup>
import FormatterPlayground from '../components/FormatterPlayground.vue'
</script>

<FormatterPlayground />

## Prices

```js
money(19.99)                                              // "$19.99"
money(1999, { cents: true })                              // "$19.99" (Shopify stores cents)
money(1234.5, { currency: 'EUR', locale: 'de-DE' })       // "1.234,50 €"
shopifyMoney(249900)                                      // "$2,499.00"
shopifyMoney(249900, '{{amount_with_comma_separator}} €') // "2.499,00 €"
```

::: v-pre
`shopifyMoney` takes the shop's `money_format` (in Liquid: `{{ shop.money_format | json }}`) and supports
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
```

## Text

```js
plural(3, 'box', 'boxes')               // "3 boxes"
truncate('Heavy duty ball mount', 16)   // "Heavy duty ball…"
handleize(`Men's 2" Ball Mount!`)       // "mens-2-ball-mount"
titleCase('heavy-duty hitch pin')       // "Heavy-Duty Hitch Pin"
capitalize('hello')                     // "Hello"
```
