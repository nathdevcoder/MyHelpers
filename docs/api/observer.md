# Observer

Know when elements come into view, change size, or change inside, in one line.

```js
import { Observer } from '@nathdevcoder/myhelpers'
const observer = new Observer()
```

<script setup>
import { reveal, loadMore, lateApp, resize, cartCount } from '../demos/observer'
</script>

## Basic use

```js
observer.observe('view .product', { enter: (product) => product.classList.add('is-in') })
observer.observe('cards: resize .card', (entry) => {})   // saved as "cards"
```

| Type | Fires when |
| --- | --- |
| `view` (or `intersection`) | An element comes into or goes out of view |
| `resize` | An element changes size |
| `mutation` | Something inside an element changes |

| String | Means |
| --- | --- |
| `'view .card'` | Every `.card` |
| `'cards: view .card'` | Every `.card`, saved as `cards` (the space matters) |
| `'cards:view:first:.card'` | Only one: `first`, `last` or `all` |

The second argument is a function, or an object of handlers. Native options such as `threshold` go third.

## Reveal on scroll

`enter` gets the element when it comes into view, and `leave` when it goes out again.
`once: true` stops watching each element after it first shows: the usual fade-in-on-scroll.
The intersection `root` may be an element or a selector. A selector that matches nothing watches nothing,
rather than falling back to the whole viewport.

<DemoFrame :demo="reveal" title="Collection page: scroll inside the box" />

<<< @/demos/observer.ts#reveal{ts}

## Load more

Products added after `observe` are not watched yet. Put `live: true` with the options and new matches are
watched as they arrive, from "Load more", infinite scroll or a section re-render. Ones `once` already finished
stay finished.

<DemoFrame :demo="loadMore" title="Load more: new products fade in too" />

<<< @/demos/observer.ts#load-more{ts}

Without `live`, call `observer.refresh('products')` after adding them. It returns the elements now watched.

## Wait for an element

`waitFor` resolves with the element once it is on the page: at once if it is already there, otherwise when it
is added or gets the class the selector asks for (`'.drawer.is-open'`). After `timeout` ms (default 10000) it
resolves `null`. `timeout: 0` waits until `clear()`.

<DemoFrame :demo="lateApp" title="A review app that loads late" />

<<< @/demos/observer.ts#wait-for{ts}

## Mutation

Defaults to `{ childList: true, subtree: true }` when you pass no options. By default the callback runs once
per change record. With `batch: true` it runs once per burst, with every record.

<DemoFrame :demo="cartCount" title="Cart badge: follows changes made by anyone" />

<<< @/demos/observer.ts#mutation{ts}

## Resize

<DemoFrame :demo="resize" title="Product card: drag the bottom-right corner" />

<<< @/demos/observer.ts#resize{ts}

## Handlers

| Handler | Types | Gets |
| --- | --- | --- |
| `callback` | all | `(entry, stop)`; `stop()` stops watching that entry's element |
| `enter` / `leave` | `view` | `(element, entry)` |
| `once` | `view` | Stop watching an element after it first comes into view |
| `batch` | `mutation` | With `true`, `callback` gets `(records)` once per burst |

`live: true` goes with the options (third argument, or `options` in the object form) and works for every type.
It needs the target as a selector.

The object form takes the same handlers next to `type`, `target`, `pick`, `root`, `key` and `options`:

```js
observer.observe({ type: 'view', target: '.product', root: '#collection', once: true, enter: show })
```

## Methods

| Method | Does |
| --- | --- |
| `observe(string, handlers, options?)` / `observe(object)` | Starts observing. Returns a disconnect function. Reusing a key replaces that observer. |
| `refresh(key)` | Watches matches added since, and drops removed ones. Not needed with `live`. |
| `waitFor(selector, { root, timeout })` | Resolves with the element once it is on the page, or `null` after the timeout. |
| `unobserve(key, elementOrIndex)` | Stops watching one element (works for mutation observers too). |
| `disconnect(key, reset?)` | Disconnects; `reset(element)` runs on each element first. |
| `reobserve(key, { callback, enter, leave, options, reset })` | Restarts on the same elements, optionally with new handlers or options. |
| `elements(key)` / `keys()` / `clear()` | Watched elements / keys in use / disconnect everything (and end pending `waitFor`s with `null`). |
