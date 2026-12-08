import { Listener } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

const product = (icon: string, name: string) => `
  <div class="product" data-name="${name}">
    <div class="product-image">${icon}</div>
    <div class="product-name">${name}</div>
    <button class="heart" aria-label="Save ${name}">♡</button>
  </div>`

export const basic: Demo = {
  html: `
    <div class="shop-grid wishlist-grid">${product('👜', 'Tote')}${product('🧢', 'Cap')}${product('🧦', 'Socks')}</div>
    <button class="demo-btn lock-wishlist">Lock wishlist</button>`,
  setup(root, log) {
    // #region basic
    const listener = new Listener()

    // Wishlist hearts: "name: event selector"
    listener.on('hearts: click .wishlist-grid .heart', (event, heart) => {
      const saved = heart.classList.toggle('is-saved')
      heart.textContent = saved ? '♥' : '♡'
      log(`${heart.closest('.product')!.getAttribute('data-name')} ${saved ? 'saved' : 'removed'}`)
    })

    // Stop all the hearts at once, by name.
    listener.on('click .lock-wishlist', () => {
      listener.off('hearts')
      log('wishlist locked: hearts no longer respond')
    })
    // #endregion basic
    return () => listener.clear()
  },
}

export const customEvents: Demo = {
  html: `
    <div class="shop-header"><strong>Demo Store</strong><span class="cart-count">🛒 <b>0</b></span></div>
    <div class="shop-grid add-grid">
      <button class="demo-btn add-to-cart" data-name="Tote">Add Tote</button>
      <button class="demo-btn add-to-cart" data-name="Cap">Add Cap</button>
    </div>
    <p class="demo-hint cart-message">Your cart is empty.</p>`,
  setup(root, log) {
    // #region custom-events
    const listener = new Listener()
    const items: string[] = []

    // Two parts of the page react to the same "update" event.
    listener.on('cart: update .cart-count', (event, badge) => {
      badge.querySelector('b')!.textContent = String(event.detail.items.length)
    })
    listener.on('message: update .cart-message', (event, message) => {
      message.textContent = `In your cart: ${event.detail.items.join(', ')}`
    })

    // The buttons only announce the change.
    listener.on('click .add-to-cart', (event, button) => {
      items.push(button.getAttribute('data-name')!)
      listener.emit('cart:update', { items })
      listener.emit('message:update', { items })
      log(`emitted update with ${items.length} item(s)`)
    })
    // #endregion custom-events
    return () => listener.clear()
  },
}

const line = (name: string) => `<li class="line"><span>${name}</span><button class="remove">Remove</button></li>`

export const delegation: Demo = {
  html: `
    <div class="drawer">
      <div class="drawer-title">Your cart</div>
      <ul class="drawer-lines">${line('Tote')}${line('Cap')}</ul>
    </div>
    <button class="demo-btn rerender">Add item (re-renders the drawer)</button>`,
  setup(root, log) {
    // #region delegation
    const listener = new Listener()
    const items = ['Tote', 'Cap']
    const extras = ['Socks', 'Mug', 'Poster', 'Scarf', 'Beanie']
    const render = () => {
      // New HTML, like a Shopify section re-render: the old buttons are gone.
      document.querySelector('.drawer-lines')!.innerHTML = items
        .map((name) => `<li class="line"><span>${name}</span><button class="remove">Remove</button></li>`)
        .join('')
    }

    // live: one listener that also covers buttons added later, so it survives every re-render.
    listener.on('click .drawer-lines .remove', (event, button) => {
      const name = button.previousElementSibling!.textContent!
      items.splice(items.indexOf(name), 1)
      render()
      log(`removed ${name}`)
    }, { live: true })

    listener.on('click .rerender', () => {
      const name = extras.shift()
      if (!name) return log('nothing left to add: press Reset')
      items.push(name)
      render()
      log(`added ${name}, drawer re-rendered`)
    })
    // #endregion delegation
    return () => listener.clear()
  },
}

const catalog = ['Tote bag', 'Trucker cap', 'Travel mug', 'Tee', 'Wool socks', 'Wall poster', 'Weekend backpack']

export const search: Demo = {
  html: `
    <input class="search-box" type="search" placeholder="Search the store: try t or w" aria-label="Search">
    <ul class="search-results"></ul>
    <p class="demo-hint search-stats">Keystrokes: 0 · searches: 0</p>`,
  setup(root, log) {
    let keystrokes = 0
    let searches = 0
    const stats = () => (root.querySelector('.search-stats')!.textContent = `Keystrokes: ${keystrokes} · searches: ${searches}`)
    const counter = new Listener()
    counter.on('input .search-box', () => (keystrokes++, stats()))

    // #region debounce
    const listener = new Listener()

    // Predictive search: ask the server once typing pauses, not on every key.
    listener.on('input .search-box', (event, box) => {
      const query = (box as HTMLInputElement).value.trim().toLowerCase()
      const found = query ? catalog.filter((name) => name.toLowerCase().includes(query)) : []
      root.querySelector('.search-results')!.innerHTML = found.map((name) => `<li>${name}</li>`).join('')
      searches++
      log(`searched "${query}": ${found.length} result(s)`)
    }, { debounce: 300 })
    // #endregion debounce

    const stopStats = listener.on('input .search-box', stats, { debounce: 300 })
    return () => {
      stopStats()
      listener.clear()
      counter.clear()
    }
  },
}

export const drawerKeys: Demo = {
  html: `
    <button class="demo-btn open-drawer">Open cart</button>
    <div class="drawer side-drawer" hidden>
      <div class="drawer-title">Your cart</div>
      <p class="demo-hint">Press Escape, or click anywhere outside, to close.</p>
    </div>`,
  setup(root, log) {
    // #region keys
    const listener = new Listener()
    const drawer = root.querySelector<HTMLElement>('.side-drawer')!
    const close = (how: string) => {
      if (drawer.hidden) return
      drawer.hidden = true
      log(`closed by ${how}`)
    }

    listener.on('click .open-drawer', () => {
      drawer.hidden = false
      log('opened')
    })
    // Only Escape: no "if (event.key === 'Escape')" to write.
    listener.on('keydown.escape document', () => close('Escape'))
    // "document" and "window" are listened to by name.
    listener.on('click document', (event) => {
      const target = event.target as Element
      if (!target.closest('.side-drawer, .open-drawer')) close('a click outside')
    })
    // #endregion keys
    return () => listener.clear()
  },
}

export const backToTop: Demo = {
  html: `
    <p>Scroll this page up and down.</p>
    <p class="demo-hint scroll-stats">Scroll events: 0 · handler runs: 0</p>
    <button class="demo-btn back-to-top" hidden>↑ Back to top</button>`,
  setup(root) {
    let events = 0
    let runs = 0
    const stats = () => (root.querySelector('.scroll-stats')!.textContent = `Scroll events: ${events} · handler runs: ${runs}`)
    const counter = new Listener()
    counter.on('scroll window', () => (events++, stats()))

    // #region throttle
    const listener = new Listener()
    const button = root.querySelector<HTMLElement>('.back-to-top')!

    // Scroll fires dozens of times a second. Throttle: at most every 200 ms, plus once at the end.
    listener.on('scroll window', () => {
      button.hidden = window.scrollY < 400
      runs++
    }, { throttle: 200 })
    listener.on('click .back-to-top', () => window.scrollTo({ top: 0, behavior: 'smooth' }))
    // #endregion throttle

    const stopStats = listener.on('scroll window', stats, { throttle: 200 })
    return () => {
      stopStats()
      listener.clear()
      counter.clear()
    }
  },
}
