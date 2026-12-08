import { Listener, Setter, shopifyMoney } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

export const media: Demo = {
  html: `
    <div class="shop-header">
      <strong>Demo Store</strong>
      <nav class="shop-nav"><span>New</span><span>Bags</span><span>Sale</span></nav>
      <button class="burger" aria-label="Menu">☰</button>
    </div>
    <p class="demo-hint">Make the window narrower than 768px: the links become a menu button.</p>`,
  setup(root, log) {
    // #region media
    const setter = new Setter() // sm 576 · md 768 · lg 992 · xl 1200 · xxl 1400
    const nav = root.querySelector('.shop-nav')!
    const burger = root.querySelector('.burger')!

    const layout = (mobile: boolean) => {
      setter.display(nav, mobile ? 'hide' : 'show')
      setter.display(burger, mobile ? 'show' : 'hide')
      log(mobile ? 'mobile header' : 'desktop header')
    }
    layout(setter.matches('max:md'))

    // Runs only when the 768px line is crossed, not on every resize.
    const stop = setter.media('max:md', {
      watch: true,
      enter: () => layout(true),
      leave: () => layout(false),
    })
    // #endregion media
    return stop
  },
}

export const elements: Demo = {
  html: `
    <div class="variant">
      <div class="variant-image">👕</div>
      <div>
        <div class="product-name">Basic tee</div>
        <div class="price"></div>
        <div class="swatches">
          <button class="swatch" data-color="#2f5bea" data-price="1900" data-name="Blue">Blue</button>
          <button class="swatch" data-color="#9b2d24" data-price="2100" data-name="Red">Red</button>
          <button class="swatch" data-color="#3e3e3e" data-price="1900" data-name="Black" data-soldout>Black</button>
        </div>
        <button class="demo-btn buy">Add to cart</button>
        <div class="sold-out">Sold out in this color</div>
      </div>
    </div>`,
  setup(root, log) {
    // #region elements
    const setter = new Setter()
    const listener = new Listener()

    // "name: selector" finds the parts once and keeps them by name.
    setter.select('swatches: .swatch', { root })
    setter.select('soldOut: .sold-out', { root })
    setter.select('buy: .buy', { root })

    const choose = (swatch: Element) => {
      const data = (swatch as HTMLElement).dataset
      const soldOut = swatch.hasAttribute('data-soldout')

      setter.toggleClass('@swatches', 'is-selected', false)
      setter.toggleClass(swatch, 'is-selected', true)
      setter.style(root.querySelector('.variant'), { '--variant-color': data.color! })
      setter.text('.price', shopifyMoney(data.price!), { root })
      setter.display('@soldOut', soldOut ? 'show' : 'hide')
      setter.text('@buy', soldOut ? 'Sold out' : 'Add to cart')
      setter.attr('@buy', 'disabled', soldOut)
    }
    choose(setter.get('swatches')[0]!)

    listener.on({ on: 'click', target: '.swatch', root, handler: (event, swatch) => {
      choose(swatch)
      log(`picked ${swatch.textContent}`)
    } })
    // #endregion elements
    return () => listener.clear()
  },
}
