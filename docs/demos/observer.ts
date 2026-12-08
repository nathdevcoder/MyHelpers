import { Listener, Observer, plural } from 'helpersmodule'
import type { Demo } from './types'

const goods = ['👜 Tote', '🧢 Cap', '🧦 Socks', '👕 Tee', '☕ Mug', '🖼️ Poster', '🎒 Backpack', '🧣 Scarf']

export const reveal: Demo = {
  html: `
    <div class="collection">
      ${goods.map((name) => `<div class="reveal">${name}</div>`).join('')}
    </div>`,
  setup(root, log) {
    // #region reveal
    const observer = new Observer()

    // Collection page: products fade in as the shopper scrolls to them.
    observer.observe({
      type: 'intersection',
      target: '.reveal',
      root,
      once: true, // stop watching a product after it first shows
      options: { root: root.querySelector('.collection'), threshold: 0.6 },
      callback: (entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-in')
        log(`${entry.target.textContent} came into view`)
      },
    })
    // #endregion reveal
    return () => observer.clear()
  },
}

export const cartCount: Demo = {
  html: `
    <div class="shop-header"><strong>Demo Store</strong><span class="count-badge">0 items</span></div>
    <ul class="drawer-lines watched-lines"></ul>
    <button class="demo-btn app-add">Another app adds an item</button>
    <button class="demo-btn app-remove">Removes one</button>`,
  setup(root, log) {
    // #region mutation
    const observer = new Observer()
    const listener = new Listener()
    const lines = root.querySelector('.watched-lines')!

    // The badge follows the cart, whoever changes it: your code, an app, a section re-render.
    observer.observe({
      type: 'mutation',
      target: lines,
      callback: () => {
        root.querySelector('.count-badge')!.textContent = plural(lines.children.length, 'item')
        log(`cart changed: ${plural(lines.children.length, 'item')}`)
      },
    })

    // These buttons only touch the list. They know nothing about the badge.
    listener.on('click .app-add', () => lines.insertAdjacentHTML('beforeend', '<li class="line">Gift wrap</li>'))
    listener.on('click .app-remove', () => lines.lastElementChild?.remove())
    // #endregion mutation
    return () => {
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
  setup(root) {
    // #region resize
    const observer = new Observer()

    // The card follows its own width, so it works in a sidebar or a full row.
    observer.observe('card:resize:first:.resizable', (entry) => {
      const width = Math.round(entry.contentRect.width)
      entry.target.classList.toggle('is-narrow', width < 280)
      entry.target.querySelector('[data-size]')!.textContent = `${width}px wide`
    })
    // #endregion resize
    return () => observer.clear()
  },
}
