import { type Pick, type Target, isElement, resolve, resolveRoot } from '../internal/dom'
import { InstructionError, parsePick, splitInstruction } from '../internal/instruction'

export type ObserverType = 'intersection' | 'mutation' | 'resize'

export type EntryFor<T extends ObserverType> = T extends 'intersection'
  ? IntersectionObserverEntry
  : T extends 'mutation'
    ? MutationRecord
    : ResizeObserverEntry

/** Native options. For intersection, `root` may also be a selector. */
export type OptionsFor<T extends ObserverType> = T extends 'intersection'
  ? Omit<IntersectionObserverInit, 'root'> & { root?: string | Element | Document | null }
  : T extends 'mutation'
    ? MutationObserverInit
    : ResizeObserverOptions

export type ObserverCallback<T extends ObserverType> = (entry: EntryFor<T>, stop: () => void) => void

export interface ObserveOptions<T extends ObserverType = ObserverType> {
  type: T
  /** Called once per entry (per record for mutations). `stop()` stops observing that entry's element. */
  callback: ObserverCallback<T>
  target: Target
  pick?: Pick
  /** Where the selector is searched. Default `document`. (The intersection root goes in `options.root`.) */
  root?: string | ParentNode | null
  /** Name for this observer. Using a key again replaces the observer saved under it. */
  key?: string
  options?: OptionsFor<T>
  /** Intersection only: stop observing an element after it first becomes visible. Handy for reveal-on-scroll. */
  once?: boolean
}

export type InstructionType<I extends string> = I extends `${infer _Key}:${infer T extends ObserverType}:${infer _Rest}` ? T : ObserverType

interface Entry {
  type: ObserverType
  native: IntersectionObserver | MutationObserver | ResizeObserver
  elements: Element[]
  callback: ObserverCallback<ObserverType>
  options: OptionsFor<ObserverType> | undefined
  once: boolean
}

const TYPES = new Set<string>(['intersection', 'mutation', 'resize'])
const OBSERVE_FORMAT = '"key:type:pick:selector" with type intersection | mutation | resize and pick all | first | last | one'

export class Observer {
  #keyed = new Map<string, Entry>()
  #all = new Set<Entry>()

  /**
   * Starts observing and returns a function that disconnects the observer.
   *
   * @example
   * observer.observe({ type: 'intersection', target: '.reveal', once: true, callback: (entry) => entry.isIntersecting && entry.target.classList.add('in') })
   * observer.observe('area:resize:all:.area', (entry) => {})
   */
  observe<T extends ObserverType>(options: ObserveOptions<T>): () => void
  observe<I extends string>(instruction: I, callback: ObserverCallback<InstructionType<I>>, options?: OptionsFor<InstructionType<I>>): () => void
  observe(input: string | ObserveOptions, callback?: ObserverCallback<ObserverType>, options?: OptionsFor<ObserverType>): () => void {
    const opts = typeof input === 'string' ? this.#parse(input, callback, options) : input
    if (opts.key) this.disconnect(opts.key)
    const elements = resolve(opts.target, { pick: opts.pick ?? 'all', root: resolveRoot(opts.root) })
    const entry = this.#create(opts.type, elements, opts.callback as ObserverCallback<ObserverType>, opts.options, !!opts.once)
    this.#all.add(entry)
    if (opts.key) this.#keyed.set(opts.key, entry)
    return () => this.#disconnect(entry)
  }

  /** Stops observing one element (or the element at `index`) of the observer saved under `key`. */
  unobserve(key: string, elementOrIndex: Element | number): this {
    const entry = this.#keyed.get(key)
    if (!entry) return this
    const element = typeof elementOrIndex === 'number' ? entry.elements[elementOrIndex] : elementOrIndex
    if (element) this.#unobserve(entry, element)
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
   * Restarts the observer saved under `key` on the same elements, optionally with a new callback
   * or options. `reset` runs on each element before it restarts.
   */
  reobserve<T extends ObserverType>(key: string, changes: { callback?: ObserverCallback<T>; options?: OptionsFor<T>; reset?: (element: Element) => void } = {}): this {
    const old = this.#keyed.get(key)
    if (!old) return this
    if (changes.reset) old.elements.forEach((el) => changes.reset?.(el))
    this.#disconnect(old)
    const entry = this.#create(
      old.type,
      old.elements,
      (changes.callback as ObserverCallback<ObserverType>) ?? old.callback,
      (changes.options as OptionsFor<ObserverType>) ?? old.options,
      old.once,
    )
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
  }

  #create(type: ObserverType, elements: Element[], callback: ObserverCallback<ObserverType>, options: OptionsFor<ObserverType> | undefined, once: boolean): Entry {
    const entry = { type, elements: [...elements], callback, options, once } as Entry
    const stopFor = (target: Node) => () => {
      if (isElement(target)) this.#unobserve(entry, target)
    }

    if (type === 'intersection') {
      need('IntersectionObserver')
      const { root, ...rest } = (options ?? {}) as OptionsFor<'intersection'>
      const resolvedRoot = typeof root === 'string' ? document.querySelector(root) : root
      entry.native = new IntersectionObserver((entries) => {
        for (const item of entries) {
          callback(item, stopFor(item.target))
          if (once && item.isIntersecting) this.#unobserve(entry, item.target)
        }
      }, { ...rest, ...(resolvedRoot ? { root: resolvedRoot } : {}) })
    } else if (type === 'mutation') {
      need('MutationObserver')
      entry.native = new MutationObserver((records) => records.forEach((record) => callback(record, stopFor(record.target))))
    } else {
      need('ResizeObserver')
      entry.native = new ResizeObserver((entries) => entries.forEach((item) => callback(item, stopFor(item.target))))
    }
    entry.elements.forEach((el) => this.#watch(entry, el))
    return entry
  }

  #watch(entry: Entry, element: Element): void {
    if (entry.type === 'mutation') {
      ;(entry.native as MutationObserver).observe(element, mutationDefaults(entry.options as MutationObserverInit | undefined))
    } else if (entry.type === 'resize') {
      ;(entry.native as ResizeObserver).observe(element, entry.options as ResizeObserverOptions | undefined)
    } else {
      ;(entry.native as IntersectionObserver).observe(element)
    }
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
    this.#all.delete(entry)
    for (const [key, value] of this.#keyed) if (value === entry) this.#keyed.delete(key)
  }

  #parse(instruction: string, callback: ObserverCallback<ObserverType> | undefined, options: OptionsFor<ObserverType> | undefined): ObserveOptions {
    if (!callback) throw new TypeError(`observer.observe("${instruction}") needs a callback.`)
    const [key = '', type = '', pick = '', selector = ''] = splitInstruction(instruction, 4)
    if (!TYPES.has(type) || !selector) throw new InstructionError(instruction, OBSERVE_FORMAT)
    return {
      type: type as ObserverType,
      callback,
      target: selector,
      pick: parsePick(pick, instruction, OBSERVE_FORMAT),
      ...(key ? { key } : {}),
      ...(options ? { options } : {}),
    }
  }
}

/** MutationObserver throws unless one of childList / attributes / characterData is set. */
function mutationDefaults(options: MutationObserverInit | undefined): MutationObserverInit {
  if (options && (options.childList || options.attributes || options.characterData || options.attributeFilter || options.attributeOldValue || options.characterDataOldValue)) {
    return options
  }
  return { childList: true, subtree: true, ...options }
}

function need(name: 'IntersectionObserver' | 'MutationObserver' | 'ResizeObserver'): void {
  if (typeof (globalThis as Record<string, unknown>)[name] !== 'function') {
    throw new Error(`${name} is not available in this environment.`)
  }
}
