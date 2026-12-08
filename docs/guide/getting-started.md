# Getting started

MyHelpers is a set of small classes and functions for the things DOM-heavy sites repeat:
wiring events, reacting to breakpoints, watching elements, carrying state between pages and formatting prices.
The goal is less code to write and read for the same result.

## Install

### In a Shopify theme or a plain page

Download [`myhelpers.iife.js`](https://github.com/nathdevcoder/MyHelpers/releases/latest/download/myhelpers.iife.js),
put it in the theme's `assets/` folder and load it. Everything is on `window.MyHelpers`.

```liquid
<script src="{{ 'myhelpers.iife.js' | asset_url }}" defer></script>
<script type="module">
  const { Listener, Setter, Formatter } = window.MyHelpers
</script>
```

### With a bundler

The package is not on npm yet. Install it from the [GitHub release](https://github.com/nathdevcoder/MyHelpers/releases/latest):

```bash
npm install https://github.com/nathdevcoder/MyHelpers/releases/download/v2.0.0/nathdevcoder-myhelpers-2.0.0.tgz
```

```js
import { Listener, Setter, Observer, Keeper, Formatter } from '@nathdevcoder/myhelpers'
```

## Your first listener

```js
const listener = new Listener()

listener.on('click .product-card', (event, card) => card.classList.toggle('is-selected'))
```

The handler gets the event and the element the listener belongs to.

Give it a name when you want to remove it later:

```js
listener.on('cards: click .product-card', select)
listener.off('cards')
```

## Short strings, objects for extras

The short strings are the everyday way. When you need more, add options as the third argument, or pass an object:

```js
listener.on('click [data-remove]', remove, { live: true, root: '#cart-drawer' })
listener.on({ on: 'click', target: '[data-remove]', root: '#cart-drawer', delegate: true, handler: remove })
```

Colon strings, `key:what:pick:selector`, work in `Listener`, `Setter` and `Observer`:

| Part | Meaning |
| --- | --- |
| `key` | Optional name to group things, so you can remove or reuse them later. |
| `what` | The event, observer type, or (in `Setter`) the pick itself. |
| `pick` | `all`, `first` or `last`. `Listener` also takes `delegate`. |
| `selector` | Everything after that, so it may contain colons, like `li:not(:first-child)`. |

`Listener` also takes `'click .card'` and `'cards: click .card'`; `Setter` takes `'cards: .card'` and `'@cards'`; `Observer` takes `'view .card'` and `'cards: view .card'`. A string that doesn't fit throws an `InstructionError` explaining
the expected format. In TypeScript the event type is read from the string.

## Next

Pick a module from the sidebar. Every page has live demos, and the code under each demo is the code running in it.
