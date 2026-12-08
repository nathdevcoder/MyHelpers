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
