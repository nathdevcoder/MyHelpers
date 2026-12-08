import { Listener, Observer, plural } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

const goods = ['👜 Tote', '🧢 Cap', '🧦 Socks', '👕 Tee', '☕ Mug', '🖼️ Poster', '🎒 Backpack', '🧣 Scarf']
const tile = (name: string) => `<div class="reveal">${name}</div>`

export const reveal: Demo = {
  html: `<div class="collection reveal-grid">${goods.map(tile).join('')}</div>`,
  setup(root, log) {
    // #region reveal
    const observer = new Observer()

    // Collection page: products fade in as the shopper scrolls to them.
    observer.observe('reveal: view .reveal-grid .reveal', {
      once: true, // a product that has shown stays shown
      enter: (product) => {
        product.classList.add('is-in')
        log(`${product.textContent} came into view`)
      },
    }, { root: '.reveal-grid', threshold: 0.6 })
    // #endregion reveal
    return () => observer.clear()
  },
}

export const loadMore: Demo = {
  html: `
    <div class="collection more-grid">${goods.slice(0, 4).map(tile).join('')}</div>
    <button class="demo-btn load-more">Load more</button>`,
  setup(root, log) {
    // #region load-more
    const observer = new Observer()
    const listener = new Listener()
    let page = 1

    // live: products added later are watched too. No refresh call after "Load more".
    observer.observe('products: view .more-grid .reveal', {
      once: true,
      enter: (product) => {
        product.classList.add('is-in')
        log(`${product.textContent} came into view`)
      },
    }, { live: true, root: '.more-grid', threshold: 0.6 })

    // The button only adds products. It knows nothing about the observer.
    listener.on('click .load-more', () => {
      page++
      const next = goods.slice(4).map((name) => tile(`${name} ${page}`)).join('')
      document.querySelector('.more-grid')!.insertAdjacentHTML('beforeend', next)
    })
    // #endregion load-more
    return () => {
      observer.clear()
      listener.clear()
    }
  },
}

export const cartCount: Demo = {
  html: `
    <div class="shop-header"><strong>Demo Store</strong><span class="count-badge">0 items</span></div>
    <ul class="drawer-lines watched-lines"></ul>
    <button class="demo-btn app-add">An app adds an item</button>
    <button class="demo-btn app-add-three">Adds 3 at once</button>
    <button class="demo-btn app-remove">Removes one</button>`,
  setup(root, log) {
    // #region mutation
    const observer = new Observer()
    const listener = new Listener()
    const lines = root.querySelector('.watched-lines')!

    // The badge follows the cart, whoever changes it: your code, an app, a section re-render.
    // batch: one update per burst of changes, not one per change.
    observer.observe('cart: mutation .watched-lines', {
      batch: true,
      callback: (records) => {
        root.querySelector('.count-badge')!.textContent = plural(lines.children.length, 'item')
        log(`badge updated once for ${plural(records.length, 'change')}`)
      },
    })

    // These buttons only touch the list. They know nothing about the badge.
    const addLine = () => lines.insertAdjacentHTML('beforeend', '<li class="line">Gift wrap</li>')
    listener.on('click .app-add', addLine)
    listener.on('click .app-add-three', () => [1, 2, 3].forEach(addLine))
    listener.on('click .app-remove', () => lines.lastElementChild?.remove())
    // #endregion mutation
    return () => {
      observer.clear()
      listener.clear()
    }
  },
}

export const lateApp: Demo = {
  html: `
    <div class="product-name">Day backpack</div>
    <div class="app-slot"><span class="demo-hint">The review app has not loaded yet.</span></div>
    <button class="demo-btn reload">Reload the page</button>
    <button class="demo-btn reload-broken">Reload, app is down</button>`,
  setup(root, log) {
    const listener = new Listener()
    const slot = root.querySelector('.app-slot')!
    let appTimer: ReturnType<typeof setTimeout> | undefined
    // Pretend to be a review app that adds its widget whenever it is ready (or never).
    const fakeApp = (works: boolean) => {
      clearTimeout(appTimer)
      slot.innerHTML = '<span class="demo-hint">Loading…</span>'
      if (works) appTimer = setTimeout(() => (slot.innerHTML = '<div class="review-widget">★★★★☆ 128 reviews</div>'), 1200)
    }

    // #region wait-for
    const observer = new Observer()

    // Apps add their widgets late. Style the widget once it shows up, without polling.
    async function styleReviews() {
      const widget = await observer.waitFor('.review-widget', { timeout: 3000 })
      if (widget) {
        widget.classList.add('is-styled')
        log('review widget found and styled')
      } else {
        log('no review widget after 3 seconds: the app did not load')
      }
    }
    // #endregion wait-for

    listener.on('click .reload', () => { fakeApp(true); styleReviews() })
    listener.on('click .reload-broken', () => { fakeApp(false); styleReviews() })
    return () => {
      clearTimeout(appTimer)
      observer.clear()
      listener.clear()
    }
  },
}

export const resize: Demo = {
  html: `
    <div class="resizable">
      <div class="wide-card">
        <div class="product-image">🎒</div>
        <div><div class="product-name">Day backpack</div><div class="demo-hint" data-size></div></div>
      </div>
    </div>`,
  setup() {
    // #region resize
    const observer = new Observer()

    // The card follows its own width, so it works in a sidebar or a full row.
    observer.observe('card: resize .resizable', (entry) => {
      const width = Math.round(entry.contentRect.width)
      entry.target.classList.toggle('is-narrow', width < 280)
      entry.target.querySelector('[data-size]')!.textContent = `${width}px wide`
    })
    // #endregion resize
    return () => observer.clear()
  },
}
