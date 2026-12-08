import { Listener, Setter } from 'helpersmodule'
import type { Demo } from './types'

export const media: Demo = {
  html: `<p class="demo-big">Viewport: <strong data-viewport>…</strong></p><p class="demo-hint">Resize the window to watch it change.</p>`,
  setup(root, log) {
    // #region media
    const setter = new Setter() // sm 576 · md 768 · lg 992 · xl 1200 · xxl 1400
    const output = root.querySelector('[data-viewport]')!
    const names = ['xxl', 'xl', 'lg', 'md', 'sm'] as const

    const show = () => {
      const current = names.find((bp) => setter.matches({ min: bp })) ?? 'xs'
      output.textContent = `${current} (${window.innerWidth}px)`
    }
    show()

    // watch: true keeps reacting each time a breakpoint is crossed.
    const stops = names.map((bp) =>
      setter.media(`min:${bp}`, {
        watch: true,
        enter: () => (show(), log(`entered min:${bp}`)),
        leave: () => (show(), log(`left min:${bp}`)),
      }),
    )
    // #endregion media
    return () => stops.forEach((stop) => stop())
  },
}

export const elements: Demo = {
  html: `
    <div class="demo-box">Box</div>
    <button class="demo-btn" data-toggle>display: toggle</button>
    <button class="demo-btn" data-swap>swapClass</button>
    <button class="demo-btn" data-style>style</button>`,
  setup(root, log) {
    // #region elements
    const setter = new Setter()
    const listener = new Listener()

    // Select once and save under a key, then reuse with "box:_all".
    setter.select('.demo-box', { key: 'box', root })

    listener.on({ on: 'click', target: '[data-toggle]', root, handler: () => {
      setter.display('box:_all', 'toggle')
      log('display toggled')
    } })
    listener.on({ on: 'click', target: '[data-swap]', root, handler: () => {
      setter.swapClass('box:_all', 'is-off', 'is-on')
      log(`class is now "${setter.get('box')[0]!.className}"`)
    } })
    listener.on({ on: 'click', target: '[data-style]', root, handler: () => {
      const hue = Math.floor(Math.random() * 360)
      setter.style('box:_all', { '--box-color': `hsl(${hue} 70% 45%)`, borderRadius: `${hue % 24}px` })
      log(`style set: hue ${hue}`)
    } })
    // #endregion elements
    return () => listener.clear()
  },
}
