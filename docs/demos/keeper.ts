import { Keeper, Listener } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

const products = [
  { id: 1, name: 'Tote', icon: '👜' },
  { id: 2, name: 'Cap', icon: '🧢' },
  { id: 3, name: 'Socks', icon: '🧦' },
  { id: 4, name: 'Tee', icon: '👕' },
  { id: 5, name: 'Mug', icon: '☕' },
  { id: 6, name: 'Scarf', icon: '🧣' },
]

export const recentlyViewed: Demo = {
  html: `
    <div class="shop-grid">${products
      .map((p) => `<button class="product view-product" data-id="${p.id}"><div class="product-image">${p.icon}</div><div class="product-name">${p.name}</div></button>`)
      .join('')}</div>
    <div class="recent"><strong>Recently viewed</strong> <span class="recent-list"></span></div>
    <button class="demo-btn forget">Forget them</button>`,
  setup(root, log) {
    const listener = new Listener()
    // #region recently-viewed
    const keeper = new Keeper({ name: 'demo-shop', defaults: { viewed: [] as number[] } })

    // Render now, and again whenever the list changes (in this tab or another one).
    keeper.subscribe('viewed', (ids) => {
      const names = ids.map((id) => products.find((p) => p.id === id)?.icon).join(' ')
      root.querySelector('.recent-list')!.textContent = names || 'nothing yet'
    }, { now: true })

    // On a product page: newest first, no duplicates, at most 4.
    listener.on('click .view-product', (event, card) => {
      const id = Number(card.getAttribute('data-id'))
      keeper.add('viewed', id, { max: 4 })
      log(`viewed ${products.find((p) => p.id === id)!.name}: kept ${keeper.get('viewed').length} of 4`)
    })
    // #endregion recently-viewed
    listener.on('click .forget', () => {
      keeper.remove('viewed')
      log('forgotten: back to the default, an empty list')
    })
    return () => {
      listener.clear()
      keeper.destroy()
    }
  },
}

export const popupOnce: Demo = {
  html: `
    <div class="newsletter" hidden>
      <strong>Get 10% off your first order</strong>
      <p class="demo-hint">Join the newsletter.</p>
      <button class="demo-btn no-thanks">No thanks</button>
    </div>
    <p class="demo-hint popup-status"></p>
    <button class="demo-btn visit">Visit the page again</button>`,
  setup(root, log) {
    const listener = new Listener()
    const popup = root.querySelector<HTMLElement>('.newsletter')!
    const status = root.querySelector('.popup-status')!
    // #region popup-once
    const keeper = new Keeper({ name: 'demo-shop' })

    function onPageLoad() {
      popup.hidden = keeper.has('popupSeen')
      status.textContent = popup.hidden ? 'Dismissed recently, so not shown.' : ''
    }

    listener.on('click .no-thanks', () => {
      // In a real shop: '7d'. One minute here, so you can watch it come back.
      keeper.keep('popupSeen', true, { expires: '1m' })
      popup.hidden = true
      log('dismissed: hidden for 1 minute')
    })
    // #endregion popup-once
    listener.on('click .visit', () => {
      onPageLoad()
      log(popup.hidden ? 'page visited: popup stays hidden' : 'page visited: popup shown')
    })
    onPageLoad()
    return () => {
      listener.clear()
      keeper.destroy()
    }
  },
}

export const cartNote: Demo = {
  html: `
    <label class="note-label">Cart note <input class="note-input" placeholder="Gift wrap, please"></label>
    <div class="shop-header note-header"><strong>Header</strong><span class="note-preview"></span></div>`,
  setup(root, log) {
    const listener = new Listener()
    // #region cart-note
    // Two separate scripts on one page, such as a cart section and the header, each with its own Keeper.
    const cart = new Keeper<{ note: string }, 'note'>({ name: 'demo-shop', defaults: { note: '' } })
    const header = new Keeper<{ note: string }, 'note'>({ name: 'demo-shop', defaults: { note: '' } })

    listener.on('input .note-input', (event, input) => {
      cart.keep('note', (input as HTMLInputElement).value)
    }, { debounce: 200 })

    // The header hears every change: from the cart script, and from other tabs.
    header.subscribe('note', (note) => {
      root.querySelector('.note-preview')!.textContent = note ? `📝 ${note}` : 'no note'
      log(`header: note is now "${note}"`)
    }, { now: true })
    // #endregion cart-note
    root.querySelector<HTMLInputElement>('.note-input')!.value = cart.get('note')
    return () => {
      listener.clear()
      cart.destroy()
      header.destroy()
    }
  },
}
