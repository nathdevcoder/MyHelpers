import { Setter } from '../src/setter/Setter'
import { InstructionError } from '../src/internal/instruction'

let setter: Setter

beforeEach(() => {
  document.body.innerHTML = `
    <div class="test">1</div><div class="test">2</div><div class="test">3</div>
    <div class="wrap"><div class="test">4</div><div class="test">5</div></div>
    <div class="test">6</div>
    <style>.hidden-by-css { display: none }</style>
    <p class="hidden-by-css">x</p>`
  setter = new Setter()
})

const texts = (els: Element[]) => els.map((el) => el.textContent)

describe('select and saved elements', () => {
  it('selects all six and saves them under a key (v1 instruction)', () => {
    setter.set('test:all:.test', (el) => el.setAttribute('data-set', 'getme'))
    const saved = setter.select('test:_all')
    expect(saved).toHaveLength(6)
    saved.forEach((el) => expect(el.getAttribute('data-set')).toBe('getme'))
  })

  it('reads the first and last saved element', () => {
    setter.select('.test', { key: 'test' })
    expect(texts(setter.select('test:_first'))).toEqual(['1'])
    expect(texts(setter.get('test', 'last'))).toEqual(['6'])
  })

  it('treats strings that are not instructions as selectors', () => {
    expect(texts(setter.select('.wrap .test:first-child'))).toEqual(['4'])
    expect(texts(setter.select('div.test:not(:first-child)', { root: '.wrap' }))).toEqual(['5'])
  })

  it('accepts elements and lists', () => {
    const list = document.querySelectorAll('.test')
    expect(setter.select(list, { pick: 'last' })).toEqual([list[5]])
    expect(setter.select(list[0])).toEqual([list[0]])
  })

  it('rejects incomplete instructions', () => {
    expect(() => setter.select('cards:all:')).toThrow(InstructionError)
    expect(() => setter.select(':_all')).toThrow(InstructionError)
  })

  it('forget removes a key', () => {
    setter.select('a:all:.test')
    expect(setter.keys()).toEqual(['a'])
    setter.forget('a')
    expect(setter.get('a')).toEqual([])
  })
})

describe('short form', () => {
  it('"key: selector" saves, "@key" reads', () => {
    expect(setter.select('tests: .test')).toHaveLength(6)
    expect(setter.select('@tests')).toEqual(setter.get('tests'))
    expect(texts(setter.select('@tests', { pick: 'last' }))).toEqual(['6'])
  })

  it('keeps spaces and colons in the selector, and respects root', () => {
    expect(texts(setter.select('a: .wrap .test:first-child'))).toEqual(['4'])
    expect(texts(setter.select('b: div:not(:first-child)', { root: '.wrap' }))).toEqual(['5'])
    expect(setter.keys()).toEqual(['a', 'b'])
  })

  it('works in every method that takes a target', () => {
    setter.set('tests: .test', (el) => el.classList.add('seen'))
    setter.swapClass('@tests', 'seen', 'done')
    setter.style('@tests', { color: 'red' }).display('@tests', 'hide')
    const last = setter.get('tests', 'last')[0] as HTMLElement
    expect([last.className, last.style.color, last.style.display]).toEqual(['test done', 'red', 'none'])
  })

  it('leaves colon instructions with spaces alone', () => {
    expect(texts(setter.select('k: first: .test'))).toEqual(['1'])
    expect(texts(setter.select('k: _first'))).toEqual(['1'])
  })

  it('returns nothing for an unknown name and rejects a malformed one', () => {
    expect(setter.select('@nope')).toEqual([])
    expect(() => setter.select('@cards:first')).toThrow(InstructionError)
  })
})

describe('refresh', () => {
  const rerender = (html: string) => (document.querySelector('.wrap')!.innerHTML = html)

  it('finds a saved group again with its selector, root and pick', () => {
    setter.select('inside: .test', { root: '.wrap' })
    setter.select('last:last:.wrap .test')
    rerender('<div class="test">a</div><div class="test">b</div><div class="test">c</div>')
    expect(texts(setter.get('inside'))).toEqual(['4', '5'])
    expect(texts(setter.refresh('inside'))).toEqual(['a', 'b', 'c'])
    expect(texts(setter.refresh('@last'))).toEqual(['c'])
    expect(texts(setter.get('last'))).toEqual(['c'])
  })

  it('does not fall back to the whole page when the root is gone', () => {
    setter.select('inside: .test', { root: '.wrap' })
    document.querySelector('.wrap')!.remove()
    expect(setter.refresh('inside')).toEqual([])
  })

  it('drops removed elements from a group saved without a selector', () => {
    const els = document.querySelectorAll('.test')
    setter.select(els, { key: 'list' })
    els[0]!.remove()
    expect(setter.refresh('list')).toHaveLength(5)
    expect(setter.refresh('nope')).toEqual([])
    expect(setter.keys()).toEqual(['list'])
  })
})

describe('text, toggleClass, attr', () => {
  const first = () => document.querySelector('.test')!

  it('sets text without reading HTML', () => {
    setter.text('t: .test', '<b>x</b>').text('@t', 0)
    expect(texts(setter.get('t'))).toEqual(['0', '0', '0', '0', '0', '0'])
    setter.text(first(), '<b>x</b>')
    expect(first().children).toHaveLength(0)
  })

  it('flips, forces on and forces off one class', () => {
    setter.toggleClass(first(), 'on')
    expect(first().classList.contains('on')).toBe(true)
    setter.toggleClass(first(), 'on', true).toggleClass(first(), 'on', false)
    expect(first().classList.contains('on')).toBe(false)
  })

  it('handles boolean attributes, aria/data values and removal', () => {
    setter.attr(first(), 'disabled', true)
    expect(first().getAttribute('disabled')).toBe('')
    setter.attr(first(), 'disabled', false)
    expect(first().hasAttribute('disabled')).toBe(false)
    setter.attr(first(), 'aria-expanded', false).attr(first(), 'data-count', 3)
    expect([first().getAttribute('aria-expanded'), first().getAttribute('data-count')]).toEqual(['false', '3'])
    setter.attr(first(), 'aria-expanded', null)
    expect(first().hasAttribute('aria-expanded')).toBe(false)
  })
})

describe('style, display, swapClass', () => {
  it('sets camelCase, kebab-case and custom properties', () => {
    setter.style('test:last:.test', { backgroundColor: 'red', 'font-size': '12px', '--gap': '4px' } as never)
    const el = setter.get('test')[0] as HTMLElement
    expect(el.style.backgroundColor).toBe('red')
    expect(el.style.fontSize).toBe('12px')
    expect(el.style.getPropertyValue('--gap')).toBe('4px')
  })

  it('hides and restores the previous inline display', () => {
    const el = document.querySelector<HTMLElement>('.test')!
    el.style.display = 'flex'
    setter.display(el, 'hide')
    expect(el.style.display).toBe('none')
    setter.display(el, 'toggle')
    expect(el.style.display).toBe('flex')
  })

  it('shows elements hidden by a stylesheet', () => {
    setter.display('.hidden-by-css', 'show')
    expect(document.querySelector<HTMLElement>('.hidden-by-css')!.style.display).toBe('block')
  })

  it('swaps classes back and forth', () => {
    const el = document.querySelector('.test')!
    el.classList.add('closed')
    setter.swapClass(el, 'closed', 'open')
    expect(el.className).toBe('test open')
    setter.swapClass(el, 'closed', 'open')
    expect(el.className).toBe('test closed')
    setter.swapClass(el, 'closed', 'open', { toggle: false })
    setter.swapClass(el, 'closed', 'open', { toggle: false })
    expect(el.className).toBe('test open')
  })
})

describe('media', () => {
  it('builds media queries', () => {
    expect(setter.toMediaQuery('min:lg')).toBe('(min-width: 992px)')
    expect(setter.toMediaQuery('max:md')).toBe('(max-width: 767.98px)')
    expect(setter.toMediaQuery('between::lg:xxl')).toBe('(min-width: 992px) and (max-width: 1399.98px)')
    expect(setter.toMediaQuery({ min: 'md', max: 1000, outside: true })).toBe('not all and (min-width: 768px) and (max-width: 999.98px)')
  })

  it('matches widths, including the v1 "around" filter', () => {
    expect(setter.matches('min:lg', 992)).toBe(true)
    expect(setter.matches('max:lg', 992)).toBe(false)
    expect(setter.matches('between:md:lg', 800)).toBe(true)
    // v1 bug: "around" ran for every width >= max, whatever the filter.
    expect(setter.matches('around:lg:xxl', 1000)).toBe(false)
    expect(setter.matches('around:lg:xxl', 500)).toBe(true)
    expect(setter.matches('around:lg:xxl', 1500)).toBe(true)
  })

  it('uses custom breakpoints', () => {
    setter.setBreakpoints({ lg: 1024 })
    expect(setter.toMediaQuery('min:lg')).toBe('(min-width: 1024px)')
    expect(setter.breakpoints.md).toBe(768)
  })

  it('rejects bad ranges', () => {
    expect(() => setter.toMediaQuery('min' as never)).toThrow(InstructionError)
    expect(() => setter.toMediaQuery({ min: 'huge' as never })).toThrow(RangeError)
  })

  it('runs once when matching, and watches with enter/leave', () => {
    let change: ((e: { matches: boolean }) => void) | undefined
    const remove = vi.fn()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 992px)',
      addEventListener: (_: string, fn: typeof change) => (change = fn),
      removeEventListener: remove,
    }))
    const once = vi.fn()
    setter.media('min:lg', once)
    setter.media('max:sm', once)
    expect(once).toHaveBeenCalledOnce()

    const enter = vi.fn()
    const leave = vi.fn()
    const stop = setter.media('min:lg', { enter, leave, watch: true })
    change?.({ matches: false })
    change?.({ matches: true })
    expect(enter).toHaveBeenCalledTimes(2)
    expect(leave).toHaveBeenCalledOnce()
    stop()
    expect(remove).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('falls back to window.innerWidth without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    vi.stubGlobal('innerWidth', 1200)
    const run = vi.fn()
    setter.media('min:xl', run)
    expect(run).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })
})

describe('a root that is missing', () => {
  it.each(['#nope', null])('finds and changes nothing for root %s', (root) => {
    setter.text('.test', 'changed', { root })
    expect(setter.select('k: .test', { root })).toEqual([])
    expect(document.querySelector('.test')!.textContent).toBe('1')
  })
})
