export interface KeeperOptions {
  /** Storage key all values are saved under. Default `'keeperdata'`. */
  name?: string
  /** Where values persist. `false` keeps them in memory only. Default `'local'`. */
  storage?: 'local' | 'session' | Storage | false
  /** Start empty and delete what was stored before. */
  clear?: boolean
}

type Listener<V> = (value: V | undefined) => void

/**
 * Keeps small pieces of state and carries them between pages, through web storage or the URL.
 * Values must survive `JSON.stringify`.
 *
 * @example
 * const keeper = new Keeper<{ cart: { id: number; qty: number }[] }>({ name: 'shop' })
 * keeper.keep('cart', [{ id: 1, qty: 2 }])
 * keeper.update('cart', (cart = []) => [...cart, { id: 2, qty: 1 }])
 * keeper.send('cart', '/pages/checkout')      // on the next page: keeper.receive('cart')
 */
export class Keeper<T extends Record<string, unknown> = Record<string, unknown>> {
  readonly name: string
  #data: Partial<T> = {}
  #storage: Storage | null
  #listeners = new Map<keyof T, Set<Listener<never>>>()
  #onStorage = (event: StorageEvent) => {
    if (event.key !== this.name || event.storageArea !== this.#storage) return
    const before = this.#data
    this.#data = parse<Partial<T>>(event.newValue) ?? {}
    const names = new Set([...Object.keys(before), ...Object.keys(this.#data)])
    names.forEach((name) => {
      if (event.newValue === null || JSON.stringify(before[name]) !== JSON.stringify(this.#data[name])) this.#notify(name)
    })
  }

  constructor({ name = 'keeperdata', storage = 'local', clear = false }: KeeperOptions = {}) {
    this.name = name
    this.#storage = pickStorage(storage)
    if (clear) this.#write(null)
    else this.#data = parse<Partial<T>>(this.#read()) ?? {}
    if (this.#storage && typeof window !== 'undefined') window.addEventListener('storage', this.#onStorage)
  }

  get<K extends keyof T>(name: K): T[K] | undefined {
    return this.#data[name]
  }

  has(name: keyof T): boolean {
    return Object.prototype.hasOwnProperty.call(this.#data, name)
  }

  /** Saves a value and returns it. */
  keep<K extends keyof T>(name: K, value: T[K]): T[K] {
    this.#data = { ...this.#data, [name]: value }
    this.#persist()
    this.#notify(name)
    return value
  }

  /** Saves the value `fn` returns for the current value. */
  update<K extends keyof T>(name: K, fn: (current: T[K] | undefined) => T[K]): T[K] {
    return this.keep(name, fn(this.get(name)))
  }

  remove(name: keyof T): boolean {
    if (!this.has(name)) return false
    const { [name]: _removed, ...rest } = this.#data
    this.#data = rest as Partial<T>
    this.#persist()
    this.#notify(name)
    return true
  }

  /** Removes every value, here and in storage. */
  clear(): void {
    const names = Object.keys(this.#data)
    this.#data = {}
    this.#write(null)
    names.forEach((name) => this.#notify(name))
  }

  /** A copy of everything kept. */
  snapshot(): Partial<T> {
    return structuredClone(this.#data)
  }

  /**
   * Calls `fn` whenever `name` changes, including changes made in another tab.
   * Returns a function that stops it.
   */
  subscribe<K extends keyof T>(name: K, fn: Listener<T[K]>): () => void {
    const set = this.#listeners.get(name) ?? new Set()
    set.add(fn as Listener<never>)
    this.#listeners.set(name, set)
    return () => set.delete(fn as Listener<never>)
  }

  /** A URL for `location` that carries the named values in its query string. Existing query values are kept. */
  toURL(names: keyof T | Array<keyof T>, location: string): string {
    const url = new URL(location, window.location.href)
    for (const name of Array.isArray(names) ? names : [names]) {
      url.searchParams.set(String(name), JSON.stringify(this.#data[name] ?? null))
    }
    return url.href
  }

  /** Goes to `location`, carrying the named values in the URL. Keep them small: URLs have length limits. */
  send(names: keyof T | Array<keyof T>, location: string): void {
    window.location.assign(this.toURL(names, location))
  }

  /** Reads a value carried in the URL by `send`, keeps it, and returns it. */
  receive<K extends keyof T>(name: K, search: string = window.location.search): T[K] | undefined {
    const raw = new URLSearchParams(search).get(String(name))
    const value = parse<T[K]>(raw)
    if (value === undefined || value === null) return this.get(name)
    return this.keep(name, value)
  }

  /** Stops listening for changes from other tabs. */
  destroy(): void {
    if (typeof window !== 'undefined') window.removeEventListener('storage', this.#onStorage)
    this.#listeners.clear()
  }

  #notify(name: keyof T): void {
    this.#listeners.get(name)?.forEach((fn) => (fn as Listener<T[keyof T]>)(this.#data[name]))
  }

  #persist(): void {
    this.#write(JSON.stringify(this.#data))
  }

  #read(): string | null {
    try {
      return this.#storage?.getItem(this.name) ?? null
    } catch {
      return null
    }
  }

  #write(value: string | null): void {
    try {
      if (value === null) this.#storage?.removeItem(this.name)
      else this.#storage?.setItem(this.name, value)
    } catch {
      // Storage full or blocked (e.g. some private modes): keep working from memory.
    }
  }
}

function pickStorage(storage: KeeperOptions['storage']): Storage | null {
  if (storage === false || typeof window === 'undefined') return null
  try {
    if (storage === 'local') return window.localStorage
    if (storage === 'session') return window.sessionStorage
    return storage ?? null
  } catch {
    return null
  }
}

function parse<V>(raw: string | null | undefined): V | undefined {
  if (raw == null) return undefined
  try {
    return JSON.parse(raw) as V
  } catch {
    return undefined
  }
}
