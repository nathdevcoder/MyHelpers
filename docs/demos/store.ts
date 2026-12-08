import { Formatter, Keeper, Listener, Observer, Setter, TaskQueue } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

type Product = { id: number; name: string; icon: string; price: number; compareAt?: number }
type CartState = { items: Array<{ id: number; quantity: number }>; item_count: number; total: number }

const catalog: Product[] = [
  { id: 1, name: 'Canvas tote', icon: '👜', price: 3900, compareAt: 4900 },
  { id: 2, name: 'Trucker cap', icon: '🧢', price: 2400 },
  { id: 3, name: 'Wool socks', icon: '🧦', price: 1200, compareAt: 1600 },
  { id: 4, name: 'Pocket tee', icon: '👕', price: 2800 },
  { id: 5, name: 'Travel mug', icon: '☕', price: 1800, compareAt: 2400 },
  { id: 6, name: 'Rain jacket', icon: '🧥', price: 8900 },
  { id: 7, name: 'Day backpack', icon: '🎒', price: 6400, compareAt: 7900 },
  { id: 8, name: 'Knit scarf', icon: '🧣', price: 3200 },
  { id: 9, name: 'Sunglasses', icon: '🕶️', price: 4500 },
  { id: 10, name: 'Wall poster', icon: '🖼️', price: 1500, compareAt: 2000 },
]
const product = (id: number) => catalog.find((p) => p.id === id)!
const idOf = (el: Element) => Number(el.closest('[data-id]')!.getAttribute('data-id'))
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A pretend Shopify cart API: answers take 250–700 ms, like a real network. */
function fakeCartApi() {
  const lines = new Map<number, number>()
  const answer = async (): Promise<CartState> => {
    const items = [...lines].map(([id, quantity]) => ({ id, quantity }))
    const state = {
      items,
      item_count: items.reduce((n, item) => n + item.quantity, 0),
      total: items.reduce((n, item) => n + item.quantity * product(item.id).price, 0),
    }
    await wait(250 + Math.random() * 450)
    return state
  }
  return {
    add(id: number) {
      lines.set(id, (lines.get(id) ?? 0) + 1)
      return answer()
    },
    change(id: number, quantity: number) {
      if (quantity > 0) lines.set(id, quantity)
      else lines.delete(id)
      return answer()
    },
  }
}

export const store: Demo = {
  html: `
    <div class="store">
      <div class="store-announce">Sale ends in <b class="store-timer">…</b> <button class="store-announce-close" aria-label="Close">✕</button></div>
      <header class="store-header">
        <strong>Demo Store</strong>
        <input class="store-search" type="search" placeholder="Search products" aria-label="Search">
        <button class="store-cart" aria-expanded="false">🛒 <span class="store-count">0</span></button>
      </header>
      <div class="store-grid"></div>
      <button class="demo-btn store-more">Load more</button>
      <div class="store-recent">Recently viewed: <span class="store-recent-list"></span></div>
      <aside class="store-drawer" aria-label="Cart">
        <div class="store-drawer-head"><strong>Your cart</strong><button class="store-close" aria-label="Close cart">✕</button></div>
        <ul class="store-lines"></ul>
        <div class="store-total-row">Total <b class="store-total">$0.00</b></div>
      </aside>
    </div>`,
  setup(root, log) {
    const api = fakeCartApi()

    // #region setup
    type Store = { wishlist: number[]; viewed: number[]; saleEnd: number; announceClosed: boolean }

    const f = Formatter.with({ moneyFormat: '${{amount}}', locale: 'en-US' })
    const listener = new Listener()
    const setter = new Setter()
    const observer = new Observer()
    const keeper = new Keeper<Store, 'wishlist' | 'viewed'>({ name: 'demo-store', defaults: { wishlist: [], viewed: [] } })
    const cart = new TaskQueue()
    // #endregion setup

    // #region products
    const card = (p: Product) => `
      <article class="store-card" data-id="${p.id}">
        <div class="store-image">${p.icon}${p.compareAt ? `<span class="store-badge">-${f.percentOff(p.compareAt, p.price)}</span>` : ''}</div>
        <button class="store-name">${p.name}</button>
        <div><b>${f.money(p.price)}</b> ${p.compareAt ? `<s>${f.money(p.compareAt)}</s>` : ''}</div>
        <div class="store-actions"><button class="demo-btn store-add">Add</button><button class="store-heart" aria-pressed="false">♡</button></div>
      </article>`
    const grid = root.querySelector('.store-grid')!
    grid.innerHTML = catalog.slice(0, 6).map(card).join('')
    setter.select('cards: .store-card') // saved, for search

    // Fade products in as they scroll into view; live covers the ones "Load more" adds.
    observer.observe('products: view .store-card', { once: true, enter: (el) => el.classList.add('is-in') }, {
      live: true,
      root: '.store-grid',
      threshold: 0.3,
    })

    listener.on('click .store-more', () => {
      grid.insertAdjacentHTML('beforeend', catalog.slice(6).map(card).join(''))
      setter.refresh('cards') // search now covers the new cards too
      setter.display('.store-more', 'hide')
      paintHearts(keeper.get('wishlist'))
      log('loaded 4 more products')
    })
    // #endregion products

    // #region search
    listener.on('input .store-search', (event, box) => {
      const query = (box as HTMLInputElement).value.trim().toLowerCase()
      setter.set('@cards', (el) => el.classList.toggle('is-hidden', !el.textContent!.toLowerCase().includes(query)))
      log(query ? `search "${query}"` : 'search cleared')
    }, { debounce: 250 })
    // #endregion search

    // #region wishlist
    function paintHearts(ids: number[]) {
      setter.set('.store-heart', (heart) => {
        const saved = ids.includes(idOf(heart))
        heart.textContent = saved ? '♥' : '♡'
        heart.setAttribute('aria-pressed', String(saved))
      })
    }
    keeper.subscribe('wishlist', paintHearts, { now: true })

    listener.on('click .store-heart', (event, heart) => {
      const id = idOf(heart)
      keeper.update('wishlist', (ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
    }, { live: true })

    keeper.subscribe('viewed', (ids) => {
      setter.text('.store-recent-list', ids.map((id) => product(id).icon).join(' ') || 'nothing yet')
    }, { now: true })

    listener.on('click .store-name', (event, name) => {
      keeper.add('viewed', idOf(name), { max: 4 })
      log(`viewed ${name.textContent}`)
    }, { live: true })
    // #endregion wishlist

    // #region cart
    let latest: CartState = { items: [], item_count: 0, total: 0 }

    function renderCart() {
      setter.text('.store-count', latest.item_count).text('.store-total', f.money(latest.total))
      root.querySelector('.store-lines')!.innerHTML = latest.items.map(({ id, quantity }) => `
        <li class="store-line" data-id="${id}">
          <span>${product(id).icon} ${product(id).name}</span>
          <span class="stepper"><button class="demo-btn store-minus" aria-label="Fewer">−</button><b>${quantity}</b><button class="demo-btn store-plus" aria-label="More">+</button></span>
        </li>`).join('') || '<li class="demo-hint">Your cart is empty.</li>'
    }
    renderCart()

    // Requests go one at a time; the cart is drawn once the burst is over.
    function send(request: () => Promise<CartState>, key?: string) {
      cart.add(request, { key }).then((state) => (latest = state))
      cart.idle().then(renderCart)
    }

    listener.on('click .store-add', (event, button) => {
      const id = idOf(button)
      send(() => api.add(id))
      log(`adding ${product(id).name}`)
      if (phone) openDrawer(true)
    }, { live: true })

    listener.on('click .store-plus, .store-minus', (event, button) => {
      const id = idOf(button)
      const shown = button.parentElement!.querySelector('b')!
      const quantity = Math.max(0, Number(shown.textContent) + (button.classList.contains('store-plus') ? 1 : -1))
      shown.textContent = String(quantity) // at once; the server catches up
      send(() => api.change(id, quantity), `line-${id}`) // only the newest quantity is sent
    }, { live: true })
    // #endregion cart

    // #region drawer
    function openDrawer(open: boolean) {
      setter.toggleClass('.store-drawer', 'is-open', open).attr('.store-cart', 'aria-expanded', open)
    }
    listener.on('click .store-cart', () => openDrawer(true))
    listener.on('click .store-close', () => openDrawer(false))
    listener.on('keydown.escape document', () => openDrawer(false))
    listener.on('click document', (event) => {
      const target = event.target as Element
      if (!target.closest('.store-drawer, .store-cart, .store-add')) openDrawer(false)
    })
    // #endregion drawer

    // #region layout
    let phone = false
    const stopMedia = setter.media({ max: 'md' }, {
      enter: () => ((phone = true), log('phone width: "Add" opens the cart')),
      leave: () => ((phone = false), log('wider screen: "Add" only updates the count')),
      watch: true,
    })
    // #endregion layout

    // #region announcement
    if (!keeper.has('saleEnd')) keeper.keep('saleEnd', Date.now() + 2.5 * 3_600_000, { expires: '3h' })
    if (keeper.has('announceClosed')) setter.display('.store-announce', 'hide')

    const tick = () => setter.text('.store-timer', f.countdown(keeper.get('saleEnd') ?? Date.now()).text)
    tick()
    const timer = setInterval(tick, 1000)

    listener.on('click .store-announce-close', () => {
      keeper.keep('announceClosed', true, { expires: '1m' }) // a day in a real shop
      setter.display('.store-announce', 'hide')
      log('announcement hidden for 1 minute')
    })
    // #endregion announcement

    return () => {
      clearInterval(timer)
      stopMedia()
      cart.clear()
      listener.clear()
      observer.clear()
      keeper.destroy()
    }
  },
}
