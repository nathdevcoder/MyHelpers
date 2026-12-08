type Data = Record<string, unknown>

export interface KeeperOptions<T extends Data = Data, D extends keyof T = never> {
  /** Storage key all values are saved under. Default `'keeperdata'`. */
  name?: string
  /** Where values persist. `false` keeps them in memory only. Default `'local'`. */
  storage?: 'local' | 'session' | Storage | false
  /** Start empty and delete what was stored before. */
  clear?: boolean
  /** What `get` returns for a name that holds nothing (yet, or after `remove`). */
  defaults?: Pick<T, D>
}

/** How long a value lasts: ms, `'30m'`, `'12h'`, `'7d'`, `'2w'`, or the moment it ends. */
export type Expires = number | `${number}${'ms' | 's' | 'm' | 'h' | 'd' | 'w'}` | Date

export interface KeepOptions {
  /** Forget the value after this long. Without it, a kept value lasts until removed. */
  expires?: Expires
}

/** The names whose values are lists (any name, for an untyped Keeper). */
export type ListName<T> = { [K in keyof T]: T[K] extends readonly unknown[] ? K : unknown extends T[K] ? K : never }[keyof T]
type ItemOf<V> = V extends readonly (infer I)[] ? I : unknown

export interface AddOptions<I> extends KeepOptions {
  /** Keep at most this many, newest first. */
  max?: number
  /** What makes two items the same: a property name or a function. Default: equal JSON. */
  by?: (I extends object ? keyof I : never) | ((item: I) => unknown)
}

/** `get` never returns `undefined` for a name that has a default. */
type Got<T, D extends keyof T, K extends keyof T> = K extends D ? T[K] : T[K] | undefined

type Watcher<V> = (value: V) => void

/** The state of one storage key, shared by every Keeper on the page that uses it. */
interface Shared {
  data: Data
  /** Name → time (ms) it expires. */
  expires: Record<string, number>
  keepers: Set<Keeper<Data, never>>
  /** The stored text as Keeper last read or wrote it, to notice changes made around Keeper. */
  raw: string | null
  onStorage: ((event: StorageEvent) => void) | null
}

const pages = new WeakMap<Storage, Map<string, Shared>>()
const UNITS: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 }

/**
 * Keeps small pieces of state and carries them between pages, through web storage or the URL.
 * Values must survive `JSON.stringify`. Keepers with the same name on one page share their values.
 *
 * @example
 * const keeper = new Keeper({ name: 'shop', defaults: { viewed: [] as number[] } })
 * keeper.add('viewed', product.id, { max: 8 })                 // recently viewed
 * keeper.keep('popupSeen', true, { expires: '7d' })            // once a week
 * keeper.subscribe('viewed', render, { now: true })
 * keeper.send('note', '/pages/checkout')                       // on the next page: keeper.receive('note')
 */
export class Keeper<T extends Data = Data, D extends keyof T = never> {
  readonly name: string
  #storage: Storage | null
  #shared: Shared
  #defaults: Partial<T>
  #watchers = new Map<keyof T, Set<Watcher<never>>>()

  constructor({ name = 'keeperdata', storage = 'local', clear = false, defaults }: KeeperOptions<T, D> = {}) {
    this.name = name
    this.#storage = pickStorage(storage)
    this.#defaults = (defaults ?? {}) as Partial<T>
    this.#shared = this.#join()
    if (clear) this.clear()
    else this.#expire()
  }

  get<K extends keyof T>(name: K): Got<T, D, K> {
    this.#expire()
    return this.#value(name)
  }

  /** Whether a value is kept for `name` (a default doesn't count). */
  has(name: keyof T): boolean {
    this.#expire()
    return Object.prototype.hasOwnProperty.call(this.#shared.data, name)
  }

  /** Saves a value and returns it. */
  keep<K extends keyof T>(name: K, value: T[K], { expires }: KeepOptions = {}): T[K] {
    const shared = this.#shared
    shared.data = { ...shared.data, [name]: value }
    const { [name as string]: _old, ...rest } = shared.expires
    shared.expires = expires === undefined ? rest : { ...rest, [name]: expiryTime(expires) }
    this.#persist()
    this.#changed([name as string])
    return value
  }

  /** Saves the value `fn` returns for the current one (or the default). */
  update<K extends keyof T>(name: K, fn: (current: Got<T, D, K>) => T[K], options?: KeepOptions): T[K] {
    return this.keep(name, fn(this.get(name)), options)
  }

  /**
   * Puts `item` first in the list saved under `name`, removing an equal one already there, and keeps at
   * most `max`. The usual "recently viewed" in one line.
   */
  add<K extends ListName<T>>(name: K, item: ItemOf<T[K]>, { max, by, ...options }: AddOptions<ItemOf<T[K]>> = {}): T[K] {
    const key = sameBy(by as AddOptions<unknown>['by'])
    const id = key(item)
    return this.update(name, (current) => {
      const list = Array.isArray(current) ? current.filter((other) => key(other) !== id) : []
      const next = [item, ...list]
      return (max === undefined ? next : next.slice(0, Math.max(max, 0))) as T[K]
    }, options)
  }

  remove(name: keyof T): boolean {
    if (!this.has(name)) return false
    this.#drop([name as string])
    return true
  }

  /** Removes every value, here, in storage, and in other Keepers with this name on the page. */
  clear(): void {
    const shared = this.#shared
    const names = Object.keys(shared.data)
    shared.data = {}
    shared.expires = {}
    this.#write(this.name, null)
    this.#write(this.#expiresKey, null)
    this.#changed(names)
  }

  /** A copy of every value, defaults included. */
  snapshot(): Partial<T> {
    this.#expire()
    return structuredClone({ ...this.#defaults, ...this.#shared.data }) as Partial<T>
  }

  /**
   * Calls `fn` whenever `name` changes: from this Keeper, another one with the same name on the page, or
   * another tab. With `now: true` it also runs at once with the current value. Returns a function that stops it.
   */
  subscribe<K extends keyof T>(name: K, fn: Watcher<Got<T, D, K>>, { now = false }: { now?: boolean } = {}): () => void {
    const set = this.#watchers.get(name) ?? new Set()
    set.add(fn as Watcher<never>)
    this.#watchers.set(name, set)
    if (now) fn(this.get(name))
    return () => set.delete(fn as Watcher<never>)
  }

  /** A URL for `location` that carries the named values in its query string. Existing query values are kept. */
  toURL(names: keyof T | Array<keyof T>, location: string): string {
    const url = new URL(location, window.location.href)
    for (const name of Array.isArray(names) ? names : [names]) {
      url.searchParams.set(String(name), JSON.stringify(this.#shared.data[name as string] ?? null))
    }
    return url.href
  }

  /** Goes to `location`, carrying the named values in the URL. Keep them small: URLs have length limits. */
  send(names: keyof T | Array<keyof T>, location: string): void {
    window.location.assign(this.toURL(names, location))
  }

  /**
   * Reads a value carried in the URL by `send`, keeps it, and returns it. Then it takes the value out of the
   * address bar (`clean: false` leaves it), so a reload or a shared link doesn't bring it back.
   * Pass `search` to read another query string; that one is never cleaned.
   */
  receive<K extends keyof T>(name: K, { search, clean = true, ...options }: { search?: string; clean?: boolean } & KeepOptions = {}): Got<T, D, K> {
    const fromPage = search === undefined
    const raw = new URLSearchParams(fromPage ? window.location.search : search).get(String(name))
    if (fromPage && clean && raw !== null) removeParam(String(name))
    const value = parse<T[K]>(raw)
    if (value === undefined || value === null) return this.get(name)
    return this.keep(name, value, options) as Got<T, D, K>
  }

  /** Stops this Keeper: no more change calls, and it leaves the values it shared on the page. */
  destroy(): void {
    this.#watchers.clear()
    const shared = this.#shared
    shared.keepers.delete(this as unknown as Keeper<Data, never>)
    if (shared.keepers.size > 0 || !this.#storage) return
    if (shared.onStorage) window.removeEventListener('storage', shared.onStorage)
    pages.get(this.#storage)?.delete(this.name)
  }

  get #expiresKey(): string {
    return `${this.name}:expires`
  }

  #value<K extends keyof T>(name: K): Got<T, D, K> {
    const data = this.#shared.data
    if (Object.prototype.hasOwnProperty.call(data, name)) return data[name as string] as Got<T, D, K>
    const fallback = this.#defaults[name]
    // A copy, so changing the returned list or object can't change the default.
    return (fallback === undefined ? undefined : structuredClone(fallback)) as Got<T, D, K>
  }

  /** Joins the other Keepers on the page that use the same storage key, or starts that shared state. */
  #join(): Shared {
    const me = this as unknown as Keeper<Data, never>
    const storage = this.#storage
    const byName = storage ? (pages.get(storage) ?? new Map<string, Shared>()) : null
    if (storage && byName) pages.set(storage, byName)
    const existing = byName?.get(this.name)
    if (existing) {
      existing.keepers.add(me)
      // Storage changed without Keeper (other code, devtools): start again from what is stored.
      if (this.#read(this.name) !== existing.raw) this.#load(existing)
      return existing
    }
    const shared: Shared = { data: {}, expires: {}, keepers: new Set([me]), raw: null, onStorage: null }
    this.#load(shared)
    if (storage && byName && typeof window !== 'undefined') {
      shared.onStorage = (event) => this.#fromOtherTab(event)
      window.addEventListener('storage', shared.onStorage)
      byName.set(this.name, shared)
    }
    return shared
  }

  #load(shared: Shared): void {
    shared.raw = this.#read(this.name)
    shared.data = parse<Data>(shared.raw) ?? {}
    shared.expires = parse<Record<string, number>>(this.#read(this.#expiresKey)) ?? {}
  }

  /** Another tab changed storage: take its values and tell every Keeper on this page what changed. */
  #fromOtherTab(event: StorageEvent): void {
    if (event.storageArea !== this.#storage) return
    if (event.key !== null && event.key !== this.name && event.key !== this.#expiresKey) return
    const shared = this.#shared
    const before = shared.data
    this.#load(shared)
    const names = new Set([...Object.keys(before), ...Object.keys(shared.data)])
    this.#changed([...names].filter((name) => JSON.stringify(before[name]) !== JSON.stringify(shared.data[name])))
  }

  /** Drops values whose time is up. */
  #expire(): void {
    const now = Date.now()
    const ended = Object.entries(this.#shared.expires).filter(([, at]) => at <= now).map(([name]) => name)
    if (ended.length) this.#drop(ended)
  }

  #drop(names: string[]): void {
    const shared = this.#shared
    const data = { ...shared.data }
    const expires = { ...shared.expires }
    names.forEach((name) => {
      delete data[name]
      delete expires[name]
    })
    shared.data = data
    shared.expires = expires
    this.#persist()
    this.#changed(names)
  }

  /** Tells every Keeper sharing this state (this one included) which names changed. */
  #changed(names: string[]): void {
    for (const keeper of [...this.#shared.keepers]) {
      for (const name of names) {
        const watchers = keeper.#watchers.get(name)
        if (!watchers?.size) continue
        const value = keeper.#value(name)
        watchers.forEach((fn) => (fn as Watcher<unknown>)(value))
      }
    }
  }

  #persist(): void {
    const { data, expires } = this.#shared
    // Expiry first: another tab reacting to the values then reads the matching expiry.
    this.#write(this.#expiresKey, Object.keys(expires).length ? JSON.stringify(expires) : null)
    this.#write(this.name, JSON.stringify(data))
  }

  #read(key: string): string | null {
    try {
      return this.#storage?.getItem(key) ?? null
    } catch {
      return null
    }
  }

  #write(key: string, value: string | null): void {
    try {
      if (value === null) this.#storage?.removeItem(key)
      else this.#storage?.setItem(key, value)
      if (key === this.name && this.#storage) this.#shared.raw = value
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

/** The time (ms) a value kept now with `expires` ends. */
function expiryTime(expires: Expires): number {
  if (expires instanceof Date) return expires.getTime()
  if (typeof expires === 'number') return Date.now() + expires
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h|d|w)$/.exec(expires.trim())
  if (!match) throw new TypeError(`Unknown duration "${expires}". Use ms, or a number with ms, s, m, h, d or w, such as '7d'.`)
  return Date.now() + Number(match[1]) * UNITS[match[2]!]!
}

function sameBy(by: AddOptions<unknown>['by']): (item: unknown) => unknown {
  if (typeof by === 'function') return by
  if (by !== undefined) return (item) => (item as Record<PropertyKey, unknown> | null)?.[by as PropertyKey]
  return (item) => (typeof item === 'object' && item !== null ? JSON.stringify(item) : item)
}

/** Takes one value out of the address bar without reloading or adding a history entry. */
function removeParam(name: string): void {
  if (typeof history === 'undefined' || typeof history.replaceState !== 'function') return
  const url = new URL(window.location.href)
  url.searchParams.delete(name)
  history.replaceState(history.state, '', url.href)
}
