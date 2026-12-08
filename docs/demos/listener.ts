import { Listener } from 'helpersmodule'
import type { Demo } from './types'

export const basic: Demo = {
  html: `
    <div class="demo-cards basic-cards"><div class="card">A</div><div class="card">B</div><div class="card">C</div></div>
    <button class="demo-btn basic-stop">Stop listening</button>`,
  setup(root, log) {
    // #region basic
    const listener = new Listener()

    // "name: event selector". Every match gets the listener.
    listener.on('cards: click .basic-cards .card', (event, card) => {
      card.classList.toggle('is-on')
      log(`clicked ${card.textContent}`)
    })

    // No name needed if you never remove it.
    listener.on('click .basic-stop', () => {
      listener.off('cards')
      log('cards stopped listening')
    })
    // #endregion basic
    return () => listener.clear()
  },
}

export const customEvents: Demo = {
  html: `
    <div class="demo-cards event-cards"><div class="card">A</div><div class="card">B</div><div class="card">C</div></div>
    <button class="demo-btn highlight-all">Highlight all</button>
    <button class="demo-btn highlight-second">Highlight only B</button>`,
  setup(root, log) {
    // #region custom-events
    const listener = new Listener()

    // Your own event name works like a built-in one.
    listener.on('cards: highlight .event-cards .card', (event, card) => {
      card.classList.toggle('is-on')
      log(`${card.textContent} got highlight from "${event.detail.from}"`)
    })

    listener.on('click .highlight-all', () => listener.emit('cards:highlight', { from: 'all' }))
    listener.on('click .highlight-second', () => listener.emit('cards:highlight', { from: 'one' }, 1))
    // #endregion custom-events
    return () => listener.clear()
  },
}

export const delegation: Demo = {
  html: `
    <ul class="demo-list delegated-list"><li class="row">Row 1</li><li class="row">Row 2</li></ul>
    <button class="demo-btn add-row">Add row</button>`,
  setup(root, log) {
    // #region delegation
    const listener = new Listener()

    // "delegate": one listener, so rows added later are covered too.
    listener.on(':click:delegate:.delegated-list .row', (event, row) => log(`clicked ${row.textContent}`))

    listener.on('click .add-row', () => {
      const list = document.querySelector('.delegated-list')!
      const row = document.createElement('li')
      row.className = 'row'
      row.textContent = `Row ${list.children.length + 1}`
      list.append(row)
      log(`added ${row.textContent}`)
    })
    // #endregion delegation
    return () => listener.clear()
  },
}
