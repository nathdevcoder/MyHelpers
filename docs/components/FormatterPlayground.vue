<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { Formatter } from '@nathdevcoder/myhelpers'

const props = withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })

const title = ref(`Men's Heavy Canvas Weekender Bag`)
const price = ref(4900)
const compareAt = ref(6500)
const format = ref('${{amount}}')
const stock = ref(1200)
const daysAgo = ref(2)
const saleHours = ref(30)
const colors = ref('Olive, Sand, Navy')
const description = ref('<p>Waxed <strong>canvas</strong> &amp; leather.</p><ul><li>Fits a 15" laptop</li><li>Lifetime warranty</li></ul>')

const formats = ['${{amount}}', '{{amount_no_decimals}} USD', '{{amount_with_comma_separator}} €', 'CHF {{amount_with_apostrophe_separator}}']

// One clock for the countdown, so it ticks.
const now = ref(Date.now())
const saleEnd = ref(Date.now() + saleHours.value * 3_600_000)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => (timer = setInterval(() => (now.value = Date.now()), 1000)))
onUnmounted(() => clearInterval(timer))
watch(saleHours, (hours) => (saleEnd.value = Date.now() + hours * 3_600_000))

const safe = (fn: () => string) => {
  try {
    return fn()
  } catch {
    return '—'
  }
}

const view = computed(() => {
  // The shop's format, set once.
  const f = Formatter.with({ moneyFormat: format.value, locale: 'en-US' })
  const off = safe(() => f.percentOff(compareAt.value, price.value))
  return {
    title: safe(() => f.truncate(title.value, 26)),
    handle: safe(() => f.handleize(title.value)),
    price: safe(() => f.money(price.value)),
    was: off ? safe(() => f.money(compareAt.value)) : '',
    off,
    stock: safe(() => f.plural(stock.value, 'item')),
    added: safe(() => f.relativeTime(Date.now() - daysAgo.value * 86_400_000)),
    sale: safe(() => f.countdown(saleEnd.value, now.value).text),
    colors: safe(() => f.list(colors.value.split(',').map((c) => c.trim()).filter(Boolean))),
    excerpt: safe(() => f.truncate(f.stripHtml(description.value), 44)),
  }
})

const calls = computed(() => [
  ['f = Formatter.with({ moneyFormat })', 'set once'],
  ['f.money(price)', view.value.price],
  ['f.percentOff(compareAt, price)', view.value.off || '"" (not on sale)'],
  ['f.countdown(saleEnd).text', view.value.sale],
  ['f.plural(stock, "item")', view.value.stock],
  ['f.list(colors)', view.value.colors],
  ['truncate(stripHtml(description), 44)', view.value.excerpt],
  ['truncate(title, 26)', view.value.title],
  ['handleize(title)', view.value.handle],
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
          <label>Sale ends in (hours) <input v-model.number="saleHours" type="number" min="0" /></label>
          <label class="wide">Colors <input v-model="colors" /></label>
          <label class="wide">Description (HTML) <input v-model="description" /></label>
          <label>Added (days ago) <input v-model.number="daysAgo" type="number" min="0" /></label>
        </template>
      </div>
      <div class="listing">
        <div class="listing-image">👜<span v-if="view.off" class="badge">-{{ view.off }}</span></div>
        <div class="listing-title">{{ view.title }}</div>
        <div><span class="listing-price">{{ view.price }}</span> <s v-if="view.was">{{ view.was }}</s></div>
        <div v-if="view.off && !props.compact" class="listing-meta">Sale ends in {{ view.sale }}</div>
        <div v-if="!props.compact" class="listing-meta">{{ view.excerpt }}</div>
        <div v-if="!props.compact" class="listing-meta">In {{ view.colors }}</div>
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
