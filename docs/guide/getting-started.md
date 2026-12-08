# Getting started

MyHelpers is a set of small classes and functions for the things DOM-heavy sites repeat:
wiring events, reacting to breakpoints, watching elements, carrying state between pages and formatting prices.

## Install

### In a Shopify theme or a plain page

Copy `dist/myhelpers.iife.js` into the theme's `assets/` folder and load it. Everything is on `window.MyHelpers`.

```liquid
<script src="{{ 'myhelpers.iife.js' | asset_url }}" defer></script>
<script type="module">
  const { Listener, Setter, Formatter } = window.MyHelpers
</script>
```

### With a bundler

```bash
npm install helpersmodule
```

```js
import { Listener, Setter, Observer, Keeper, Formatter } from 'helpersmodule'
```

## Your first listener

```js
const listener = new Listener()

listener.on({
  on: 'click',
  target: '.product-card',
  handler: (event, card) => card.classList.toggle('is-selected'),
})
```

The handler gets the event and the element the listener belongs to. Every method that adds something
returns a function that removes it:

```js
const off = listener.on({ on: 'click', target: '.product-card', handler })
off()
```

## Two ways to call things

Every module takes an options object. Short **instruction strings** work too:

```js
// the same listener, written both ways
listener.on({ key: 'cards', on: 'click', target: '.product-card', handler })
listener.on('cards:click:all:.product-card', handler)
```

An instruction reads `key:what:pick:selector`:

| Part | Meaning |
| --- | --- |
| `key` | Optional name to group things, so you can remove or reuse them later. |
| `what` | The event, observer type, or (in `Setter`) the pick itself. |
| `pick` | `all`, `first` or `last`. |
| `selector` | Everything after that, so it may contain colons, like `li:not(:first-child)`. |

A string that doesn't fit throws an `InstructionError` explaining the expected format. In TypeScript the event
type is read from the string, so `'cards:click:all:.card'` gives the handler a `MouseEvent`.

## Next

Pick a module from the sidebar. Every page has live demos, and the code under each demo is the code running in it.
