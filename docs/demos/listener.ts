import { Listener } from 'helpersmodule'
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

    // Delegated, so it still works after every re-render.
    listener.on(':click:delegate:.drawer-lines .remove', (event, button) => {
      const name = button.previousElementSibling!.textContent!
      items.splice(items.indexOf(name), 1)
      render()
      log(`removed ${name}`)
    })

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
