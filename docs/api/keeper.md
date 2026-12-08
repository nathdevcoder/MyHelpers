# Keeper

Small pieces of shop state that last between pages: recently viewed, a dismissed popup, a cart note.

```js
import { Keeper } from '@nathdevcoder/myhelpers'
const keeper = new Keeper({ name: 'shop' })
```

<script setup>
import { recentlyViewed, popupOnce, cartNote } from '../demos/keeper'
</script>

## Basic use

```js
keeper.keep('note', 'Gift wrap, please')
keeper.get('note')                                   // 'Gift wrap, please', on this page and the next
keeper.update('count', (n = 0) => n + 1)
keeper.remove('note')
```

Values are saved to `localStorage` on every change and must survive `JSON.stringify`. If storage is full or
blocked, Keeper keeps working from memory.

## Recently viewed

`add` puts an item first in a list, removes an equal one already there, and keeps at most `max`.
`defaults` gives a name a value before anything is kept, so `get('viewed')` is always a list.
`subscribe` with `now: true` runs at once and on every change, so one function both draws and redraws.

<DemoFrame :demo="recentlyViewed" title="Recently viewed: click some products, then reload the page" />

<<< @/demos/keeper.ts#recently-viewed{ts}

For objects, say what makes two the same: `add('viewed', product, { by: 'id' })`, or a function. By default two
items are the same when their JSON is.

## Expiry

`expires` forgets a value after a while: `'30m'`, `'12h'`, `'7d'`, `'2w'`, a number of ms, or a `Date`.
Keeping the value again without `expires` makes it last.

<DemoFrame :demo="popupOnce" title="Newsletter popup: once a week (here, once a minute)" />

<<< @/demos/keeper.ts#popup-once{ts}

## One name, many scripts

Keepers with the same name on one page share their values, so separate section scripts can't overwrite each
other's changes, and each one hears the others. Changes from other tabs arrive too. Open this page in a second
tab and type there.

<DemoFrame :demo="cartNote" title="Cart note: the header follows the cart" />

<<< @/demos/keeper.ts#cart-note{ts}

## Carry values in the URL

```js
// Product page
keeper.send('size', '/pages/size-guide')      // goes to /pages/size-guide?size=…
keeper.toURL(['wishlist'], '/pages/wishlist')  // the link only, to share or copy

// Size guide
keeper.receive('size')                         // keeps it, and takes it out of the address bar
```

`receive` cleans the address bar so a reload or a shared link doesn't bring the old value back.
`{ clean: false }` leaves it. Keep URL values small: URLs have length limits.

## TypeScript

Types come from `defaults`, or name them yourself. With your own type, name the keys that have defaults as a second
type argument so `get` never returns `undefined` for them:

```ts
type Shop = { viewed: number[]; note: string; popupSeen: boolean }
const keeper = new Keeper<Shop, 'viewed'>({ name: 'shop', defaults: { viewed: [] } })
keeper.get('viewed')     // number[]
keeper.get('note')       // string | undefined
keeper.add('note', 'x')  // error: note is not a list
```

## Options

| Option | | |
| --- | --- | --- |
| `name` | `string` | The storage key. Default `'keeperdata'`. |
| `storage` | `'local' \| 'session' \| Storage \| false` | Where values persist. `false`: memory only. Default `'local'`. |
| `defaults` | object | What `get` returns for a name that holds nothing. |
| `clear` | `boolean` | Start empty and delete what was stored. |

## Methods

| Method | Does |
| --- | --- |
| `get(name)` / `has(name)` | The value (or its default) / whether one is kept. |
| `keep(name, value, { expires })` | Saves a value. Returns it. |
| `update(name, fn, { expires })` | Saves what `fn` returns for the current value. |
| `add(name, item, { max, by, expires })` | Puts an item first in a list, without duplicates. |
| `remove(name)` / `clear()` | Removes one value / all of them. |
| `subscribe(name, fn, { now })` | Calls `fn(value)` on every change. Returns a function that stops it. |
| `snapshot()` | A copy of everything, defaults included. |
| `toURL(names, location)` / `send(names, location)` | A link that carries values / go there. |
| `receive(name, { search, clean, expires })` | Keeps a value carried in the URL. |
| `destroy()` | Stops this Keeper's subscriptions and leaves the page's shared state. |
