# Listener

Event listeners in one line, which you can remove by name.

```js
import { Listener } from '@nathdevcoder/myhelpers'
const listener = new Listener()
```

<script setup>
import { basic, customEvents, delegation, search, drawerKeys, backToTop } from '../demos/listener'
</script>

## Basic use

```js
listener.on('click .card', toggle)                          // every .card
listener.on('cards: click .card', toggle)                   // saved as "cards"
listener.on('click .remove', remove, { live: true })        // also buttons added later
listener.on('input #search', search, { debounce: 300 })     // once typing pauses
listener.on('keydown.escape document', closeDrawer)         // only Escape, anywhere on the page
```

<DemoFrame :demo="basic" title="Product grid: save to wishlist" />

<<< @/demos/listener.ts#basic{ts}

The handler gets `(event, element)`, where `element` is the one the listener belongs to.

## The string forms

| String | Means |
| --- | --- |
| `'click .card'` | Every `.card` |
| `'cards: click .card'` | Every `.card`, saved as `cards` |
| `'cards:click:first:.card'` | Only one: `first`, `last` or `all` |
| `':click:delegate:.card'` | [Live](#live-elements-added-later), in the colon form |
| `'cards:dblclick'` | Another event on the elements already saved as `cards` |
| `'scroll window'`, `'keydown document'` | The window or the document |
| `'keydown.escape document'` | Only that key ([key filters](#keys-and-the-whole-page)) |

In `'cards: click .card'` the space after the colon matters. Everything after the event is the selector, so
`'click #cart li:not(.sold-out)'` works.

## Custom events

Name a group, then `emit` to it. Here the cart badge and the message both react, and the buttons know nothing about either.
Pass a position as a third argument to emit to only one element.

<DemoFrame :demo="customEvents" title="Add to cart: other parts of the page update" />

<<< @/demos/listener.ts#custom-events{ts}

## Live: elements added later

Use `live: true` when content is added or re-rendered later: Shopify sections, cart drawer items, infinite scroll.
Instead of binding each element, there is one listener (on `root`, default `document`) that checks what was
clicked. Focus, blur, mouseenter and other events that don't bubble work too.

<DemoFrame :demo="delegation" title="Cart drawer: Remove still works after a re-render" />

<<< @/demos/listener.ts#delegation{ts}

## Debounce: search as you type

`debounce: 300` runs the handler once events stop for 300 ms, separately for each element. The handler gets the
last event and the element. Type quickly and compare the two counts.

<DemoFrame :demo="search" title="Predictive search" />

<<< @/demos/listener.ts#debounce{ts}

A delayed handler runs after the event is over, so `event.preventDefault()` and `event.currentTarget` no longer
work there. Use the `element` argument.

## Throttle: scroll and resize

`throttle: 200` runs the handler at once, then at most every 200 ms, and once more after the last event so the
final position is never missed.

<DemoFrame :demo="backToTop" title="Back to top: scroll this page" />

<<< @/demos/listener.ts#throttle{ts}

## Keys and the whole page

`window` and `document` in place of a selector listen on them. `keydown.escape` (or `keyup.`, `keypress.`) runs only for
that key: `escape`/`esc`, `enter`, `space`, `tab`, `up`, `down`, `left`, `right`, `delete`/`del`, or any
[key name](https://developer.mozilla.org/docs/Web/API/UI_Events/Keyboard_event_key_values) such as `a` or `f2`.
A dot in other event names, such as `cart.updated`, is left alone.

<DemoFrame :demo="drawerKeys" title="Cart drawer: Escape and click outside" />

<<< @/demos/listener.ts#keys{ts}

## Options

The third argument takes the native options and these:

| Option | | |
| --- | --- | --- |
| `live` | `boolean` | One listener on `root`, covering matches added later. |
| `root` | selector or node | Where the selector is searched, and where a live listener sits. Default `document`. |
| `debounce` | ms | Run once events stop for this long. |
| `throttle` | ms | Run at most once per this long, plus once at the end. |
| `once` | `boolean` | Run once (per element; a live listener once in all), then drop the binding. |
| `passive`, `capture`, `signal` | | As in `addEventListener`. An aborted `signal` drops the binding too. |

## The object form

Everything a string says, spelled out. `delegate: true` is `live`.

```js
listener.on({
  on: 'click',
  target: '[data-remove]',
  root: '#cart-drawer',
  delegate: true,
  options: { once: true },
  handler: (event, button) => removeItem(button.dataset.id),
})
```

| Option | Type | |
| --- | --- | --- |
| `on` | `string` | Event name, built-in or custom. |
| `handler` | `(event, element) => void` | `element` is the bound element or the delegated match. |
| `target` | selector, element, list, `window` or `document` | Leave out to reuse the elements saved under `key`. |
| `pick` | `'all' \| 'first' \| 'last'` | Default `'all'`. |
| `root` | selector or node | Where to search, and where a delegated listener sits. Default `document`. |
| `key` | `string` | Name for later `off`, `emit`, `replace`. |
| `delegate` | `boolean` | Live: one listener on `root`, matched on each event. |
| `options` | object | `debounce`, `throttle`, `once`, `passive`, `capture`, `signal`. |

## Methods

| Method | Does |
| --- | --- |
| `on(string, handler, options?)` / `on(object)` | Adds listeners. Returns a function that removes them. |
| `off('key')` / `off('key:event')` | Removes listeners saved under a key (`'key:keydown.escape'` or all of `'key:keydown'`). Returns how many. |
| `emit('key:event', detail?, index?)` | Dispatches a bubbling `CustomEvent` on the saved elements, or one of them. |
| `replace('key:event', handler, options?)` | Swaps the handler of saved listeners, and their options (timing too) if given. |
| `elements('key')` | The saved elements (current matches, for delegated listeners). |
| `keys()` / `clear()` | Keys in use / remove everything. |
