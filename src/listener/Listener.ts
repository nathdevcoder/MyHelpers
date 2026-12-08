import { type Pick, type Target, isElement, resolve, resolveRoot } from '../internal/dom'
import { InstructionError, parsePick, splitInstruction } from '../internal/instruction'

export type EventName = keyof HTMLElementEventMap | (string & {})

/** The event type a handler receives: the DOM's own type for built-in events, `CustomEvent` otherwise. */
export type EventFor<E extends string> = E extends keyof HTMLElementEventMap ? HTMLElementEventMap[E] : CustomEvent

/**
 * `element` is the element the listener belongs to: the bound element, or for a delegated
 * listener the element that matched the selector (not necessarily `event.target`).
 */
export type Handler<E extends string = string> = (event: EventFor<E>, element: Element) => void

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

export interface ListenOptions<E extends EventName = EventName> {
  /** Event name, built-in or custom. */
  on: E
  handler: Handler<E>
  /** Selector, element or list of elements. Leave out to reuse the elements saved under `key`. */
  target?: Target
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
  options?: AddEventListenerOptions
}

export type Unsubscribe = () => void

interface Binding {
  key: string | undefined
  event: string
  handler: Handler
  options: AddEventListenerOptions
  listener: EventListener
  /** Bound elements, or for a delegated binding the node holding the one listener. */
  nodes: EventTarget[]
  delegate: { root: ParentNode; selector: string } | null
}

const NON_BUBBLING = new Set(['focus', 'blur', 'mouseenter', 'mouseleave', 'pointerenter', 'pointerleave', 'load', 'error', 'scroll'])
const EXACT_TARGET = new Set(['mouseenter', 'mouseleave', 'pointerenter', 'pointerleave'])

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
  on<E extends EventName>(options: ListenOptions<E>): Unsubscribe
  on<I extends string>(instruction: I, handler: Handler<InstructionEvent<I>>, options?: AddEventListenerOptions): Unsubscribe
  on(input: string | ListenOptions, handler?: Handler, options?: AddEventListenerOptions): Unsubscribe {
    const opts = typeof input === 'string' ? this.#parse(input, handler, options) : input
    const binding = opts.delegate ? this.#delegated(opts) : this.#direct(opts)
    for (const node of binding.nodes) node.addEventListener(binding.event, binding.listener, binding.options)
    this.#bindings.push(binding)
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
  replace<I extends `${string}:${string}`>(keyEvent: I, handler: Handler<InstructionEvent<I>>, options?: AddEventListenerOptions): this {
    for (const binding of this.#match(keyEvent)) {
      binding.nodes.forEach((node) => node.removeEventListener(binding.event, binding.listener, binding.options))
      binding.handler = handler as Handler
      if (options) binding.options = this.#withCapture(binding.event, options, binding.delegate !== null)
      binding.nodes.forEach((node) => node.addEventListener(binding.event, binding.listener, binding.options))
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

  #direct(opts: ListenOptions): Binding {
    const root = resolveRoot(opts.root)
    const nodes = opts.target === undefined && opts.key
      ? this.elements(opts.key)
      : resolve(opts.target, { pick: opts.pick ?? 'all', root })
    const binding: Binding = {
      key: opts.key,
      event: opts.on,
      handler: opts.handler as Handler,
      options: { ...opts.options },
      nodes,
      delegate: null,
      listener: (event) => binding.handler(event as never, event.currentTarget as Element),
    }
    return binding
  }

  #delegated(opts: ListenOptions): Binding {
    if (typeof opts.target !== 'string' || !opts.target.trim()) {
      throw new TypeError('A delegated listener needs `target` to be a CSS selector.')
    }
    const root = resolveRoot(opts.root) ?? document
    const selector = opts.target
    const exact = EXACT_TARGET.has(opts.on)
    const binding: Binding = {
      key: opts.key,
      event: opts.on,
      handler: opts.handler as Handler,
      options: this.#withCapture(opts.on, opts.options ?? {}, true),
      nodes: [root as unknown as EventTarget],
      delegate: { root, selector },
      listener: (event) => {
        const origin = event.target
        if (!isElement(origin)) return
        const match = exact ? (origin.matches(selector) ? origin : null) : origin.closest(selector)
        if (match && (root as unknown as Node).contains(match)) binding.handler(event as never, match)
      },
    }
    return binding
  }

  /** Events that do not bubble only reach a delegated listener in the capture phase. */
  #withCapture(event: string, options: AddEventListenerOptions, delegated: boolean): AddEventListenerOptions {
    if (!delegated || options.capture !== undefined || !NON_BUBBLING.has(event)) return { ...options }
    return { ...options, capture: true }
  }

  #parse(instruction: string, handler: Handler | undefined, options: AddEventListenerOptions | undefined): ListenOptions {
    if (!handler) throw new TypeError(`listener.on("${instruction}") needs a handler.`)
    const short = SHORT_FORM.exec(instruction.trim())
    if (short) {
      const [, key, event = '', selector = ''] = short
      return { on: event, target: selector, handler, options: options ?? {}, ...(key ? { key } : {}) }
    }
    const [key = '', event = '', pick = '', selector = ''] = splitInstruction(instruction, 4)
    if (!event || /\s/.test(event)) throw new InstructionError(instruction, LISTEN_FORMAT)
    const base = { on: event, handler, options: options ?? {}, ...(key ? { key } : {}) }
    if (!pick && !selector) {
      if (!key) throw new InstructionError(instruction, LISTEN_FORMAT)
      return base
    }
    if (pick === 'delegate') return { ...base, target: selector, delegate: true }
    return { ...base, target: selector, pick: parsePick(pick, instruction, LISTEN_FORMAT) }
  }

  #match(keyOrKeyEvent: string): Binding[] {
    const [key = '', event = ''] = splitInstruction(keyOrKeyEvent, 2)
    return this.#bindings.filter((b) => b.key === key && (!event || b.event === event))
  }

  #remove(binding: Binding): void {
    const at = this.#bindings.indexOf(binding)
    if (at === -1) return
    this.#bindings.splice(at, 1)
    binding.nodes.forEach((node) => node.removeEventListener(binding.event, binding.listener, binding.options))
  }
}
