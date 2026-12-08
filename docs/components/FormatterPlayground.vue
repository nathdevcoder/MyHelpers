<script setup lang="ts">
import { computed, ref } from 'vue'
import { Formatter } from 'helpersmodule'

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })

const title = ref(`Men's Heavy Canvas Weekender Bag`)
const price = ref(4900)
const compareAt = ref(6500)
const format = ref('${{amount}}')
const stock = ref(3)
const daysAgo = ref(2)

const formats = ['${{amount}}', '{{amount_no_decimals}} USD', '{{amount_with_comma_separator}} €', 'CHF {{amount_with_apostrophe_separator}}']

const safe = (fn: () => string) => {
  try {
    return fn()
  } catch {
    return '—'
  }
}

const view = computed(() => {
  const onSale = compareAt.value > price.value
  return {
    title: safe(() => Formatter.truncate(title.value, 26)),
    handle: safe(() => Formatter.handleize(title.value)),
    price: safe(() => Formatter.shopifyMoney(price.value, format.value)),
    was: onSale ? safe(() => Formatter.shopifyMoney(compareAt.value, format.value)) : '',
    off: onSale ? safe(() => Formatter.percent(1 - price.value / compareAt.value, { locale: 'en-US' })) : '',
    stock: safe(() => Formatter.plural(stock.value, 'item')),
    added: safe(() => Formatter.relativeTime(Date.now() - daysAgo.value * 86_400_000, Date.now(), 'en-US')),
  }
})

const calls = computed(() => [
  ['truncate(title, 26)', view.value.title],
  ['handleize(title)', view.value.handle],
  ['shopifyMoney(price, format)', view.value.price],
  ['percent(1 - price / compareAt)', view.value.off || 'not on sale'],
  ['plural(stock, "item")', view.value.stock],
  ['relativeTime(addedAt)', view.value.added],
])
</script>

<template>
  <div class="demo">
    <div class="demo-bar"><span class="demo-title">Edit the product and watch the card</span></div>
    <div class="demo-stage preview">
      <div class="fmt-inputs">
        <label class="wide">Product title <input v-model="title" /></label>
        <label>Price (cents) <input v-model.number="price" type="number" step="100" /></label>
        <label>Compare-at (cents) <input v-model.number="compareAt" type="number" step="100" /></label>
        <label class="wide">Shop money_format
          <select v-model="format"><option v-for="f in formats" :key="f">{{ f }}</option></select>
        </label>
        <template v-if="!props.compact">
          <label>In stock <input v-model.number="stock" type="number" min="0" /></label>
          <label>Added (days ago) <input v-model.number="daysAgo" type="number" min="0" /></label>
        </template>
      </div>
      <div class="listing">
        <div class="listing-image">👜<span v-if="view.off" class="badge">-{{ view.off }}</span></div>
        <div class="listing-title">{{ view.title }}</div>
        <div><span class="listing-price">{{ view.price }}</span> <s v-if="view.was">{{ view.was }}</s></div>
        <div class="listing-meta">{{ view.stock }} left · added {{ view.added }}</div>
        <div class="listing-meta">/products/{{ view.handle }}</div>
      </div>
    </div>
    <table v-if="!props.compact" class="fmt-table">
      <tbody>
        <tr v-for="[call, result] in calls" :key="call">
          <td><code>{{ call }}</code></td>
          <td class="fmt-result">{{ result }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
