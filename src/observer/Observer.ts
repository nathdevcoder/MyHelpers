import { type Pick, type Target, resolve, resolveRoot } from '../internal/dom.js'
import { InstructionError, parsePick, splitInstruction } from '../internal/instruction.js'

/** `view` is a shorter name for `intersection`. */
export type ObserverType = 'intersection' | 'view' | 'mutation' | 'resize'
type NativeType = 'intersection' | 'mutation' | 'resize'

export type EntryFor<T extends ObserverType> = T extends 'intersection' | 'view'
  ? IntersectionObserverEntry
  : T extends 'mutation'
    ? MutationRecord
    : ResizeObserverEntry

/**
 * Native options, plus `live`. For intersection, `root` may also be a selector; one that is not on the
 * page means nothing is watched (not the whole viewport).
 */
export type OptionsFor<T extends ObserverType> = (T extends 'intersection' | 'view'
  ? Omit<IntersectionObserverInit, 'root'> & { root?: string | Element | Document | null }
  : T extends 'mutation'
    ? MutationObserverInit
    : ResizeObserverOptions) & LiveOption

interface LiveOption {
  /** Also watch matches added to the page later (Load more, section re-renders), with no `refresh` call. */
  live?: boolean
}

export interface WaitForOptions {
  /** Where to look. Default `document`. */
  root?: string | ParentNode
  /** Give up after this many ms and resolve `null`. Default 10000; `0` waits until `clear()`. */
  timeout?: number
}

/** Called once per entry (per record for mutations). `stop()` stops observing that entry's element. */
export type ObserverCallback<T extends ObserverType> = (entry: EntryFor<T>, stop: () => void) => void
/** Gets the element itself, so there is no `entry.isIntersecting` check to write. */
export type ElementHandler = (element: Element, entry: IntersectionObserverEntry) => void
/** With `batch: true`: every change from one burst at once. */
export type BatchCallback = (records: MutationRecord[]) => void

/** What runs, per type. A plain function as the second argument of `observe` is the `callback`. */
export type ObserveHandlers<T extends ObserverType> = T extends 'intersection' | 'view'
  ? {
      callback?: ObserverCallback<T>
      /** Runs when the element comes into view. */
      enter?: ElementHandler
      /** Runs when it leaves view again (never before it first entered). */
      leave?: ElementHandler
      /** Stop watching an element after it first comes into view. Handy for reveal-on-scroll. */
      once?: boolean
    }
  : T extends 'mutation'
    ? { callback: ObserverCallback<'mutation'>; batch?: false } | { callback: BatchCallback; batch: true }
    : { callback: ObserverCallback<T> }

interface Where<T extends ObserverType> {
  type: T
  target: Target
  pick?: Pick
  /** Where the selector is searched. Default `document`. (The intersection root goes in `options.root`.) */
  root?: string | ParentNode | null
  /** Name for this observer. Using a key again replaces the observer saved under it. */
  key?: string
  options?: OptionsFor<T>
}

export type ObserveOptions<T extends ObserverType = ObserverType> = Where<T> & ObserveHandlers<T>

/** Reads the type out of `"view .x"`, `"key: view .x"` or `"key:view:all:.x"`. */
export type InstructionType<I extends string> = I extends `${infer Head} ${infer Tail}`
  ? Head extends `${string}:`
    ? Tail extends `${infer T extends ObserverType} ${string}`
      ? T
      : ObserverType
    : Head extends ObserverType
      ? Head
      : ColonType<I>
  : ColonType<I>

type ColonType<I extends string> = I extends `${infer _Key}:${infer T extends ObserverType}:${infer _Rest}` ? T : ObserverType

interface Handlers {
  callback?: (entry: unknown, stop: () => void) => void
  enter?: ElementHandler
  leave?: ElementHandler
  once: boolean
  batch: boolean
}

interface Entry {
  type: NativeType
  native: IntersectionObserver | MutationObserver | ResizeObserver
  elements: Element[]
  handlers: Handlers
  options: OptionsFor<ObserverType> | undefined
  /** `options` without `live` and `root`, as the native observer takes them. */
  nativeOptions: Record<string, unknown>
  /** Watches the page for new matches when `live` is on. */
  live: MutationObserver | null
  /** The intersection root selector matched nothing, so nothing is watched. */
  rootMissing: boolean
  /** How the elements were found, so `refresh` can look again. */
  query: { target: string; pick: Pick; root: string | ParentNode | null | undefined } | null
  /** Elements stopped by `once`, `stop()` or `unobserve`, which `refresh` must not bring back. */
  finished: WeakSet<Element>
  entered: WeakSet<Element>
}

const TYPES = new Set<string>(['intersection', 'view', 'mutation', 'resize'])
const OBSERVE_FORMAT = '"type selector", "key: type selector" or "key:type:pick:selector", with type intersection | view | mutation | resize and pick all | first | last | one'
/** `[key: ]type selector`. The type must be one of the four words, so a colon string never matches. */
const SHORT_FORM = /^(?:([\w-]+):\s+)?(intersection|view|mutation|resize)\s+(\S[\s\S]*)$/

export class Observer {
  #keyed = new Map<string, Entry>()
  #all = new Set<Entry>()
  #waits = new Set<() => void>()

  /**
   * Starts observing and returns a function that disconnects the observer.
   *
   * @example
   * observer.observe('reveal: view .product', { once: true, enter: (el) => el.classList.add('is-in') })
   * observer.observe('cart: mutation #cart-items', { batch: true, callback: updateBadge })
   * observer.observe('resize .card', (entry) => {})
   */
  observe<T extends ObserverType>(options: ObserveOptions<T>): () => void
  observe<I extends string>(
    instruction: I,
    handlers: ObserverCallback<InstructionType<I>> | ObserveHandlers<InstructionType<I>>,
    options?: OptionsFor<InstructionType<I>>,
  ): () => void
  observe(input: string | ObserveOptions, handlers?: unknown, options?: OptionsFor<ObserverType>): () => void {
    const opts = typeof input === 'string' ? this.#parse(input, handlers, options) : input
    const type = nativeType(opts.type)
    const checked = check(type, opts as unknown as Partial<Handlers>)
    const pick = opts.pick ?? 'all'
    const elements = resolve(opts.target, { pick, root: resolveRoot(opts.root) })
    const query = typeof opts.target === 'string' ? { target: opts.target, pick, root: opts.root } : null
    const entry = this.#create(type, elements, checked, opts.options, query, new WeakSet())
    if (opts.key) this.disconnect(opts.key)
    this.#all.add(entry)
    if (opts.key) this.#keyed.set(opts.key, entry)
    return () => this.#disconnect(entry)
  }

  /**
   * Starts watching matches added since, such as products from "Load more", and drops elements no
   * longer on the page. Elements that `once`, `stop()` or `unobserve` finished stay finished.
   * Returns the elements now watched.
   */
  refresh(key: string): Element[] {
    const entry = this.#keyed.get(key.replace(/^@/, ''))
    return entry ? this.#refresh(entry) : []
  }

  /**
   * Resolves with the first element matching `selector` once it is on the page: at once if it already
   * is, otherwise when it is added or gets the classes or attributes the selector asks for. Resolves
   * `null` after `timeout` ms (default 10000; `0` waits until `clear()`).
   *
   * @example
   * const widget = await observer.waitFor('.jdgm-widget')   // a review app that loads late
   * widget?.classList.add('styled')
   */
  waitFor<E extends Element = Element>(selector: string, { root, timeout = 10_000 }: WaitForOptions = {}): Promise<E | null> {
    const find = () => (resolveRoot(root) ?? document).querySelector<E>(selector)
    const found = find()
    if (found) return Promise.resolve(found)
    need('MutationObserver')
    return new Promise((done) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      const finish = (element: E | null) => {
        watcher.disconnect()
        clearTimeout(timer)
        this.#waits.delete(cancel)
        done(element)
      }
      const cancel = () => finish(null)
      const watcher = new MutationObserver(() => {
        const element = find()
        if (element) finish(element)
      })
      watcher.observe(document, { childList: true, subtree: true, attributes: true })
      if (timeout > 0) timer = setTimeout(cancel, timeout)
      this.#waits.add(cancel)
    })
  }

  #refresh(entry: Entry): Element[] {
    if (entry.rootMissing) return []
    entry.elements.filter((el) => !el.isConnected).forEach((el) => this.#unobserve(entry, el))
    if (entry.query) {
      const { target, pick, root } = entry.query
      for (const el of resolve(target, { pick, root: resolveRoot(root) })) {
        if (entry.elements.includes(el) || entry.finished.has(el)) continue
        entry.elements.push(el)
        this.#watch(entry, el)
      }
    }
    return [...entry.elements]
  }

  /** Stops observing one element (or the element at `index`) of the observer saved under `key`. */
  unobserve(key: string, elementOrIndex: Element | number): this {
    const entry = this.#keyed.get(key)
    if (!entry) return this
    const element = typeof elementOrIndex === 'number' ? entry.elements[elementOrIndex] : elementOrIndex
    if (element) this.#finish(entry, element)
    return this
  }

  /** Disconnects the observer saved under `key`. `reset` runs on each of its elements first. */
  disconnect(key: string, reset?: (element: Element) => void): this {
    const entry = this.#keyed.get(key)
    if (entry) {
      if (reset) entry.elements.forEach((el) => reset(el))
      this.#disconnect(entry)
    }
    return this
  }

  /**
   * Restarts the observer saved under `key` on the same elements, optionally with new handlers
   * or options. `reset` runs on each element before it restarts.
   */
  reobserve<T extends ObserverType>(
    key: string,
    changes: {
      callback?: ObserverCallback<T> | BatchCallback
      enter?: ElementHandler
      leave?: ElementHandler
      options?: OptionsFor<T>
      reset?: (element: Element) => void
    } = {},
  ): this {
    const old = this.#keyed.get(key)
    if (!old) return this
    const { reset, options, ...replaced } = changes
    const handlers = check(old.type, { ...old.handlers, ...definedOnly(replaced) } as Partial<Handlers>)
    if (reset) old.elements.forEach((el) => reset(el))
    this.#disconnect(old)
    const entry = this.#create(old.type, old.elements, handlers, (options as OptionsFor<ObserverType>) ?? old.options, old.query, old.finished)
    this.#all.add(entry)
    this.#keyed.set(key, entry)
    return this
  }

  /** The elements the observer saved under `key` is watching. */
  elements(key: string): Element[] {
    return [...(this.#keyed.get(key)?.elements ?? [])]
  }

  keys(): string[] {
    return [...this.#keyed.keys()]
  }

  /** Disconnects every observer this instance created. */
  clear(): void {
    ;[...this.#all].forEach((entry) => this.#disconnect(entry))
    ;[...this.#waits].forEach((cancel) => cancel())
  }

  #create(
    type: NativeType,
    elements: Element[],
    handlers: Handlers,
    options: OptionsFor<ObserverType> | undefined,
    query: Entry['query'],
    finished: WeakSet<Element>,
  ): Entry {
    const { live = false, root, ...nativeOptions } = (options ?? {}) as OptionsFor<'intersection'>
    if (live && !query) throw new TypeError('`live` needs the target as a selector, so new matches can be found.')
    // The intersection root: a selector that matches nothing watches nothing, rather than the viewport.
    const resolvedRoot = typeof root === 'string' ? document.querySelector(root) : root
    const rootMissing = type === 'intersection' && typeof root === 'string' && !resolvedRoot
    const entry = {
      type,
      elements: rootMissing ? [] : [...elements],
      handlers,
      options,
      nativeOptions,
      live: null,
      rootMissing,
      query,
      finished,
      entered: new WeakSet(),
    } as unknown as Entry
    // A mutation record's target may be a descendant of the element being watched.
    const stopFor = (node: Node) => () => {
      const element = entry.elements.find((el) => el === node || el.contains(node))
      if (element) this.#finish(entry, element)
    }
    const callback = handlers.callback

    if (type === 'intersection') {
      need('IntersectionObserver')
      entry.native = new IntersectionObserver((items) => {
        for (const item of items) {
          const element = item.target
          callback?.(item, stopFor(element))
          if (item.isIntersecting) {
            entry.entered.add(element)
            handlers.enter?.(element, item)
            if (handlers.once) this.#finish(entry, element)
          } else if (entry.entered.has(element)) {
            entry.entered.delete(element)
            handlers.leave?.(element, item)
          }
        }
      }, { ...nativeOptions, ...(resolvedRoot ? { root: resolvedRoot } : {}) })
    } else if (type === 'mutation') {
      need('MutationObserver')
      entry.native = new MutationObserver((records) => {
        if (handlers.batch) (callback as unknown as BatchCallback)(records)
        else records.forEach((record) => callback?.(record, stopFor(record.target)))
      })
    } else {
      need('ResizeObserver')
      entry.native = new ResizeObserver((items) => items.forEach((item) => callback?.(item, stopFor(item.target))))
    }
    entry.elements.forEach((el) => this.#watch(entry, el))
    if (live) {
      need('MutationObserver')
      // Elements added or removed anywhere: look again. Class and text changes are ignored.
      entry.live = new MutationObserver((records) => {
        if (records.some((r) => hasElement(r.addedNodes) || hasElement(r.removedNodes))) this.#refresh(entry)
      })
      entry.live.observe(document, { childList: true, subtree: true })
    }
    return entry
  }

  #watch(entry: Entry, element: Element): void {
    if (entry.type === 'mutation') {
      ;(entry.native as MutationObserver).observe(element, mutationDefaults(entry.nativeOptions as MutationObserverInit))
    } else if (entry.type === 'resize') {
      ;(entry.native as ResizeObserver).observe(element, entry.nativeOptions as ResizeObserverOptions)
    } else {
      ;(entry.native as IntersectionObserver).observe(element)
    }
  }

  #finish(entry: Entry, element: Element): void {
    entry.finished.add(element)
    this.#unobserve(entry, element)
  }

  #unobserve(entry: Entry, element: Element): void {
    const at = entry.elements.indexOf(element)
    if (at === -1) return
    entry.elements.splice(at, 1)
    if (entry.type === 'mutation') {
      // MutationObserver cannot drop a single node: restart it on the remaining ones.
      entry.native.disconnect()
      entry.elements.forEach((el) => this.#watch(entry, el))
    } else {
      ;(entry.native as IntersectionObserver | ResizeObserver).unobserve(element)
    }
  }

  #disconnect(entry: Entry): void {
    entry.native.disconnect()
    entry.live?.disconnect()
    this.#all.delete(entry)
    for (const [key, value] of this.#keyed) if (value === entry) this.#keyed.delete(key)
  }

  #parse(instruction: string, handlers: unknown, options: OptionsFor<ObserverType> | undefined): ObserveOptions {
    if (!handlers) throw new TypeError(`observer.observe("${instruction}") needs a callback or handlers.`)
    const given = typeof handlers === 'function' ? { callback: handlers } : (handlers as object)
    let key = ''
    let type = ''
    let pick: Pick = 'all'
    let selector = ''
    const short = SHORT_FORM.exec(instruction.trim())
    if (short) {
      ;[, key = '', type = '', selector = ''] = short
    } else {
      const [k = '', t = '', p = '', s = ''] = splitInstruction(instruction, 4)
      if (!TYPES.has(t) || !s) throw new InstructionError(instruction, OBSERVE_FORMAT)
      ;[key, type, pick, selector] = [k, t, parsePick(p, instruction, OBSERVE_FORMAT), s]
    }
    return {
      ...given,
      type,
      target: selector,
      pick,
      ...(key ? { key } : {}),
      ...(options ? { options } : {}),
    } as unknown as ObserveOptions
  }
}

function nativeType(type: string): NativeType {
  if (type === 'view') return 'intersection'
  if (type === 'intersection' || type === 'mutation' || type === 'resize') return type
  throw new TypeError(`Unknown observer type "${type}". Use intersection, view, mutation or resize.`)
}

/** Keeps the handlers that make sense for the type, and says clearly when something doesn't. */
function check(type: NativeType, given: Partial<Handlers>): Handlers {
  const { callback, enter, leave, once = false, batch = false } = given
  if (type === 'intersection') {
    if (!callback && !enter && !leave) throw new TypeError('An intersection (view) observer needs `callback`, `enter` or `leave`.')
  } else {
    if (enter || leave || once) throw new TypeError('`enter`, `leave` and `once` only work with intersection (view).')
    if (!callback) throw new TypeError(`A ${type} observer needs a \`callback\`.`)
  }
  if (batch && type !== 'mutation') throw new TypeError('`batch` only works with mutation.')
  return { callback, enter, leave, once, batch }
}

function hasElement(nodes: NodeList): boolean {
  for (const node of nodes) if (node.nodeType === Node.ELEMENT_NODE) return true
  return false
}

function definedOnly<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>
}

/** MutationObserver throws unless one of childList / attributes / characterData is set. */
function mutationDefaults(options: MutationObserverInit): MutationObserverInit {
  if ((options.childList || options.attributes || options.characterData || options.attributeFilter || options.attributeOldValue || options.characterDataOldValue)) {
    return options
  }
  return { childList: true, subtree: true, ...options }
}

function need(name: 'IntersectionObserver' | 'MutationObserver' | 'ResizeObserver'): void {
  if (typeof (globalThis as Record<string, unknown>)[name] !== 'function') {
    throw new Error(`${name} is not available in this environment.`)
  }
}
