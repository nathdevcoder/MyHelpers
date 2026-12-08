import { Keeper } from '../src/keeper/Keeper'

type Shop = { cart: Array<{ id: number; qty: number }>; note: string }

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('Keeper', () => {
  it('keeps, updates and removes values, writing through to storage', () => {
    const keeper = new Keeper<Shop>({ name: 'shop' })
    keeper.keep('cart', [{ id: 1, qty: 2 }])
    keeper.update('cart', (cart = []) => [...cart, { id: 2, qty: 1 }])
    expect(keeper.get('cart')).toHaveLength(2)
    expect(JSON.parse(localStorage.getItem('shop')!)).toEqual({ cart: [{ id: 1, qty: 2 }, { id: 2, qty: 1 }] })
    expect(keeper.remove('cart')).toBe(true)
    expect(keeper.remove('cart')).toBe(false)
    expect(localStorage.getItem('shop')).toBe('{}')
  })

  it('a new instance on the next page reads what the last one kept', () => {
    new Keeper<Shop>({ name: 'shop' }).keep('note', 'hello')
    expect(new Keeper<Shop>({ name: 'shop' }).get('note')).toBe('hello')
  })

  it('clear option starts empty and drops stored data', () => {
    new Keeper<Shop>({ name: 'shop' }).keep('note', 'hello')
    const keeper = new Keeper<Shop>({ name: 'shop', clear: true })
    expect(keeper.get('note')).toBeUndefined()
    expect(localStorage.getItem('shop')).toBeNull()
  })

  it('can use session storage or memory only', () => {
    new Keeper<Shop>({ name: 's', storage: 'session' }).keep('note', 'x')
    expect(sessionStorage.getItem('s')).toBe('{"note":"x"}')
    new Keeper<Shop>({ name: 'm', storage: false }).keep('note', 'x')
    expect(localStorage.getItem('m')).toBeNull()
  })

  it('survives corrupt or failing storage', () => {
    localStorage.setItem('shop', '{not json')
    const keeper = new Keeper<Shop>({ name: 'shop' })
    expect(keeper.snapshot()).toEqual({})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => keeper.keep('note', 'still works')).not.toThrow()
    expect(keeper.get('note')).toBe('still works')
  })

  it('notifies subscribers, and stops when unsubscribed', () => {
    const keeper = new Keeper<Shop>({ name: 'shop' })
    const fn = vi.fn()
    const stop = keeper.subscribe('note', fn)
    keeper.keep('note', 'a')
    keeper.clear()
    stop()
    keeper.keep('note', 'b')
    expect(fn.mock.calls).toEqual([['a'], [undefined]])
  })

  it('picks up changes made in another tab', () => {
    const keeper = new Keeper<Shop>({ name: 'shop' })
    const fn = vi.fn()
    keeper.subscribe('note', fn)
    const newValue = JSON.stringify({ note: 'from tab 2' })
    localStorage.setItem('shop', newValue) // the other tab writes, then this tab gets the event
    window.dispatchEvent(new StorageEvent('storage', { key: 'shop', newValue, storageArea: localStorage }))
    expect(keeper.get('note')).toBe('from tab 2')
    expect(fn).toHaveBeenCalledWith('from tab 2')
    keeper.destroy()
  })

  it('carries values in the URL and receives them', () => {
    const sender = new Keeper<Shop>({ name: 'a', storage: false })
    sender.keep('cart', [{ id: 7, qty: 1 }])
    sender.keep('note', 'a&b=c')
    const url = new URL(sender.toURL(['cart', 'note'], '/pages/checkout?ref=home'))
    expect(url.pathname).toBe('/pages/checkout')
    expect(url.searchParams.get('ref')).toBe('home')

    const receiver = new Keeper<Shop>({ name: 'b', storage: false })
    expect(receiver.receive('cart', { search: url.search })).toEqual([{ id: 7, qty: 1 }])
    expect(receiver.receive('note', { search: url.search })).toBe('a&b=c')
    expect(receiver.receive('note', { search: '?note=%7Bbroken' })).toBe('a&b=c')
  })

  it('send navigates to the URL', () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, href: 'https://shop.test/', assign })
    const keeper = new Keeper<Shop>({ storage: false })
    keeper.keep('note', 'hi')
    keeper.send('note', '/next')
    expect(assign).toHaveBeenCalledWith('https://shop.test/next?note=%22hi%22')
    vi.unstubAllGlobals()
  })
})

describe('Keepers with the same name on one page', () => {
  it('share values instead of overwriting each other', () => {
    const a = new Keeper<Shop & { viewed: number[] }>({ name: 'shop' })
    const b = new Keeper<Shop & { viewed: number[] }>({ name: 'shop' })
    const heard = vi.fn()
    b.subscribe('note', heard)
    a.keep('note', 'gift wrap')
    b.keep('viewed', [1])
    expect(JSON.parse(localStorage.getItem('shop')!)).toEqual({ note: 'gift wrap', viewed: [1] })
    expect(b.get('note')).toBe('gift wrap')
    expect(heard).toHaveBeenCalledWith('gift wrap')
    a.clear()
    expect(b.get('viewed')).toBeUndefined()
    a.destroy()
    b.destroy()
  })

  it('stay apart across storages, and in memory', () => {
    const local = new Keeper<Shop>({ name: 'x' })
    const session = new Keeper<Shop>({ name: 'x', storage: 'session' })
    const memory = new Keeper<Shop>({ name: 'x', storage: false })
    local.keep('note', 'local')
    expect(session.get('note')).toBeUndefined()
    expect(memory.get('note')).toBeUndefined()
  })

  it('reread storage when it changed around Keeper', () => {
    new Keeper<Shop>({ name: 'shop' }).keep('note', 'old')
    localStorage.setItem('shop', JSON.stringify({ note: 'set elsewhere' }))
    expect(new Keeper<Shop>({ name: 'shop' }).get('note')).toBe('set elsewhere')
  })

  it('a storage event updates every Keeper on the page once', () => {
    const a = new Keeper<Shop>({ name: 'shop' })
    const b = new Keeper<Shop>({ name: 'shop' })
    const heardA = vi.fn()
    const heardB = vi.fn()
    a.subscribe('note', heardA)
    b.subscribe('note', heardB)
    localStorage.setItem('shop', JSON.stringify({ note: 'tab 2' }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'shop', storageArea: localStorage }))
    expect([heardA.mock.calls, heardB.mock.calls]).toEqual([[['tab 2']], [['tab 2']]])
    a.destroy()
    b.destroy()
  })
})

describe('expires', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z') }))
  afterEach(() => vi.useRealTimers())

  it('forgets a value after its time, here and in storage', () => {
    const keeper = new Keeper<{ popupSeen: boolean }>({ name: 'shop' })
    const heard = vi.fn()
    keeper.subscribe('popupSeen', heard)
    keeper.keep('popupSeen', true, { expires: '7d' })
    vi.advanceTimersByTime(7 * 86_400_000 - 1)
    expect(keeper.get('popupSeen')).toBe(true)
    vi.advanceTimersByTime(1)
    expect(keeper.get('popupSeen')).toBeUndefined()
    expect(keeper.has('popupSeen')).toBe(false)
    expect(localStorage.getItem('shop')).toBe('{}')
    expect(localStorage.getItem('shop:expires')).toBeNull()
    expect(heard.mock.calls).toEqual([[true], [undefined]])
  })

  it('takes ms, units and dates, and lasts across page loads', () => {
    const page1 = new Keeper({ name: 'expiring' })
    page1.keep('a', 1, { expires: 1000 })
    page1.keep('b', 1, { expires: '30m' })
    page1.keep('c', 1, { expires: new Date('2026-12-25T00:00:00Z') })
    page1.destroy() // the last Keeper with this name leaves: the next one reads storage, like a new page
    vi.advanceTimersByTime(60 * 60_000)
    const page2 = new Keeper({ name: 'expiring' })
    expect(page2.snapshot()).toEqual({ c: 1 })
    expect(() => page2.keep('d', 1, { expires: '7 days' as never })).toThrow(/Unknown duration/)
    page2.destroy()
  })

  it('keeping again without expires makes the value last', () => {
    const keeper = new Keeper({ name: 'shop' })
    keeper.keep('bar', 'hidden', { expires: '1h' })
    keeper.keep('bar', 'hidden')
    vi.advanceTimersByTime(2 * 3_600_000)
    expect(keeper.get('bar')).toBe('hidden')
  })
})

describe('defaults', () => {
  it('fill names that hold nothing, typed without undefined', () => {
    const keeper = new Keeper({ name: 'shop', defaults: { viewed: [] as number[], currency: 'USD' } })
    expectTypeOf(keeper.get('viewed')).toEqualTypeOf<number[]>()
    expect(keeper.get('viewed')).toEqual([])
    expect(keeper.has('viewed')).toBe(false)
    keeper.update('viewed', (ids) => [...ids, 5])
    expect(keeper.get('viewed')).toEqual([5])
    keeper.remove('viewed')
    expect(keeper.get('viewed')).toEqual([])
    expect(keeper.snapshot()).toEqual({ viewed: [], currency: 'USD' })
  })

  it('hand out copies, so changing one never changes the default', () => {
    const keeper = new Keeper({ name: 'shop', defaults: { viewed: [] as number[] } })
    keeper.get('viewed').push(1)
    expect(keeper.get('viewed')).toEqual([])
  })

  it('work with an explicit type by naming the defaulted keys', () => {
    const keeper = new Keeper<Shop, 'note'>({ name: 'shop', defaults: { note: '' } })
    expectTypeOf(keeper.get('note')).toEqualTypeOf<string>()
    expectTypeOf(keeper.get('cart')).toEqualTypeOf<Shop['cart'] | undefined>()
  })
})

describe('add', () => {
  it('puts the item first, without duplicates, keeping at most max', () => {
    const keeper = new Keeper<{ viewed: number[] }>({ name: 'shop' })
    ;[1, 2, 3, 2, 4].forEach((id) => keeper.add('viewed', id, { max: 3 }))
    expect(keeper.get('viewed')).toEqual([4, 2, 3])
  })

  it('compares objects by a property, a function, or their JSON', () => {
    type Product = { id: number; price: number }
    const keeper = new Keeper<{ viewed: Product[]; tags: string[] }>({ name: 'shop' })
    keeper.add('viewed', { id: 1, price: 10 }, { by: 'id' })
    keeper.add('viewed', { id: 1, price: 8 }, { by: 'id' })
    expect(keeper.get('viewed')).toEqual([{ id: 1, price: 8 }])
    keeper.add('tags', 'Sale', { by: (tag) => tag.toLowerCase() })
    keeper.add('tags', 'sale', { by: (tag) => tag.toLowerCase() })
    expect(keeper.get('tags')).toEqual(['sale'])
    const untyped = new Keeper({ name: 'u', storage: false })
    untyped.add('list', { a: 1 })
    untyped.add('list', { a: 1 })
    expect(untyped.get('list')).toEqual([{ a: 1 }])
  })

  it('only takes list names, with items of the right type', () => {
    const keeper = new Keeper<Shop>({ name: 'shop', storage: false })
    // @ts-expect-error note is not a list
    expect(() => keeper.add('note', 'x')).not.toThrow()
    // @ts-expect-error a cart line, not a string
    keeper.add('cart', 'x')
  })
})

describe('subscribe now', () => {
  it('runs at once with the current value, then on changes', () => {
    const keeper = new Keeper({ name: 'shop', defaults: { viewed: [] as number[] } })
    const render = vi.fn()
    keeper.subscribe('viewed', render, { now: true })
    keeper.add('viewed', 9)
    expect(render.mock.calls).toEqual([[[]], [[9]]])
  })
})

describe('receive cleans the URL', () => {
  afterEach(() => history.replaceState(null, '', '/'))

  it('takes the value out of the address bar, keeping the rest', () => {
    history.replaceState(null, '', '/pages/checkout?ref=home&note=%22hi%22#top')
    const keeper = new Keeper<Shop>({ name: 'shop' })
    expect(keeper.receive('note')).toBe('hi')
    expect(location.pathname + location.search + location.hash).toBe('/pages/checkout?ref=home#top')
  })

  it('leaves it with clean: false, and can expire what it keeps', () => {
    history.replaceState(null, '', '/?note=%22hi%22')
    const keeper = new Keeper<Shop>({ name: 'shop' })
    keeper.receive('note', { clean: false, expires: '1h' })
    expect(location.search).toBe('?note=%22hi%22')
    expect(JSON.parse(localStorage.getItem('shop:expires')!)).toHaveProperty('note')
  })
})
