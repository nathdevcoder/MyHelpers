# Listener

Event listeners in one line, which you can remove by name.

```js
import { Listener } from 'helpersmodule'
const listener = new Listener()
```

<script setup>
import { basic, customEvents, delegation } from '../demos/listener'
</script>

## Basic use

```js
listener.on('click .card', toggle)           // every .card
listener.on('cards: click .card', toggle)    // saved as "cards"
```

<DemoFrame :demo="basic" title="Click the cards, then stop listening" />

<<< @/demos/listener.ts#basic{ts}

The handler gets `(event, element)`, where `element` is the one the listener belongs to.

## The string forms

| String | Means |
| --- | --- |
| `'click .card'` | Every `.card` |
| `'cards: click .card'` | Every `.card`, saved as `cards` |
| `'cards:click:first:.card'` | Only one: `first`, `last` or `all` |
| `':click:delegate:.card'` | [Delegated](#delegation) |
| `'cards:dblclick'` | Another event on the elements already saved as `cards` |

In `'cards: click .card'` the space after the colon matters. Everything after the event is the selector, so
`'click #cart li:not(.sold-out)'` works.

## Custom events

Name a group, then `emit` to all of it, or to one element by its position.

<DemoFrame :demo="customEvents" title="Emit to all cards, or only one" />

<<< @/demos/listener.ts#custom-events{ts}

## Delegation

Use this when content is added or re-rendered later: Shopify sections, cart drawer items, infinite scroll.
Instead of binding each element, there is one listener that checks what was clicked.

<DemoFrame :demo="delegation" title="Click a row, then add one and click it" />

<<< @/demos/listener.ts#delegation{ts}

## When you need more

The object form says what a string can't: a `root` to search in, or native listener options.

```js
listener.on({
  on: 'click',
  target: '[data-remove]',
  root: '#cart-drawer',
  delegate: true,
  handler: (event, button) => removeItem(button.dataset.id),
})
```

| Option | Type | |
| --- | --- | --- |
| `on` | `string` | Event name, built-in or custom. |
| `handler` | `(event, element) => void` | `element` is the bound element or the delegated match. |
| `target` | selector, element or list | Leave out to reuse the elements saved under `key`. |
| `pick` | `'all' \| 'first' \| 'last'` | Default `'all'`. |
| `root` | selector or node | Where to search, and where a delegated listener sits. Default `document`. |
| `key` | `string` | Name for later `off`, `emit`, `replace`. |
| `delegate` | `boolean` | One listener on `root`, matched on each event. |
| `options` | `AddEventListenerOptions` | `once`, `passive`, `capture`, `signal`. |

## Methods

| Method | Does |
| --- | --- |
| `on(string, handler, options?)` / `on(object)` | Adds listeners. Returns a function that removes them. |
| `off('key')` / `off('key:event')` | Removes listeners saved under a key. Returns how many. |
| `emit('key:event', detail?, index?)` | Dispatches a bubbling `CustomEvent` on the saved elements, or one of them. |
| `replace('key:event', handler, options?)` | Swaps the handler of saved listeners. |
| `elements('key')` | The saved elements (current matches, for delegated listeners). |
| `keys()` / `clear()` | Keys in use / remove everything. |
