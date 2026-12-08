# MyHelpers

Small, typed helpers for DOM-heavy sites such as Shopify themes: events, elements, media queries, observers,
page-to-page state, a task queue, formatters and SCSS utilities. No dependencies; under 10 kB gzipped as one script.

- **Listener**: add, remove, emit and delegate events, grouped under keys.
- **Setter**: select and save elements, set styles, show/hide, swap classes, run code per breakpoint.
- **Observer**: Intersection, Mutation and Resize observers with one API, plus reveal-once.
- **Keeper**: state that survives page loads and syncs across tabs, or travels in the URL.
- **Formatter**: money (including Shopify `money_format`), numbers, dates, relative time, handles, text.
- **TaskQueue**: async tasks in order, one at a time: cart requests that can't finish out of order.
- **Data structures**: `LinkedList`, `Queue`, `Stack`, `BinarySearchTree`, `Graph`, on their own entry point
  (`@nathdevcoder/myhelpers/structures`), so the browser bundle doesn't carry them.
- **Styles**: SCSS breakpoints (same widths as `Setter`), layout mixins, button, typography, reset.

## Install

The package is not on npm yet. Get it from the [latest release](https://github.com/nathdevcoder/MyHelpers/releases/latest).

**In a Shopify theme or any plain page**: download
[`myhelpers.iife.js`](https://github.com/nathdevcoder/MyHelpers/releases/latest/download/myhelpers.iife.js),
put it in the theme's `assets/` and load it. Everything is on `window.MyHelpers`.

```liquid
<script src="{{ 'myhelpers.iife.js' | asset_url }}" defer></script>
<script type="module">
  const { Listener, Formatter } = window.MyHelpers
</script>
```

**With a bundler**: install the package from the release, then import.

```bash
npm install https://github.com/nathdevcoder/MyHelpers/releases/download/v2.0.0/nathdevcoder-myhelpers-2.0.0.tgz
```

```js
import { Listener, Setter, Observer, Keeper, money } from '@nathdevcoder/myhelpers'
```

## Short strings, objects for extras

The goal is less code to write and read. Short strings are the everyday way; option objects cover what a string can't.
Colon strings, `key:what:pick:selector`, work in Listener, Setter and Observer, with `pick` as `all`, `first`, `last`
(or v1's `one`). The selector is everything after the last field, so it may contain colons (`li:not(:first-child)`).
A malformed string throws an `InstructionError` that says what was expected.

Methods that add something return a function that removes it.

## Listener

```js
const listener = new Listener()

// Handlers get (event, element): element is the bound element, or the delegated match.
listener.on('click .product-card', (e, card) => card.classList.add('active'))
listener.on('cards: click .product-card', select)         // saved as "cards" (the space matters)
listener.on('cards:click:first:.product-card', select)    // first, last or all
listener.on('cards:mouseenter', preview)                  // another event on the saved elements

// live: one listener that also covers elements added later (re-rendered sections, cart drawers…)
listener.on('click [data-remove]', (e, button) => remove(button), { live: true, root: '#cart-drawer' })

// Timing, per element
listener.on('input #search', search, { debounce: 300 })        // once typing pauses
listener.on('scroll window', updateHeader, { throttle: 100 })  // at most every 100 ms, plus the last

// window / document by name, and key filters
listener.on('keydown.escape document', closeDrawer)              // only Escape

// Object form: the same, spelled out (delegate: true is live)
listener.on({ on: 'click', target: '[data-remove]', root: '#cart-drawer', delegate: true, handler: remove })

// Custom events: emit to every saved element, or to one by index
listener.on('cards: activate .product-card', (e) => console.log(e.detail.message))
listener.emit('cards:activate', { message: 'hello' })
listener.emit('cards:activate', { message: 'only the third' }, 2)

listener.replace('cards:click', newHandler)   // swap the handler
listener.off('cards:click')                    // one event of a key
listener.off('cards')                          // everything under a key
listener.elements('cards')                     // saved elements
listener.clear()                               // everything
```

Live `focus`, `blur`, `mouseenter`, `mouseleave` and other non-bubbling events are listened to in the capture phase
automatically. `once` drops the binding after it fires, so `keys()` and `off()` stay accurate. A debounced handler runs
after the event, so use its `element` argument rather than `event.currentTarget`.

## Setter

```js
const setter = new Setter()   // breakpoints: sm 576, md 768, lg 992, xl 1200, xxl 1400
setter.setBreakpoints({ lg: 1024 })

// Run once if the range matches now…
setter.media('min:lg', () => initDesktopMenu())
setter.media('around:md:xl', () => {})          // below md or from xl up
// …or keep reacting until stopped (uses matchMedia, so it only fires when the range is crossed)
const stop = setter.media({ max: 'md' }, { enter: mobileMode, leave: desktopMode, watch: true })

setter.toMediaQuery('between:md:xl')            // "(min-width: 768px) and (max-width: 1199.98px)"
setter.matches({ min: 'lg' })                   // against window.innerWidth

// "name: selector" saves (the space matters), "@name" reads them back, anywhere a selector goes
setter.select('cards: .product-card')
setter.set('@cards', (card, i) => card.setAttribute('data-index', i))
setter.get('cards', 'first')
// colon strings, when you need a pick
setter.select('cards:first:.product-card')
setter.select('cards:_last')                    // "_" reads saved elements
// saved elements are not refreshed on their own: after a re-render
setter.refresh('cards')

setter.text('.price', '$21.00')
setter.toggleClass('@cards', 'is-active', true)   // true adds, false removes, leave out to flip
setter.attr('.buy', 'disabled', soldOut)

setter.style('.badge', { backgroundColor: 'red', 'font-size': '12px', '--gap': '4px' })
setter.display('.drawer', 'toggle')             // 'show' restores the previous display
setter.swapClass('.drawer', 'closed', 'open')   // and back again on the next call
```

## Observer

```js
const observer = new Observer()

// Reveal on scroll. "view" is short for "intersection"; enter/leave get the element itself.
// live: products added later (Load more, section re-renders) are watched too
observer.observe('reveal: view .product', { once: true, enter: (el) => el.classList.add('is-in') }, { live: true, threshold: 0.2 })

const widget = await observer.waitFor('.jdgm-widget')  // an app's widget that loads late; null after 10s

observer.observe('area: resize .area', (entry) => {
  entry.target.classList.toggle('narrow', entry.contentRect.width < 300)
})

// Mutation defaults to { childList: true, subtree: true }; batch: one call per burst of changes
observer.observe('cart: mutation #cart-items', { batch: true, callback: (records) => updateTotals() })

observer.refresh('area')                           // without live: look for new matches yourself
observer.unobserve('area', 0)                      // by index or element (works for mutation too)
observer.reobserve('area', { callback: other })    // restart on the same elements
observer.disconnect('area', (el) => el.classList.remove('narrow'))
```

The intersection root may be a selector: `{ root: '#scroller' }` as the third argument (one that matches nothing
watches nothing). Callbacks get a second
argument, `stop()`, that stops watching that entry's element. Colon strings (`'area:resize:first:.area'`) and the
object form (`{ type, target, root, key, ... }`) work too.

## Keeper

```js
const keeper = new Keeper({ name: 'shop', defaults: { viewed: [] } })   // storage: 'local' (default) | 'session' | false

keeper.keep('note', 'gift wrap please')
keeper.add('viewed', productId, { max: 8 })              // recently viewed: newest first, no duplicates
keeper.get('viewed')                                     // [] until something is added (the default)
keeper.keep('popupSeen', true, { expires: '7d' })        // forgotten after a week: '30m', '12h', '7d', ms or a Date
keeper.subscribe('viewed', render, { now: true })        // now, and on every change (other scripts and tabs too)

// Carry values to another page in the URL
keeper.send(['note'], '/pages/checkout')       // or keeper.toURL(...) for the link only
keeper.receive('note')                         // on the next page; also takes it out of the address bar
```

Values are written on every change (no `beforeunload`), and must survive `JSON.stringify`. If storage is full or blocked,
Keeper keeps working from memory. Keepers with the same name on one page share their values, so separate scripts never
overwrite each other. With TypeScript, types come from `defaults`, or `new Keeper<Shop, 'viewed'>()` (the second argument
names the keys that have defaults).

## Formatter

```js
money(1999, { cents: true })                                  // "$19.99"
money(1234.5, { currency: 'EUR', locale: 'de-DE' })           // "1.234,50 €"
shopifyMoney(249900, '{{amount_with_comma_separator}} €')     // "2.499,00 €"
shopifyMoney('19.9')                                          // "$19.90" (a string with a dot is an amount)
percentOff(2999, 1999)                                        // "33%" (rounded down; "" when not on sale)
percent(0.256)                                                // "26%"
compact(1250)                                                 // "1.3K"
date('2026-12-08', 'long')                                    // "December 8, 2026"
relativeTime(Date.now() - 3_600_000)                          // "1 hour ago"
countdown(saleEnd).text                                       // "2d 4h 13m" (and days, hours, … done)
plural(1200, 'item')                                          // "1,200 items"
list(['Red', 'Blue', 'Green'])                                // "Red, Blue, and Green"
truncate(stripHtml(product.description), 120)                 // a plain-text excerpt
truncate('Heavy duty ball mount', 16)                         // "Heavy duty ball…"
handleize(`Men's 2" Ball Mount!`)                             // "mens-2-ball-mount"
titleCase('heavy-duty hitch pin')                             // "Heavy-Duty Hitch Pin"
```

All of them are also on `Formatter`, e.g. `MyHelpers.Formatter.money(…)`. Set the shop's format once with
`const f = Formatter.with({ moneyFormat: theme.moneyFormat, locale: 'de-DE' })`, then `f.money(1999)`.

## TaskQueue

```js
const cart = new TaskQueue()                                   // { concurrency: 1 } by default

cart.add(() => fetch('/cart/add.js', { method: 'POST', body })) // starts after the previous one has answered
  .then((res) => res.json())
cart.add(() => changeQuantity(line, qty), { key: `line-${line}` })  // a waiting task with this key is replaced
await cart.idle()                                               // nothing waiting or running: render once
cart.clear()                                                    // drop what hasn't started (AbortError)
```

A failed task rejects its own promise; the tasks after it still run.

## Data structures

```js
import { LinkedList, Queue, Stack, BinarySearchTree, Graph } from '@nathdevcoder/myhelpers/structures'

const list = LinkedList.from([1, 2, 3]).insert(0, 0).reverse()   // iterable; at(-1), removeAt, remove, indexOf
const queue = new Queue(['a', 'b']); queue.dequeue()              // 'a'
const stack = new Stack([1, 2]); stack.pop()                      // 2
const tree = new BinarySearchTree([9, 4, 20, 1])                  // unique values; optional comparator
tree.inOrder(); tree.levelOrder(); tree.remove(4); tree.height
const graph = new Graph().addEdge('a', 'b').addEdge('b', 'c')     // { directed: true } for one-way edges
graph.path('a', 'c')                                              // ['a', 'b', 'c']
```

## Styles

```scss
@use '@nathdevcoder/myhelpers/styles' as h with ($primary: #9b2d24);
@use '@nathdevcoder/myhelpers/styles/reset';

.header { @include h.row(space-between); @include h.container(h.$wide); }
.cta { @include h.button(); &:hover { @include h.button-hover(); } }
@include h.down(md) { .header { @include h.col(); } }
@include h.between(md, xl, landscape) { … }
@include h.typography($heading-font: 'Bebas Neue', $body-font: 'Inter');
```

Vite and most bundlers find these as written. With the plain `sass` command, write `pkg:@nathdevcoder/myhelpers/styles` and
run `sass --pkg-importer=node`, or keep the paths and run `sass --load-path=node_modules`.

Or link the built `dist/styler.css` for the reset plus `.container`, `.overlay`, `.position-center`, `.visually-hidden`,
`.row` and `.col`.

## Development

```bash
npm install
npm run dev        # playground/ on http://localhost:5173, running straight from src/
npm test           # Vitest + jsdom
npm run typecheck
npm run build      # dist/: ESM, IIFE, .d.ts and styler.css
```

## What changed from v1

- Everything is TypeScript with tests (175 of them), built with Vite instead of gulp, tested with Vitest instead of mocha.
- Object options first; instruction strings kept, now validated, and selectors may contain colons.
- Fixed v1 bugs: `around` media queries ran for any width above the max; `trigerEvent` crashed on unknown keys;
  `LinkedList.insert(0)` never returned and `remove()` did nothing useful; `Tree.remove` lost nodes equal to their
  parent; `Graph.addEdge` threw for new vertices; Keeper called an undefined `fillers` and relied on `onbeforeunload`.
- New: event delegation, `media` watching with enter/leave, reveal-once observers, Keeper subscriptions and cross-tab
  sync, the whole Formatter module.
- Removed: Builder leftovers, `List` (an object pretending to be an array), and the client-specific fonts and colours in
  the SCSS reset (set them with `with (…)` and the `typography` mixin instead). Names were tidied up: `trigerEvent` →
  `emit`, `Formater` → `Formatter`, `ignore` → `off`, `changeEvent` → `replace`, `toggleClass` → `swapClass`, `disregard` → `unobserve`/`disconnect`.
