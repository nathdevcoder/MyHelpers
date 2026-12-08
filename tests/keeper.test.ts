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
    expect(receiver.receive('cart', url.search)).toEqual([{ id: 7, qty: 1 }])
    expect(receiver.receive('note', url.search)).toBe('a&b=c')
    expect(receiver.receive('note', '?note=%7Bbroken')).toBe('a&b=c')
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
