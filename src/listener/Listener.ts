import { type Pick, type Target, isElement, resolve, resolveRoot } from '../internal/dom.js'
import { InstructionError, parsePick, splitInstruction } from '../internal/instruction.js'

export type EventName = keyof HTMLElementEventMap | (string & {})

/** What a listener can sit on: elements, or the words `window` and `document`. */
export type ListenTarget = Element | Window | Document

type KeyEventName = 'keydown' | 'keyup' | 'keypress'
type EventMapFor<T> = T extends Window ? WindowEventMap : T extends Document ? DocumentEventMap : HTMLElementEventMap

/**
 * The event type a handler receives: the DOM's own type for built-in events (`keydown.escape` is a
 * `KeyboardEvent`), `CustomEvent` otherwise.
 */
export type EventFor<E extends string, T extends ListenTarget = Element> = E extends `${KeyEventName}.${string}`
  ? KeyboardEvent
  : E extends keyof EventMapFor<T>
    ? EventMapFor<T>[E]
    : CustomEvent

/**
 * `element` is what the listener belongs to: the bound element (or window / document), or for a
 * live listener the element that matched the selector (not necessarily `event.target`).
 */
export type Handler<E extends string = string, T extends ListenTarget = Element> = (event: EventFor<E, T>, element: T) => void

/** `"scroll window"` and `"keydown document"` listen on the window and the document. */
export type InstructionTarget<I extends string> = I extends `${string} window` | `${string}:window`
  ? Window
  : I extends `${string} document` | `${string}:document`
    ? Document
    : Element

/** Pulls the event name out of `"click .card"`, `"cards: click .card"` or `"cards:click:all:.card"`. */
export type InstructionEvent<I extends string> = I extends `${infer Head} ${infer Tail}`
  ? Head extends `${string}:`
    ? Tail extends `${infer E} ${string}`
      ? E
      : string
    : Head extends `${string}:${string}`
      ? ColonEvent<I>
      : Head
  : ColonEvent<I>

type ColonEvent<I extends string> = I extends `${infer _Key}:${infer E}:${infer _Rest}`
  ? E
  : I extends `${infer _Key}:${infer E}`
    ? E
    : string

export interface TimingOptions {
  /** Run the handler only once events stop for this many ms, per element. Search boxes, quantity inputs. */
  debounce?: number
  /** Run the handler at most once per this many ms, per element, plus once at the end. Scroll, resize. */
  throttle?: number
}

/** The third argument of `on` with a string: native options, timing, and where to listen. */
export interface OnOptions extends AddEventListenerOptions, TimingOptions {
  /** One listener on `root` that also covers matches added later: re-rendered sections, cart drawers. */
  live?: boolean
  /** Where the selector is searched, and where a live listener sits. Default `document`. */
  root?: string | ParentNode | null
}

export interface ListenOptions<E extends EventName = EventName, T extends ListenTarget = Element> {
  /** Event name, built-in or custom. `keydown.escape` runs only for that key. */
  on: E
  handler: Handler<E, T>
  /** Selector, element, list of elements, `window` or `document`. Leave out to reuse the elements saved under `key`. */
  target?: Target | T
  /** Which matches of a selector to bind. Default `'all'`. Ignored when `delegate` is set. */
  pick?: Pick
  /** Where the selector is searched, and where a delegated listener is attached. Default `document`. */
  root?: string | ParentNode | null
  /** Name for this group of bindings, used by `off`, `emit`, `replace` and `elements`. */
  key?: string
  /**
   * Attach one listener to `root` and match `target` (a selector) when the event fires.
   * Elements added later, such as a re-rendered Shopify section, are covered automatically.
   */
  delegate?: boolean
  options?: AddEventListenerOptions & TimingOptions
}

export type Unsubscribe = () => void

interface Binding {
  key: string | undefined
  /** As written, such as `keydown.escape`. */
  name: string
  /** As dispatched, such as `keydown`. */
  event: string
  handler: Handler<string, ListenTarget>
  /** What `addEventListener` gets: no timing, no `once` (handled here so bindings don't go stale). */
  native: AddEventListenerOptions
  listener: EventListener
  /** Key filter, `once` and timing, then the handler. */
  run: (event: Event, target: ListenTarget) => void
  /** Drops pending debounced or throttled calls. */
  cancel: () => void
  /** Bound elements, or for a delegated binding the node holding the one listener. */
  nodes: EventTarget[]
  delegate: { root: ParentNode; selector: string } | null
}

const NON_BUBBLING = new Set(['focus', 'blur', 'mouseenter', 'mouseleave', 'pointerenter', 'pointerleave', 'load', 'error', 'scroll'])
const EXACT_TARGET = new Set(['mouseenter', 'mouseleave', 'pointerenter', 'pointerleave'])

const KEY_EVENTS = new Set(['keydown', 'keyup', 'keypress'])
const KEY_NAMES: Record<string, string> = {
  esc: 'escape', space: ' ', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', del: 'delete',
}

const LISTEN_FORMAT = '"event selector", "key: event selector", "key:event:pick:selector" with pick all | first | last | one | delegate, or "key:event" to reuse saved elements'

/** `[key: ]event selector`. The space after the key's colon is what sets it apart from the colon form. */
const SHORT_FORM = /^(?:([\w-]+):\s+)?([\w.-]+)\s+(\S[\s\S]*)$/

export class Listener {
  #bindings: Binding[] = []

  /**
   * Adds a listener and returns a function that removes it.
   *
   * @example
   * listener.on({ key: 'cards', on: 'click', target: '.product-card', handler: (e, card) => card.classList.add('active') })
   * listener.on({ on: 'click', target: '[data-remove]', delegate: true, root: '#cart', handler: (e, button) => {} })
   * listener.on('click .product-card', (e, card) => {})              // every match
   * listener.on('cards: click .product-card', (e, card) => {})       // saved as "cards"
   * listener.on('cards:click:first:.product-card', (e, card) => {})  // when you need a pick
   */
  on<E extends EventName>(options: ListenOptions<E, Window> & { target: Window | 'window' }): Unsubscribe
  on<E extends EventName>(options: ListenOptions<E, Document> & { target: Document | 'document' }): Unsubscribe
  on<E extends EventName>(options: ListenOptions<E>): Unsubscribe
  on<I extends string>(
    instruction: I,
    handler: Handler<InstructionEvent<I>, InstructionTarget<I>>,
    options?: OnOptions,
  ): Unsubscribe
  on(input: string | object, handler?: (...args: never[]) => void, options?: OnOptions): Unsubscribe {
    const opts = typeof input === 'string'
      ? this.#parse(input, handler as unknown as Handler<string, ListenTarget> | undefined, options)
      : (input as unknown as ListenOptions<EventName, ListenTarget>)
    const signal = opts.options?.signal
    if (signal?.aborted) return () => {}
    const binding = opts.delegate ? this.#delegated(opts) : this.#direct(opts)
    this.#configure(binding, opts.options ?? {})
    for (const node of binding.nodes) node.addEventListener(binding.event, binding.listener, binding.native)
    this.#bindings.push(binding)
    // An aborted signal removes the native listener; drop the binding with it.
    signal?.addEventListener('abort', () => this.#remove(binding), { once: true })
    return () => this.#remove(binding)
  }

  /**
   * Removes listeners. `"cards"` removes every listener saved under that key,
   * `"cards:click"` only its click listeners. Returns how many were removed.
   */
  off(keyOrKeyEvent: string): number {
    const matches = this.#match(keyOrKeyEvent)
    matches.forEach((binding) => this.#remove(binding))
    return matches.length
  }

  /** Removes every listener this instance added. */
  clear(): void {
    ;[...this.#bindings].forEach((binding) => this.#remove(binding))
  }

  /**
   * Dispatches a bubbling `CustomEvent` on the elements saved under `key`.
   * Pass `index` to dispatch on one of them only.
   *
   * @example listener.emit('cards:activate', { message: 'hello' }, 2)
   */
  emit<T = unknown>(keyEvent: `${string}:${string}`, detail?: T, index?: number): this {
    const [key = '', event = ''] = splitInstruction(keyEvent, 2)
    if (!key || !event) throw new InstructionError(keyEvent, '"key:event"')
    const all = this.elements(key)
    const targets = index === undefined ? all : all.slice(index, index + 1)
    targets.forEach((el) => el.dispatchEvent(new CustomEvent(event, { detail, bubbles: true })))
    return this
  }

  /** Swaps the handler (and optionally the options) of every listener saved under `"key:event"`. */
  replace<I extends `${string}:${string}`>(keyEvent: I, handler: Handler<InstructionEvent<I>>, options?: AddEventListenerOptions & TimingOptions): this {
    for (const binding of this.#match(keyEvent)) {
      binding.nodes.forEach((node) => node.removeEventListener(binding.event, binding.listener, binding.native))
      binding.handler = handler as Handler<string, ListenTarget>
      if (options) this.#configure(binding, options)
      binding.nodes.forEach((node) => node.addEventListener(binding.event, binding.listener, binding.native))
    }
    return this
  }

  /** The elements saved under `key`. For delegated listeners these are the current matches. */
  elements(key: string): Element[] {
    const found = new Set<Element>()
    for (const binding of this.#bindings) {
      if (binding.key !== key) continue
      if (binding.delegate) resolve(binding.delegate.selector, { root: binding.delegate.root }).forEach((el) => found.add(el))
      else binding.nodes.forEach((node) => isElement(node) && found.add(node))
    }
    return [...found]
  }

  /** The keys that currently have listeners. */
  keys(): string[] {
    return [...new Set(this.#bindings.flatMap((b) => (b.key ? [b.key] : [])))]
  }

  #direct(opts: ListenOptions<EventName, ListenTarget>): Binding {
    const global = globalTarget(opts.target)
    const nodes: EventTarget[] = global
      ? [global]
      : opts.target === undefined && opts.key
        ? this.elements(opts.key)
        : resolve(opts.target as Target, { pick: opts.pick ?? 'all', root: resolveRoot(opts.root) })
    const binding = this.#binding(opts, nodes, null)
    binding.listener = (event) => binding.run(event, global ?? (event.currentTarget as Element))
    return binding
  }

  #delegated(opts: ListenOptions<EventName, ListenTarget>): Binding {
    if (globalTarget(opts.target)) {
      throw new TypeError('`live` is for selectors: a window or document listener already covers everything.')
    }
    if (typeof opts.target !== 'string' || !opts.target.trim()) {
      throw new TypeError('A live (delegated) listener needs `target` to be a CSS selector.')
    }
    const root = resolveRoot(opts.root) ?? document
    const selector = opts.target
    const binding = this.#binding(opts, [root as unknown as EventTarget], { root, selector })
    const exact = EXACT_TARGET.has(binding.event)
    binding.listener = (event) => {
      const origin = event.target
      if (!isElement(origin)) return
      const match = exact ? (origin.matches(selector) ? origin : null) : origin.closest(selector)
      if (match && (root as unknown as Node).contains(match)) binding.run(event, match)
    }
    return binding
  }

  #binding(opts: ListenOptions<EventName, ListenTarget>, nodes: EventTarget[], delegate: Binding['delegate']): Binding {
    const { event } = splitEvent(opts.on)
    return {
      key: opts.key,
      name: opts.on,
      event,
      handler: opts.handler as Handler<string, ListenTarget>,
      native: {},
      listener: () => {},
      run: () => {},
      cancel: () => {},
      nodes,
      delegate,
    }
  }

  /** Sets what the native listener gets, and what runs around the handler. */
  #configure(binding: Binding, options: AddEventListenerOptions & TimingOptions): void {
    const { debounce, throttle, once = false, ...native } = options
    if (debounce && throttle) throw new TypeError('Use `debounce` or `throttle`, not both.')
    binding.cancel()
    binding.native = this.#withCapture(binding.event, native, binding.delegate !== null)
    const { key } = splitEvent(binding.name)
    const timed = timing((event, target) => binding.handler(event as never, target as never), debounce, throttle)
    binding.cancel = timed.cancel
    binding.run = (event, target) => {
      if (key !== null && (event as KeyboardEvent).key?.toLowerCase() !== key) return
      if (once) this.#done(binding, target)
      timed.run(event, target)
    }
  }

  /** `once`: a live listener is done after its first match, a direct one per element. */
  #done(binding: Binding, target: ListenTarget): void {
    if (binding.delegate || binding.nodes.length <= 1) return this.#remove(binding, false)
    target.removeEventListener(binding.event, binding.listener, binding.native)
    binding.nodes = binding.nodes.filter((node) => node !== target)
  }

  /** Events that do not bubble only reach a delegated listener in the capture phase. */
  #withCapture(event: string, options: AddEventListenerOptions, delegated: boolean): AddEventListenerOptions {
    if (!delegated || options.capture !== undefined || !NON_BUBBLING.has(event)) return { ...options }
    return { ...options, capture: true }
  }

  #parse(instruction: string, handler: Handler<string, ListenTarget> | undefined, options: OnOptions | undefined): ListenOptions<EventName, ListenTarget> {
    if (!handler) throw new TypeError(`listener.on("${instruction}") needs a handler.`)
    const { live, root, ...rest } = options ?? {}
    const where = { ...(root !== undefined ? { root } : {}), ...(live ? { delegate: true } : {}) }
    const short = SHORT_FORM.exec(instruction.trim())
    if (short) {
      const [, key, event = '', selector = ''] = short
      return { on: event, target: selector, handler, options: rest, ...where, ...(key ? { key } : {}) }
    }
    const [key = '', event = '', pick = '', selector = ''] = splitInstruction(instruction, 4)
    if (!event || /\s/.test(event)) throw new InstructionError(instruction, LISTEN_FORMAT)
    const base = { on: event, handler, options: rest, ...where, ...(key ? { key } : {}) }
    if (!pick && !selector) {
      if (!key) throw new InstructionError(instruction, LISTEN_FORMAT)
      return base
    }
    if (pick === 'delegate') return { ...base, target: selector, delegate: true }
    return { ...base, target: selector, pick: parsePick(pick, instruction, LISTEN_FORMAT) }
  }

  #match(keyOrKeyEvent: string): Binding[] {
    const [key = '', event = ''] = splitInstruction(keyOrKeyEvent, 2)
    return this.#bindings.filter((b) => b.key === key && (!event || b.event === event || b.name === event))
  }

  /** `cancel: false` keeps a pending debounced call, for `once`. */
  #remove(binding: Binding, cancel = true): void {
    const at = this.#bindings.indexOf(binding)
    if (at === -1) return
    this.#bindings.splice(at, 1)
    if (cancel) binding.cancel()
    binding.nodes.forEach((node) => node.removeEventListener(binding.event, binding.listener, binding.native))
  }
}

/** The window or document, for the words `window` and `document` or the objects themselves. */
function globalTarget(target: unknown): Window | Document | null {
  if (typeof window === 'undefined') return null
  if (target === 'window' || target === window) return window
  if (target === 'document' || target === document) return document
  return null
}

/** `keydown.escape` → `keydown` filtered to Escape. A dot in any other event name is left alone. */
function splitEvent(name: string): { event: string; key: string | null } {
  const dot = name.indexOf('.')
  const base = name.slice(0, dot)
  if (dot === -1 || !KEY_EVENTS.has(base)) return { event: name, key: null }
  const key = name.slice(dot + 1).toLowerCase()
  return { event: base, key: KEY_NAMES[key] ?? key }
}

type Run = (event: Event, target: ListenTarget) => void

/** Debounce or throttle per target. Throttle runs at once, then at most once per interval, ending on the last event. */
function timing(call: Run, debounce = 0, throttle = 0): { run: Run; cancel: () => void } {
  const timers = new Map<object, ReturnType<typeof setTimeout>>()
  const cancel = () => {
    timers.forEach((timer) => clearTimeout(timer))
    timers.clear()
  }
  if (debounce > 0) {
    return {
      cancel,
      run: (event, target) => {
        clearTimeout(timers.get(target))
        timers.set(target, setTimeout(() => {
          timers.delete(target)
          call(event, target)
        }, debounce))
      },
    }
  }
  if (throttle > 0) {
    const last = new WeakMap<object, number>()
    const latest = new WeakMap<object, Event>()
    return {
      cancel,
      run: (event, target) => {
        const wait = throttle - (Date.now() - (last.get(target) ?? -Infinity))
        if (wait <= 0 && !timers.has(target)) {
          last.set(target, Date.now())
          call(event, target)
          return
        }
        latest.set(target, event)
        if (timers.has(target)) return
        timers.set(target, setTimeout(() => {
          timers.delete(target)
          last.set(target, Date.now())
          call(latest.get(target)!, target)
        }, Math.max(wait, 0)))
      },
    }
  }
  return { cancel, run: call }
}
