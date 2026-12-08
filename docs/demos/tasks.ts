import { Listener, TaskQueue, plural } from '@nathdevcoder/myhelpers'
import type { Demo } from './types'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A pretend /cart/add.js: the server counts in arrival order, but answers take different times. */
function fakeCartServer() {
  let items = 0
  const delays = [900, 300, 600]
  let call = 0
  return {
    get items() {
      return items
    },
    async add(): Promise<{ item_count: number }> {
      items++
      const answer = { item_count: items }
      await wait(delays[call++ % delays.length]!)
      return answer
    },
  }
}

export const cartOrder: Demo = {
  html: `
    <div class="race">
      <div class="race-side">
        <strong>Without a queue</strong>
        <div class="shop-header"><span>Cart</span><span class="count-badge plain-badge">0 items</span></div>
        <button class="demo-btn add-plain">Add 3 quickly</button>
      </div>
      <div class="race-side">
        <strong>With TaskQueue</strong>
        <div class="shop-header"><span>Cart</span><span class="count-badge queued-badge">0 items</span></div>
        <button class="demo-btn add-queued">Add 3 quickly</button>
      </div>
    </div>`,
  setup(root, log) {
    const listener = new Listener()
    const plainServer = fakeCartServer()
    const plainBadge = root.querySelector('.plain-badge')!
    listener.on('click .add-plain', () => {
      for (let i = 0; i < 3; i++) {
        plainServer.add().then((cart) => {
          plainBadge.textContent = plural(cart.item_count, 'item')
          log(`without: an answer says ${cart.item_count}`)
        })
      }
    })
    const server = fakeCartServer()

    // #region cart-order
    const cart = new TaskQueue()
    const badge = root.querySelector('.queued-badge')!

    // Each request starts after the one before it has answered, so answers can't arrive out of order.
    listener.on('click .add-queued', () => {
      for (let i = 0; i < 3; i++) {
        cart.add(() => server.add()).then((state) => {
          badge.textContent = plural(state.item_count, 'item')
          log(`with queue: the answer says ${state.item_count}`)
        })
      }
      cart.idle().then(() => log('queue idle: everything is in, render the drawer once'))
    })
    // #endregion cart-order
    return () => {
      cart.clear()
      listener.clear()
    }
  },
}

export const quantity: Demo = {
  html: `
    <div class="line qty-line"><span>Day backpack</span>
      <span class="stepper"><button class="demo-btn qty-minus" aria-label="Fewer">−</button><b class="qty">1</b><button class="demo-btn qty-plus" aria-label="More">+</button></span>
    </div>
    <p class="demo-hint qty-stats">Clicks: 0 · requests sent: 0</p>`,
  setup(root, log) {
    const listener = new Listener()
    let clicks = 0
    let sent = 0
    const stats = () => (root.querySelector('.qty-stats')!.textContent = `Clicks: ${clicks} · requests sent: ${sent}`)
    const changeOnServer = async (quantity: number) => {
      sent++
      stats()
      await wait(600)
      return quantity
    }

    // #region quantity
    const cart = new TaskQueue()
    let quantity = 1

    listener.on('click .qty-plus, .qty-minus', (event, button) => {
      quantity = Math.max(0, quantity + (button.classList.contains('qty-plus') ? 1 : -1))
      root.querySelector('.qty')!.textContent = String(quantity)
      clicks++
      // Same key: a change still waiting is replaced, so only the latest quantity is sent.
      cart.add(() => changeOnServer(quantity), { key: 'line-1' })
        .then((saved) => log(`server saved quantity ${saved}`))
    })
    // #endregion quantity
    return () => {
      cart.clear()
      listener.clear()
    }
  },
}
