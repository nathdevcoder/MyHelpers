import { Listener } from '../src/listener/Listener'
import { InstructionError } from '../src/internal/instruction'

let listener: Listener

beforeEach(() => {
  document.body.innerHTML = `
    <button id="update">click here</button>
    <ul id="list"><li class="item">a</li><li class="item">b</li><li class="item"><span>c</span></li></ul>
    <a class="link" href="#">x</a>`
  listener = new Listener()
})

afterEach(() => listener.clear())

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T & Element>(selector)!
const $$ = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector))

describe('on (object form)', () => {
  it('binds every match and passes the bound element', () => {
    const seen: Element[] = []
    listener.on({ on: 'click', target: '.item', handler: (_e, el) => seen.push(el) })
    $$('.item').forEach((el) => el.click())
    expect(seen).toEqual($$('.item'))
  })

  it('respects pick', () => {
    const handler = vi.fn()
    listener.on({ on: 'click', target: '.item', pick: 'last', handler })
    $$('.item').forEach((el) => el.click())
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0]?.[1]).toBe($$('.item')[2])
  })

  it('searches inside root', () => {
    const handler = vi.fn()
    listener.on({ on: 'click', target: 'li', root: '#list', pick: 'first', handler })
    $('.item').click()
    expect(handler).toHaveBeenCalledOnce()
  })

  it('returns a function that removes the listener', () => {
    const handler = vi.fn()
    const off = listener.on({ on: 'click', target: '#update', handler })
    off()
    $('#update').click()
    expect(handler).not.toHaveBeenCalled()
  })

  it('passes listener options through', () => {
    const handler = vi.fn()
    listener.on({ on: 'click', target: '#update', handler, options: { once: true } })
    $('#update').click()
    $('#update').click()
    expect(handler).toHaveBeenCalledOnce()
  })
})

describe('on (instruction form)', () => {
  it('parses key:event:pick:selector', () => {
    listener.on('btn:click:one:#update', (e) => {
      ;(e.currentTarget as HTMLElement).textContent = 'Updated text'
    })
    $('#update').click()
    expect($('#update').textContent).toBe('Updated text')
    expect(listener.elements('btn')).toEqual([$('#update')])
  })

  it('keeps colons inside the selector', () => {
    const handler = vi.fn()
    listener.on(':click:all:li:not(:first-child)', handler)
    $$('.item').forEach((el) => el.click())
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('reuses saved elements with key:event', () => {
    listener.on('items:click:all:.item', () => {})
    const handler = vi.fn()
    listener.on('items:dblclick', handler)
    $$('.item')[1]!.dispatchEvent(new MouseEvent('dblclick'))
    expect(handler).toHaveBeenCalledOnce()
  })

  it('rejects malformed instructions', () => {
    expect(() => listener.on('nothing', () => {})).toThrow(InstructionError)
    expect(() => listener.on('k:click:sometimes:.item', () => {})).toThrow(/Invalid instruction/)
  })
})

describe('on (short form)', () => {
  it('"event selector" binds every match', () => {
    const handler = vi.fn()
    listener.on('click .item', handler)
    $$('.item').forEach((el) => el.click())
    expect(handler).toHaveBeenCalledTimes(3)
    expect(listener.keys()).toEqual([])
  })

  it('"key: event selector" saves under the key', () => {
    const handler = vi.fn()
    listener.on('items: click .item', handler)
    expect(listener.elements('items')).toEqual($$('.item'))
    expect(listener.off('items:click')).toBe(1)
    $('.item').click()
    expect(handler).not.toHaveBeenCalled()
  })

  it('keeps spaces and colons in the selector', () => {
    const handler = vi.fn()
    listener.on('click #list li:not(:first-child)', handler)
    $$('.item').forEach((el) => el.click())
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('leaves colon strings with spaced selectors alone', () => {
    const handler = vi.fn()
    listener.on('items:click:first:#list .item', handler)
    $('.item').click()
    expect(handler).toHaveBeenCalledOnce()
    expect(listener.keys()).toEqual(['items'])
  })

  it('types the event from the string', () => {
    listener.on('click #update', (event) => expectTypeOf(event).toEqualTypeOf<PointerEvent>())
    listener.on('k: keydown #update', (event) => expectTypeOf(event).toEqualTypeOf<KeyboardEvent>())
    listener.on('k:click:all:#list .item', (event) => expectTypeOf(event).toEqualTypeOf<PointerEvent>())
  })

  it('rejects a space where a colon belongs', () => {
    expect(() => listener.on('cart:updated .item', () => {})).toThrow(InstructionError)
  })
})

describe('delegation', () => {
  it('matches elements added after binding', () => {
    const seen: string[] = []
    listener.on({ on: 'click', target: '.item', delegate: true, root: '#list', handler: (_e, el) => seen.push(el.textContent ?? '') })
    const added = document.createElement('li')
    added.className = 'item'
    added.textContent = 'd'
    $('#list').append(added)
    added.click()
    $('.item span').click()
    expect(seen).toEqual(['d', 'c'])
  })

  it('ignores matches outside root', () => {
    const handler = vi.fn()
    listener.on('x:click:delegate:.link', handler)
    listener.on({ on: 'click', target: '.link', delegate: true, root: '#list', handler: vi.fn() })
    $('.link').click()
    expect(handler).toHaveBeenCalledOnce()
  })

  it('needs a selector', () => {
    expect(() => listener.on({ on: 'click', target: $('#list'), delegate: true, handler: () => {} })).toThrow(TypeError)
  })
})

describe('emit, off, replace', () => {
  it('emits a custom event with detail, to all or one element', () => {
    const details: unknown[] = []
    listener.on('items:activate:all:.item', (e, el) => details.push([el.textContent, e.detail]))
    listener.emit('items:activate', { n: 1 })
    listener.emit('items:activate', { n: 2 }, 1)
    expect(details).toEqual([['a', { n: 1 }], ['b', { n: 1 }], [$$('.item')[2]!.textContent, { n: 1 }], ['b', { n: 2 }]])
  })

  it('emit reaches delegated listeners', () => {
    const handler = vi.fn()
    listener.on('items:activate:delegate:.item', handler)
    listener.emit('items:activate', null, 0)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('off removes by key or by key:event', () => {
    const click = vi.fn()
    const focus = vi.fn()
    listener.on('btn:click:first:#update', click)
    listener.on('btn:focus:first:#update', focus)
    expect(listener.off('btn:click')).toBe(1)
    $('#update').click()
    $('#update').dispatchEvent(new FocusEvent('focus'))
    expect(click).not.toHaveBeenCalled()
    expect(focus).toHaveBeenCalledOnce()
    expect(listener.off('btn')).toBe(1)
    expect(listener.keys()).toEqual([])
  })

  it('replace swaps the handler', () => {
    const first = vi.fn()
    const second = vi.fn()
    listener.on('btn:click:first:#update', first)
    listener.replace('btn:click', second)
    $('#update').click()
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledOnce()
  })
})

describe('a root that is missing', () => {
  it.each(['#nope', null])('binds nothing for root %s instead of searching the page', (root) => {
    const direct = vi.fn()
    const delegated = vi.fn()
    listener.on({ key: 'a', on: 'click', target: '.item', root, handler: direct })
    listener.on({ on: 'click', target: '.item', root, delegate: true, handler: delegated })
    $('.item').click()
    expect(direct).not.toHaveBeenCalled()
    expect(delegated).not.toHaveBeenCalled()
    expect(listener.elements('a')).toEqual([])
  })
})

describe('window and document', () => {
  it('"event window" and "event document" listen on them', () => {
    const onWindow = vi.fn()
    const onDocument = vi.fn()
    listener.on('scroll window', onWindow)
    listener.on('page: click document', onDocument)
    window.dispatchEvent(new Event('scroll'))
    $('#update').click()
    expect(onWindow).toHaveBeenCalledWith(expect.any(Event), window)
    expect(onDocument).toHaveBeenCalledWith(expect.any(MouseEvent), document)
    expect(listener.off('page')).toBe(1)
  })

  it('works in the colon and object forms, and types the element', () => {
    const handler = vi.fn()
    listener.on('w:resize:all:window', handler)
    listener.on({ on: 'resize', target: window, handler: (_e, win) => expectTypeOf(win).toEqualTypeOf<Window>() })
    listener.on('keydown document', (_e, doc) => expectTypeOf(doc).toEqualTypeOf<Document>())
    listener.on('click .item', (_e, el) => expectTypeOf(el).toEqualTypeOf<Element>())
    window.dispatchEvent(new Event('resize'))
    expect(handler).toHaveBeenCalledOnce()
  })

  it('refuses live on window', () => {
    expect(() => listener.on('scroll window', () => {}, { live: true })).toThrow(/already covers everything/)
  })
})

describe('live', () => {
  it('delegates from the short form, covering elements added later', () => {
    const seen: Element[] = []
    listener.on('click .item', (_e, item) => seen.push(item), { live: true })
    $('#list').insertAdjacentHTML('beforeend', '<li class="item">d</li>')
    $$('.item')[3]!.click()
    $('#list span').click()
    expect(seen).toEqual([$$('.item')[3], $$('.item')[2]])
  })

  it('sits on root, and passes the other options through', () => {
    const handler = vi.fn()
    listener.on('list: click .item', handler, { live: true, root: '#list', once: true })
    $('.link').click()
    $$('.item')[0]!.click()
    $$('.item')[1]!.click()
    expect(handler).toHaveBeenCalledOnce()
    expect(listener.keys()).toEqual([])
  })

  it('root without live narrows where the selector is searched', () => {
    document.body.insertAdjacentHTML('beforeend', '<li class="item">outside</li>')
    listener.on('k: click .item', () => {}, { root: '#list' })
    expect(listener.elements('k')).toHaveLength(3)
  })
})

describe('once', () => {
  it('drops the binding after it fires, so keys and off stay true', () => {
    const handler = vi.fn()
    listener.on('save: click #update', handler, { once: true })
    $('#update').click()
    $('#update').click()
    expect(handler).toHaveBeenCalledOnce()
    expect(listener.keys()).toEqual([])
    expect(listener.off('save')).toBe(0)
  })

  it('with several elements, each fires once and the binding goes after the last', () => {
    const handler = vi.fn()
    listener.on('items: click .item', handler, { once: true })
    $$('.item')[0]!.click()
    $$('.item')[0]!.click()
    expect(listener.elements('items')).toEqual($$('.item').slice(1))
    $$('.item')[1]!.click()
    $$('.item')[2]!.click()
    expect(handler).toHaveBeenCalledTimes(3)
    expect(listener.keys()).toEqual([])
  })

  it('an aborted signal drops the binding too', () => {
    const controller = new AbortController()
    listener.on('k: click .item', () => {}, { signal: controller.signal })
    controller.abort()
    expect(listener.keys()).toEqual([])
    expect(listener.on('k: click .item', () => {}, { signal: controller.signal })).toBeTypeOf('function')
    expect(listener.keys()).toEqual([])
  })
})

describe('debounce and throttle', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    document.body.insertAdjacentHTML('beforeend', '<input id="search"><input id="other">')
  })
  afterEach(() => vi.useRealTimers())
  const type = (selector = '#search') => $(selector).dispatchEvent(new Event('input', { bubbles: true }))

  it('debounce runs once events stop, with the last event and the element', () => {
    const handler = vi.fn()
    listener.on('input #search', handler, { debounce: 300 })
    type()
    vi.advanceTimersByTime(200)
    type()
    vi.advanceTimersByTime(299)
    expect(handler).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(handler).toHaveBeenCalledOnce()
    expect(handler).toHaveBeenCalledWith(expect.any(Event), $('#search'))
  })

  it('debounces each element on its own', () => {
    const handler = vi.fn()
    listener.on('input input', handler, { debounce: 100 })
    type()
    type('#other')
    vi.advanceTimersByTime(100)
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('throttle runs at once, then once per interval, ending on the last event', () => {
    const handler = vi.fn()
    listener.on('scroll window', handler, { throttle: 100 })
    const scroll = () => window.dispatchEvent(new Event('scroll'))
    scroll()
    expect(handler).toHaveBeenCalledTimes(1)
    scroll()
    scroll()
    vi.advanceTimersByTime(100)
    expect(handler).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(500)
    scroll()
    expect(handler).toHaveBeenCalledTimes(3)
  })

  it('off cancels a pending call, and both at once is refused', () => {
    const handler = vi.fn()
    listener.on('search: input #search', handler, { debounce: 100 })
    type()
    listener.off('search')
    vi.advanceTimersByTime(200)
    expect(handler).not.toHaveBeenCalled()
    expect(() => listener.on('input #search', () => {}, { debounce: 1, throttle: 1 })).toThrow(/not both/)
  })

  it('works with live and with replace', () => {
    const first = vi.fn()
    const second = vi.fn()
    listener.on('q: input #search', first, { live: true, debounce: 100 })
    type()
    listener.replace('q:input', second, { throttle: 50 })
    vi.advanceTimersByTime(200)
    expect(first).not.toHaveBeenCalled()
    type()
    expect(second).toHaveBeenCalledOnce()
  })
})

describe('key filter', () => {
  const press = (key: string, target: EventTarget = document) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

  it('"keydown.escape" runs only for Escape, with a KeyboardEvent', () => {
    const handler = vi.fn()
    listener.on('keydown.escape document', (e) => {
      expectTypeOf(e).toEqualTypeOf<KeyboardEvent>()
      handler(e.key)
    })
    press('Enter')
    press('Escape')
    expect(handler.mock.calls).toEqual([['Escape']])
  })

  it('knows short names, and works on elements and live', () => {
    const handler = vi.fn()
    listener.on('keydown.esc document', () => handler('esc'))
    listener.on('keyup.space .item', () => handler('space'))
    listener.on('keydown.enter .item', () => handler('enter'), { live: true })
    press('Escape')
    $$('.item')[0]!.dispatchEvent(new KeyboardEvent('keyup', { key: ' ' }))
    press('Enter', $$('.item')[1]!)
    expect(handler.mock.calls.flat()).toEqual(['esc', 'space', 'enter'])
  })

  it('off matches the written name or the plain event, and other dotted events are left alone', () => {
    listener.on('k: keydown.escape document', () => {})
    listener.on('k: keydown.enter document', () => {})
    expect(listener.off('k:keydown.escape')).toBe(1)
    expect(listener.off('k:keydown')).toBe(1)
    const handler = vi.fn()
    listener.on('cart.updated document', handler)
    document.dispatchEvent(new CustomEvent('cart.updated'))
    expect(handler).toHaveBeenCalledOnce()
  })
})
