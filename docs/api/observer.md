# Observer

Intersection, Mutation and Resize observers behind one API.

```js
import { Observer } from 'helpersmodule'
const observer = new Observer()
```

<script setup>
import { reveal, resize, cartCount } from '../demos/observer'
</script>

## Reveal on scroll

`once: true` stops watching each element after it first becomes visible: the usual fade-in-on-scroll.
The intersection `root` may be an element or a selector.

<DemoFrame :demo="reveal" title="Collection page: scroll inside the box" />

<<< @/demos/observer.ts#reveal{ts}

## Resize

<DemoFrame :demo="resize" title="Product card: drag the bottom-right corner" />

<<< @/demos/observer.ts#resize{ts}

## Mutation

Defaults to `{ childList: true, subtree: true }` when you pass no options.

<DemoFrame :demo="cartCount" title="Cart badge: follows changes made by anyone" />

<<< @/demos/observer.ts#mutation{ts}

## API

| Method | Does |
| --- | --- |
| `observe(options)` / `observe('key:type:pick:selector', callback, options?)` | Starts observing. Returns a disconnect function. Reusing a key replaces that observer. |
| `unobserve(key, elementOrIndex)` | Stops watching one element (works for mutation observers too). |
| `disconnect(key, reset?)` | Disconnects; `reset(element)` runs on each element first. |
| `reobserve(key, { callback, options, reset })` | Restarts on the same elements, optionally with a new callback or options. |
| `elements(key)` / `keys()` / `clear()` | Watched elements / keys in use / disconnect everything. |

Callbacks run once per entry and get `(entry, stop)`; calling `stop()` stops watching that entry's element.
