import { Observer } from 'helpersmodule'
import type { Demo } from './types'

export const reveal: Demo = {
  html: `
    <div class="demo-scroller">
      ${Array.from({ length: 10 }, (_, i) => `<div class="reveal">Card ${i + 1}</div>`).join('')}
    </div>`,
  setup(root, log) {
    // #region reveal
    const observer = new Observer()

    observer.observe({
      type: 'intersection',
      target: '.reveal',
      root,
      once: true, // stop watching a card after it first shows
      options: { root: root.querySelector('.demo-scroller'), threshold: 0.6 },
      callback: (entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-in')
        log(`${entry.target.textContent} revealed`)
      },
    })
    // #endregion reveal
    return () => observer.clear()
  },
}

export const resize: Demo = {
  html: `<div class="demo-resizable"><span data-size>drag the corner ↘</span></div>`,
  setup(root) {
    // #region resize
    const observer = new Observer()

    observer.observe('box:resize:first:.demo-resizable', (entry) => {
      const width = Math.round(entry.contentRect.width)
      entry.target.classList.toggle('is-narrow', width < 260)
      entry.target.querySelector('[data-size]')!.textContent = `${width}px ${width < 260 ? '(narrow)' : ''}`
    })
    // #endregion resize
    return () => observer.clear()
  },
}
