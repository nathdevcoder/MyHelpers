import { Listener } from 'helpersmodule'
import type { Demo } from './types'

export const delegation: Demo = {
  html: `
    <ul class="demo-list"><li class="row">Row 1</li><li class="row">Row 2</li></ul>
    <button class="demo-btn" data-add>Add row</button>`,
  setup(root, log) {
    // #region delegation
    const listener = new Listener()

    // One listener on the list: rows added later are covered too.
    listener.on({
      on: 'click',
      target: '.row',
      delegate: true,
      root: root.querySelector('ul'),
      handler: (event, row) => log(`clicked ${row.textContent}`),
    })

    // The same thing as an instruction string: key:event:pick:selector
    listener.on(':click:first:[data-add]', () => {
      const row = document.createElement('li')
      row.className = 'row'
      row.textContent = `Row ${root.querySelectorAll('.row').length + 1}`
      root.querySelector('ul')!.append(row)
      log(`added ${row.textContent}`)
    })
    // #endregion delegation
    return () => listener.clear()
  },
}

export const customEvents: Demo = {
  html: `
    <div class="demo-cards"><div class="card">A</div><div class="card">B</div><div class="card">C</div></div>
    <button class="demo-btn" data-all>Highlight all</button>
    <button class="demo-btn" data-second>Highlight only B</button>
    <button class="demo-btn" data-off>Stop listening</button>`,
  setup(root, log) {
    // #region custom-events
    const listener = new Listener()

    // Save the cards under the key "cards" and listen for a custom event.
    listener.on({
      key: 'cards',
      on: 'highlight',
      target: '.card',
      root,
      handler: (event, card) => {
        card.classList.toggle('is-on')
        log(`${card.textContent} got highlight, detail: ${JSON.stringify(event.detail)}`)
      },
    })

    listener.on({ on: 'click', target: '[data-all]', root, handler: () => listener.emit('cards:highlight', { from: 'all' }) })
    listener.on({ on: 'click', target: '[data-second]', root, handler: () => listener.emit('cards:highlight', { from: 'one' }, 1) })
    listener.on({ on: 'click', target: '[data-off]', root, handler: () => log(`removed ${listener.off('cards')} listener(s)`) })
    // #endregion custom-events
    return () => listener.clear()
  },
}
