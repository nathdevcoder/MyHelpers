---
layout: home

hero:
  name: MyHelpers
  text: Small, typed DOM helpers
  tagline: Events, elements, observers, page-to-page state and formatting for Shopify themes and plain sites. Under 10 kB gzipped, no dependencies.
  image:
    light: /icon.svg
    dark: /icon-dark.svg
    alt: MyHelpers logo
  actions:
    - theme: brand
      text: Get started
      link: /guide/getting-started
    - theme: alt
      text: See it live
      link: /api/listener
    - theme: alt
      text: GitHub
      link: https://github.com/nathdevcoder/MyHelpers

features:
  - icon: 🎯
    title: Listener
    details: Add, remove and emit events by key. Delegation covers elements added later, like re-rendered sections.
    link: /api/listener
  - icon: 📐
    title: Setter
    details: Run code per breakpoint and react when it changes. Select, save, style, show and hide elements.
    link: /api/setter
  - icon: 👀
    title: Observer
    details: Intersection, Mutation and Resize observers behind one API, with reveal-once for scroll animations.
    link: /api/observer
  - icon: 💲
    title: Formatter
    details: Prices (including Shopify money_format), dates, relative time, handles and text helpers.
    link: /api/formatter
  - icon: 🗂️
    title: Keeper
    details: Recently viewed, dismissed popups and cart notes that last between pages, expire, and sync across tabs.
    link: /api/keeper
  - icon: 🚦
    title: TaskQueue
    details: Cart requests one at a time, so fast clicks can't leave the cart showing the wrong total.
    link: /api/task-queue
  - icon: 🛍️
    title: Demo store
    details: Every module working together in one small store, with the code explained piece by piece.
    link: /examples/store
---

<script setup>
import FormatterPlayground from './components/FormatterPlayground.vue'
</script>

<div class="home-demo">

## Try it right here

<FormatterPlayground compact />

</div>

<style>
.home-demo { max-width: 1152px; margin: 48px auto 0; padding: 0 24px; }
@media (min-width: 640px) { .home-demo { padding: 0 48px; } }
@media (min-width: 960px) { .home-demo { padding: 0 64px; } }
</style>
