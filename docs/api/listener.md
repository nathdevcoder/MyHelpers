# Listener

Add, remove and emit DOM events, grouped under keys.

```js
import { Listener } from 'helpersmodule'
const listener = new Listener()
```

## Delegation

With `delegate: true` there is one listener on `root`, and the selector is matched when the event fires.
Elements added later are covered: re-rendered Shopify sections, cart drawer items, infinite scroll.

<script setup>
import { delegation, customEvents } from '../demos/listener'
</script>

<DemoFrame :demo="delegation" title="Click a row, then add one and click it" />

<<< @/demos/listener.ts#delegation{ts}

::: tip Non-bubbling events
Delegated `focus`, `blur`, `mouseenter`, `mouseleave` and friends are listened to in the capture phase automatically,
so they work too.
:::

## Keys and custom events

Give listeners a `key` and you can `emit` to the saved elements, `replace` the handler, or remove them all with `off`.

<DemoFrame :demo="customEvents" title="Emit a custom event to all cards, or one" />

<<< @/demos/listener.ts#custom-events{ts}

## API

| Method | Does |
| --- | --- |
| `on(options)` / `on(instruction, handler, options?)` | Adds listeners. Returns a function that removes them. |
| `off('key')` / `off('key:event')` | Removes listeners saved under a key. Returns how many. |
| `emit('key:event', detail?, index?)` | Dispatches a bubbling `CustomEvent` on the saved elements, or one of them. |
| `replace('key:event', handler, options?)` | Swaps the handler of saved listeners. |
| `elements('key')` | The saved elements (current matches, for delegated listeners). |
| `keys()` / `clear()` | Keys in use / remove everything. |

### Options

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
