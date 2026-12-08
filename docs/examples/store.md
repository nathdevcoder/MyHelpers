# Demo store

One small store built with every module together: about 110 lines of setup for a grid that fades in, load more,
search, a wishlist and recently viewed that survive a reload, a cart that can't get out of order, a drawer that closes
with Escape or a click outside, a sale timer, and a dismissible announcement.

<script setup>
import { store } from '../demos/store'
</script>

<DemoFrame :demo="store" title="Demo Store: try everything, then reload the page" />

Things to try:

- **Add** quickly, several times: the count is always right.
- Open the cart, then click **+** fast: only the newest quantity is sent.
- Save a few **♡**, click some product names, then reload: the hearts and recently viewed are still there.
- **Load more**, then search: new products fade in and are searched too.
- Narrow the window below 768 px: **Add** now opens the cart.
- Close the announcement, then reload within a minute.

## Setup

One instance of each, and the shop's money format set once.

<<< @/demos/store.ts#setup{ts}

| | Used for |
| --- | --- |
| [Formatter](../api/formatter) | Prices, "Save %" badges, the sale timer |
| [Listener](../api/listener) | Clicks (`live`, for products added later), search (`debounce`), Escape |
| [Setter](../api/setter) | Saved cards, text, classes, attributes, show/hide, the phone breakpoint |
| [Observer](../api/observer) | Fade-in on scroll, `live` for "Load more" |
| [Keeper](../api/keeper) | Wishlist, recently viewed, sale end, the closed announcement |
| [TaskQueue](../api/task-queue) | Cart requests one at a time |

## Products, fade-in and load more

`setter.select('cards: .store-card')` saves the cards for search; `refresh('cards')` adds the new ones after
"Load more". The observer's `live` option watches new cards without being told.

<<< @/demos/store.ts#products{ts}

## Search

Runs once typing pauses, over the saved cards.

<<< @/demos/store.ts#search{ts}

## Wishlist and recently viewed

Both live in Keeper, so they survive a reload and sync between tabs. `subscribe` with `now: true` draws them once at
the start and again on every change; nothing else has to remember to redraw.

<<< @/demos/store.ts#wishlist{ts}

## Cart

Every request goes through the queue. The quantity changes at once on screen, and with a key per line only the newest
quantity is sent. The drawer is redrawn once the queue is idle.

<<< @/demos/store.ts#cart{ts}

## Drawer

<<< @/demos/store.ts#drawer{ts}

## Phone layout

Behaviour that CSS can't change: on a phone, the count is far away, so adding opens the cart.

<<< @/demos/store.ts#layout{ts}

## Announcement and sale timer

The sale end is kept, so the timer doesn't restart on every page. A closed announcement stays closed for a while.

<<< @/demos/store.ts#announcement{ts}
