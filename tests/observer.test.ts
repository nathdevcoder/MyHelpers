import { Observer } from '../src/observer/Observer'
import { InstructionError } from '../src/internal/instruction'

/** jsdom has no IntersectionObserver or ResizeObserver: a fake that tests can drive by hand. */
class FakeObserver {
  static instances: FakeObserver[] = []
  observed = new Set<Element>()
  disconnected = false
  constructor(
    public callback: (entries: unknown[]) => void,
    public options?: unknown,
  ) {
    FakeObserver.instances.push(this)
  }
  observe(el: Element) {
    this.observed.add(el)
  }
  unobserve(el: Element) {
    this.observed.delete(el)
  }
  disconnect() {
    this.disconnected = true
    this.observed.clear()
  }
  fire(entries: Array<Record<string, unknown> & { target: Element }>) {
    this.callback(entries.filter((e) => this.observed.has(e.target)))
  }
}

const latest = () => FakeObserver.instances[FakeObserver.instances.length - 1]!
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const cards = () => Array.from(document.querySelectorAll('.card'))

let observer: Observer

beforeEach(() => {
  FakeObserver.instances = []
  vi.stubGlobal('IntersectionObserver', FakeObserver)
  vi.stubGlobal('ResizeObserver', FakeObserver)
  document.body.innerHTML = `<div id="scroller"><div class="card">1</div><div class="card">2</div><div class="card">3</div></div>`
  observer = new Observer()
})

afterEach(() => {
  observer.clear()
  vi.unstubAllGlobals()
})

describe('intersection', () => {
  it('observes every match and calls back per entry', () => {
    const seen: Element[] = []
    observer.observe({ type: 'intersection', target: '.card', callback: (entry) => seen.push(entry.target) })
    expect([...latest().observed]).toEqual(cards())
    latest().fire(cards().map((target) => ({ target, isIntersecting: true })))
    expect(seen).toEqual(cards())
  })

  it('resolves a selector given as the intersection root', () => {
    observer.observe({ type: 'intersection', target: '.card', callback: () => {}, options: { root: '#scroller', threshold: 0.5 } })
    expect(latest().options).toEqual({ threshold: 0.5, root: document.querySelector('#scroller') })
  })

  it('with once, stops watching an element after it becomes visible', () => {
    const callback = vi.fn()
    observer.observe({ key: 'reveal', type: 'intersection', target: '.card', once: true, callback })
    const [first, second] = cards()
    latest().fire([{ target: first!, isIntersecting: false }])
    expect(observer.elements('reveal')).toHaveLength(3)
    latest().fire([{ target: first!, isIntersecting: true }, { target: second!, isIntersecting: true }])
    expect(observer.elements('reveal')).toEqual([cards()[2]])
    expect(callback).toHaveBeenCalledTimes(3)
  })

  it('lets the callback stop watching its element', () => {
    observer.observe({ key: 'k', type: 'intersection', target: '.card', callback: (_entry, stop) => stop() })
    latest().fire([{ target: cards()[1]!, isIntersecting: true }])
    expect(observer.elements('k')).toEqual([cards()[0], cards()[2]])
  })
})

describe('instruction form and keys', () => {
  it('parses key:type:pick:selector and keeps selector colons', () => {
    observer.observe('area:resize:all:.card:not(:last-child)', () => {})
    expect(observer.elements('area')).toEqual(cards().slice(0, 2))
  })

  it('replaces an observer when its key is reused', () => {
    observer.observe('k:resize:first:.card', () => {})
    const old = latest()
    observer.observe('k:resize:last:.card', () => {})
    expect(old.disconnected).toBe(true)
    expect(observer.elements('k')).toEqual([cards()[2]])
  })

  it('rejects malformed instructions', () => {
    expect(() => observer.observe('k:scroll:all:.card', () => {})).toThrow(InstructionError)
    expect(() => observer.observe('k:resize:all:', () => {})).toThrow(InstructionError)
  })

  it('unobserve by element or index, disconnect with reset', () => {
    observer.observe('k:resize:all:.card', () => {})
    observer.unobserve('k', 0).unobserve('k', cards()[2]!)
    expect([...latest().observed]).toEqual([cards()[1]])
    const reset = vi.fn()
    observer.disconnect('k', reset)
    expect(reset).toHaveBeenCalledWith(cards()[1])
    expect(latest().disconnected).toBe(true)
    expect(observer.keys()).toEqual([])
  })

  it('reobserve restarts on the same elements with a new callback', () => {
    const first = vi.fn()
    const second = vi.fn()
    observer.observe('k:intersection:all:.card', first)
    observer.reobserve('k', { callback: second })
    expect(FakeObserver.instances[0]!.disconnected).toBe(true)
    latest().fire([{ target: cards()[0]!, isIntersecting: true }])
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })

  it('returns a disconnect function', () => {
    const stop = observer.observe({ type: 'resize', target: '.card', callback: () => {} })
    stop()
    expect(latest().disconnected).toBe(true)
  })

  it('explains when an observer type is missing', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    expect(() => observer.observe('k:resize:all:.card', () => {})).toThrow(/ResizeObserver is not available/)
  })
})

describe('mutation (real jsdom MutationObserver)', () => {
  it('defaults to childList + subtree', async () => {
    const records: MutationRecord[] = []
    observer.observe({ type: 'mutation', target: '#scroller', callback: (record) => records.push(record) })
    cards()[0]!.append(document.createElement('span'))
    await flush()
    expect(records).toHaveLength(1)
    expect(records[0]!.type).toBe('childList')
  })

  it('unobserve restarts on the remaining elements', async () => {
    const callback = vi.fn()
    observer.observe('m:mutation:all:.card', callback, { attributes: true })
    observer.unobserve('m', 0)
    cards()[0]!.setAttribute('data-x', '1')
    cards()[1]!.setAttribute('data-x', '1')
    await flush()
    expect(callback).toHaveBeenCalledOnce()
    expect((callback.mock.calls[0]![0] as MutationRecord).target).toBe(cards()[1])
  })
})

describe('a root that is missing', () => {
  it.each(['#nope', null])('observes nothing for root %s', (root) => {
    observer.observe({ key: 'k', type: 'resize', target: '.card', root, callback: () => {} })
    expect(observer.elements('k')).toEqual([])
  })
})

describe('short form and view', () => {
  it('"type selector" and "key: type selector" watch every match', () => {
    observer.observe('resize .card', () => {})
    expect([...latest().observed]).toEqual(cards())
    observer.observe('cards: view #scroller .card:not(:first-child)', () => {})
    expect(observer.elements('cards')).toEqual(cards().slice(1))
  })

  it('view is intersection, in strings and objects', () => {
    observer.observe({ key: 'a', type: 'view', target: '.card', callback: () => {} })
    observer.observe('b:view:first:.card', () => {})
    expect(FakeObserver.instances).toHaveLength(2)
    expect(observer.elements('b')).toEqual([cards()[0]])
  })

  it('leaves colon strings with spaced selectors alone', () => {
    observer.observe('k:resize:last:#scroller .card', () => {})
    expect(observer.elements('k')).toEqual([cards()[2]])
  })

  it('types the entry from the string', () => {
    observer.observe('view .card', (entry) => expectTypeOf(entry).toEqualTypeOf<IntersectionObserverEntry>())
    observer.observe('k: resize .card', (entry) => expectTypeOf(entry).toEqualTypeOf<ResizeObserverEntry>())
    observer.observe('k:mutation:all:.card', (entry) => expectTypeOf(entry).toEqualTypeOf<MutationRecord>())
  })
})

describe('enter and leave', () => {
  it('gets the element, and leave only fires after enter', () => {
    const enter = vi.fn()
    const leave = vi.fn()
    observer.observe('view .card', { enter, leave })
    const [a, b] = cards()
    latest().fire([{ target: a!, isIntersecting: false }, { target: b!, isIntersecting: true }])
    latest().fire([{ target: b!, isIntersecting: false }])
    expect(enter.mock.calls.map((c) => c[0])).toEqual([b])
    expect(leave.mock.calls.map((c) => c[0])).toEqual([b])
  })

  it('with once, enters each element a single time', () => {
    const enter = vi.fn()
    observer.observe('reveal: view .card', { once: true, enter })
    latest().fire([{ target: cards()[0]!, isIntersecting: true }])
    latest().fire([{ target: cards()[0]!, isIntersecting: true }])
    expect(enter).toHaveBeenCalledOnce()
    expect(observer.elements('reveal')).toHaveLength(2)
  })

  it('explains handlers that do not fit the type', () => {
    expect(() => observer.observe('view .card', {})).toThrow(/needs `callback`, `enter` or `leave`/)
    expect(() => observer.observe('resize .card', { enter: () => {} } as never)).toThrow(/only work with intersection/)
    expect(() => observer.observe('resize .card', { callback: () => {}, batch: true } as never)).toThrow(/only works with mutation/)
  })
})

describe('refresh', () => {
  const loadMore = () => document.querySelector('#scroller')!.insertAdjacentHTML('beforeend', '<div class="card">4</div><div class="card">5</div>')

  it('watches matches added later, and not ones once already finished', () => {
    observer.observe('reveal: view .card', { once: true, enter: () => {} })
    latest().fire([{ target: cards()[0]!, isIntersecting: true }])
    loadMore()
    expect(observer.refresh('reveal')).toEqual(cards().slice(1))
    expect([...latest().observed]).toEqual(cards().slice(1))
  })

  it('drops removed elements, and keeps manual unobserve', () => {
    observer.observe('k: resize .card', () => {})
    observer.unobserve('k', 0)
    cards()[1]!.remove()
    expect(observer.refresh('@k')).toEqual([cards()[1]])
    expect(observer.refresh('nope')).toEqual([])
  })

  it('works for mutation observers', async () => {
    const callback = vi.fn()
    observer.observe('m: mutation .card', callback, { attributes: true })
    loadMore()
    observer.refresh('m')
    cards()[4]!.setAttribute('data-x', '1')
    await flush()
    expect(callback).toHaveBeenCalledOnce()
  })
})

describe('batch', () => {
  it('calls back once per burst with every record', async () => {
    const callback = vi.fn()
    observer.observe('cart: mutation #scroller', { batch: true, callback })
    const scroller = document.querySelector('#scroller')!
    scroller.append(document.createElement('div'))
    scroller.append(document.createElement('div'))
    cards()[0]!.remove()
    await flush()
    expect(callback).toHaveBeenCalledOnce()
    expect(callback.mock.calls[0]![0]).toHaveLength(3)
  })

  it('without batch, calls back per record', async () => {
    const callback = vi.fn()
    observer.observe('mutation #scroller', callback)
    document.querySelector('#scroller')!.append(document.createElement('div'), document.createElement('div'))
    cards()[0]!.remove()
    await flush()
    expect(callback).toHaveBeenCalledTimes(2)
  })
})

describe('a missing intersection root', () => {
  it('watches nothing instead of the whole viewport', () => {
    observer.observe('k: view .card', () => {}, { root: '#nope' })
    expect(observer.elements('k')).toEqual([])
    expect([...latest().observed]).toEqual([])
    expect(observer.refresh('k')).toEqual([])
  })

  it('still lets null mean the viewport', () => {
    observer.observe('k: view .card', () => {}, { root: null })
    expect(observer.elements('k')).toHaveLength(3)
  })
})

describe('live', () => {
  const addCards = () => document.querySelector('#scroller')!.insertAdjacentHTML('beforeend', '<div class="card">4</div><div class="card">5</div>')

  it('watches matches added later, with no refresh call', async () => {
    observer.observe('reveal: view .card', { once: true, enter: () => {} }, { live: true, threshold: 0.5 })
    expect(latest().options).toEqual({ threshold: 0.5 })
    latest().fire([{ target: cards()[0]!, isIntersecting: true }])
    addCards()
    await flush()
    expect(observer.elements('reveal')).toEqual(cards().slice(1))
  })

  it('drops removed elements and stops with disconnect', async () => {
    observer.observe('k: resize .card', () => {}, { live: true })
    cards()[0]!.remove()
    await flush()
    expect(observer.elements('k')).toHaveLength(2)
    observer.disconnect('k')
    addCards()
    await flush()
    expect(latest().observed.size).toBe(0)
  })

  it('works for mutation observers and keeps live off the native options', async () => {
    const callback = vi.fn()
    observer.observe('m: mutation .card', callback, { live: true, attributes: true })
    addCards()
    await flush()
    cards()[4]!.setAttribute('data-x', '1')
    await flush()
    expect(callback).toHaveBeenCalledOnce()
  })

  it('needs a selector target, and leaves the old observer alone when it throws', () => {
    observer.observe('k: resize .card', () => {})
    expect(() => observer.observe({ key: 'k', type: 'resize', target: cards()[0]!, callback: () => {}, options: { live: true } })).toThrow(/needs the target as a selector/)
    expect(observer.elements('k')).toHaveLength(3)
  })
})

describe('waitFor', () => {
  it('resolves at once when the element is already there', async () => {
    await expect(observer.waitFor('.card')).resolves.toBe(cards()[0])
  })

  it('resolves when the element is added later', async () => {
    const waiting = observer.waitFor('.review-widget')
    setTimeout(() => document.body.insertAdjacentHTML('beforeend', '<div class="review-widget"></div>'), 5)
    const widget = await waiting
    expect(widget).toBe(document.querySelector('.review-widget'))
    expect(widget).not.toBeNull()
  })

  it('resolves when an element gets the class the selector asks for', async () => {
    const waiting = observer.waitFor('.card.is-open')
    cards()[1]!.classList.add('is-open')
    await expect(waiting).resolves.toBe(cards()[1])
  })

  it('looks inside root only', async () => {
    document.body.insertAdjacentHTML('beforeend', '<aside><p class="note"></p></aside>')
    const waiting = observer.waitFor('.note', { root: '#scroller', timeout: 20 })
    await expect(waiting).resolves.toBeNull()
  })

  it('resolves null after the timeout, or when cleared', async () => {
    await expect(observer.waitFor('.never', { timeout: 10 })).resolves.toBeNull()
    const waiting = observer.waitFor('.never', { timeout: 0 })
    observer.clear()
    await expect(waiting).resolves.toBeNull()
  })
})
