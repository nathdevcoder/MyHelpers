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
