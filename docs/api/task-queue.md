# TaskQueue

Runs async tasks in order, one at a time. In a shop: cart requests.

```js
import { TaskQueue } from '@nathdevcoder/myhelpers'
const cart = new TaskQueue()
```

<script setup>
import { cartOrder, quantity } from '../demos/tasks'
</script>

## Why

When a shopper clicks "Add to cart" quickly, or changes quantities fast, requests to `/cart/add.js` and
`/cart/change.js` run at the same time. Their answers can arrive out of order, so the cart shows an older state, and
Shopify may reject requests that change the cart at once. A queue starts each request after the previous one has
answered.

<DemoFrame :demo="cartOrder" title="Three fast adds: the answers take 900, 300 and 600 ms" />

<<< @/demos/tasks.ts#cart-order{ts}

Without the queue, the last answer to arrive is the slowest one, from the first click, so the badge ends on "1 item"
while the cart holds 3.

## Only the latest quantity

With a `key`, a task still waiting is replaced by a newer one with the same key. Clicking + five times sends the
first change, then only the newest quantity, and every caller gets that result.

<DemoFrame :demo="quantity" title="Quantity stepper: click + quickly" />

<<< @/demos/tasks.ts#quantity{ts}

## Methods

| | |
| --- | --- |
| `new TaskQueue({ concurrency })` | How many tasks run at once. Default `1`. |
| `add(task, { key })` | Adds a task (a function returning a value or a promise). Returns a promise for its result. |
| `idle()` | Resolves when nothing is waiting or running: render the cart once after a burst. |
| `clear()` | Drops tasks that haven't started (they reject with an `AbortError`). Returns how many. |
| `size` / `running` | Tasks waiting / running now. |

A task that fails rejects its own promise; the tasks after it still run. Handle the error where you `add`:

```js
cart.add(() => addToCart(variantId)).catch(() => showError('Could not add that item'))
```
