<script setup lang="ts">
import { computed, ref } from 'vue'
import { Formatter } from 'helpersmodule'

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })

const cents = ref(249900)
const format = ref('${{amount}}')
const currency = ref('USD')
const locale = ref('en-US')
const text = ref(`Men's 2" Heavy Duty Ball Mount!`)
const max = ref(24)

const formats = ['${{amount}}', '{{amount_no_decimals}} USD', '{{amount_with_comma_separator}} €', "CHF {{amount_with_apostrophe_separator}}"]
const locales = ['en-US', 'en-GB', 'de-DE', 'fr-FR', 'ja-JP', 'fil-PH']
const currencies = ['USD', 'EUR', 'GBP', 'JPY', 'PHP']

const safe = (fn: () => string) => {
  try {
    return fn()
  } catch (error) {
    return `⚠ ${(error as Error).message}`
  }
}

const rows = computed(() => {
  const all = [
    ['shopifyMoney(cents, format)', safe(() => Formatter.shopifyMoney(cents.value, format.value))],
    ['money(cents, { cents: true, currency, locale })', safe(() => Formatter.money(cents.value, { cents: true, currency: currency.value, locale: locale.value }))],
    ['compact(cents / 100, locale)', safe(() => Formatter.compact(cents.value / 100, locale.value))],
    ['date(new Date(), "long", locale)', safe(() => Formatter.date(new Date(), 'long', locale.value))],
    ['handleize(text)', safe(() => Formatter.handleize(text.value))],
    ['truncate(text, max)', safe(() => Formatter.truncate(text.value, max.value))],
    ['titleCase(text)', safe(() => Formatter.titleCase(text.value))],
  ]
  return props.compact ? all.slice(0, 2) : all
})
</script>

<template>
  <div class="demo">
    <div class="demo-bar"><span class="demo-title">Try it: change any input</span></div>
    <div class="demo-stage fmt-inputs">
      <label>Price in cents <input v-model.number="cents" type="number" step="100" /></label>
      <label>Shopify money_format
        <select v-model="format"><option v-for="f in formats" :key="f">{{ f }}</option></select>
      </label>
      <label>Currency <select v-model="currency"><option v-for="c in currencies" :key="c">{{ c }}</option></select></label>
      <label>Locale <select v-model="locale"><option v-for="l in locales" :key="l">{{ l }}</option></select></label>
      <template v-if="!props.compact">
        <label class="wide">Text <input v-model="text" /></label>
        <label>Max length <input v-model.number="max" type="number" min="1" /></label>
      </template>
    </div>
    <table class="fmt-table">
      <tbody>
        <tr v-for="[call, result] in rows" :key="call">
          <td><code>{{ call }}</code></td>
          <td class="fmt-result">{{ result }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
