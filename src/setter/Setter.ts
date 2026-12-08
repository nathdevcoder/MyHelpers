import { type Pick, type Target, pickFrom, resolve, resolveRoot } from '../internal/dom'
import { InstructionError, splitInstruction } from '../internal/instruction'

export type Breakpoint = 'sm' | 'md' | 'lg' | 'xl' | 'xxl'
export type Breakpoints = Record<Breakpoint, number>

/** Same widths as Bootstrap, and as the `styles/` SCSS breakpoints. */
export const DEFAULT_BREAKPOINTS: Readonly<Breakpoints> = Object.freeze({ sm: 576, md: 768, lg: 992, xl: 1200, xxl: 1400 })

/** A width range. `min` is inclusive, `max` exclusive; `outside` inverts the range. */
export interface MediaRange {
  min?: Breakpoint | number
  max?: Breakpoint | number
  outside?: boolean
}

/** `min:lg`, `max:md`, `between:md:xl`, `around:md:xl` (outside the range). v1's `between::md:xl` also works. */
export type MediaInstruction =
  | `${'min' | 'max'}:${Breakpoint}`
  | `${'between' | 'around'}:${Breakpoint}:${Breakpoint}`
  | `${'between' | 'around'}::${Breakpoint}:${Breakpoint}`

export interface MediaHandlers {
  /** Runs when the range matches: on the call, and with `watch` whenever it starts matching again. */
  enter?: () => void
  /** With `watch`, runs whenever the range stops matching. */
  leave?: () => void
  /** Keep reacting to viewport changes until the returned function is called. Default `false`. */
  watch?: boolean
}

export type StyleMap = {
  [K in keyof CSSStyleDeclaration as CSSStyleDeclaration[K] extends string ? K : never]?: string
} & { [custom: `--${string}`]: string }

export interface SelectOptions {
  pick?: Pick
  root?: string | ParentNode | null
  /** Save the matched elements under this name, to reuse with `get('name')` or `"name:_all"`. */
  key?: string
}

export type DisplayValue = 'show' | 'hide' | 'toggle' | (string & {})

const PICKS = new Set(['all', 'first', 'last', 'one', '_all', '_first', '_last', '_one'])
const ELEMENT_FORMAT = '"key:pick:selector" to select, or "key:_pick" to reuse saved elements (pick = all | first | last)'

/** `"@key"`: no CSS selector starts with `@`, so it cannot be mistaken for one. */
const SAVED_FORM = /^@([\w-]+)$/
/** `"key: selector"`: the space after the colon sets it apart from a pseudo-class such as `li:hover`. */
const NAMED_FORM = /^([\w-]+):\s+(\S[\s\S]*)$/

export class Setter {
  #breakpoints: Breakpoints = { ...DEFAULT_BREAKPOINTS }
  #saved = new Map<string, Element[]>()
  /** How each saved group was found, so `refresh` can find it again. */
  #queries = new Map<string, { selector: string; options: SelectOptions }>()
  #hiddenDisplay = new WeakMap<Element, string>()

  get breakpoints(): Readonly<Breakpoints> {
    return { ...this.#breakpoints }
  }

  setBreakpoints(breakpoints: Partial<Breakpoints>): this {
    this.#breakpoints = { ...this.#breakpoints, ...breakpoints }
    return this
  }

  /** The CSS media query for a range, e.g. `(min-width: 992px) and (max-width: 1399.98px)`. */
  toMediaQuery(range: MediaRange | MediaInstruction): string {
    const { min, max, outside } = this.#range(range)
    const parts: string[] = []
    if (min !== undefined) parts.push(`(min-width: ${min}px)`)
    if (max !== undefined) parts.push(`(max-width: ${max - 0.02}px)`)
    const query = parts.join(' and ') || 'all'
    return outside ? `not all and ${query}` : query
  }

  /** Whether a viewport `width` falls in the range. */
  matches(range: MediaRange | MediaInstruction, width: number = window.innerWidth): boolean {
    const { min, max, outside } = this.#range(range)
    const inside = (min === undefined || width >= min) && (max === undefined || width < max)
    return outside ? !inside : inside
  }

  /**
   * Runs code for a viewport width range. A plain function runs once, if the range matches now (v1 behaviour).
   * With `{ enter, leave, watch: true }` it keeps reacting until the returned function is called.
   *
   * @example
   * setter.media('min:lg', () => initDesktopMenu())
   * const stop = setter.media({ max: 'md' }, { enter: openDrawerMode, leave: closeDrawerMode, watch: true })
   */
  media(range: MediaRange | MediaInstruction, run: (() => void) | MediaHandlers): () => void {
    const { enter, leave, watch = false } = typeof run === 'function' ? { enter: run } : run
    if (typeof window.matchMedia !== 'function') {
      if (this.matches(range)) enter?.()
      return () => {}
    }
    const list = window.matchMedia(this.toMediaQuery(range))
    if (list.matches) enter?.()
    if (!watch) return () => {}
    const onChange = (event: MediaQueryListEvent) => (event.matches ? enter?.() : leave?.())
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }

  /**
   * Finds elements. A string is a CSS selector, or one of:
   * `"cards: .product-card"` selects and saves under `cards`, `"@cards"` reads the saved ones.
   * Colon instructions do the same with a pick: `"cards:first:.product-card"`, `"cards:_first"`.
   */
  select(target: Target, options: SelectOptions = {}): Element[] {
    if (typeof target === 'string') {
      if (target.trim().startsWith('@')) {
        const saved = SAVED_FORM.exec(target.trim())
        if (!saved) throw new InstructionError(target, '"@key" (use { pick } to take the first or last)')
        return this.get(saved[1]!, options.pick)
      }
      const instruction = this.#instruction(target)
      if (instruction?.fromSaved) return this.get(instruction.key, instruction.pick)
      if (instruction) return this.select(instruction.selector, { ...options, pick: instruction.pick, key: instruction.key || options.key })
      const named = NAMED_FORM.exec(target.trim())
      if (named) return this.select(named[2]!, { ...options, key: named[1]! })
    }
    const elements = resolve(target, { pick: options.pick ?? 'all', root: resolveRoot(options.root) })
    if (options.key) {
      this.#saved.set(options.key, elements)
      if (typeof target === 'string') this.#queries.set(options.key, { selector: target, options })
      else this.#queries.delete(options.key)
    }
    return elements
  }

  /**
   * Finds a saved group again with the selector it was saved with, e.g. after a section re-renders.
   * A group saved from elements rather than a selector just drops the ones no longer on the page.
   */
  refresh(key: string): Element[] {
    const name = key.replace(/^@/, '')
    const query = this.#queries.get(name)
    if (!query) {
      const kept = this.get(name).filter((el) => el.isConnected)
      if (this.#saved.has(name)) this.#saved.set(name, kept)
      return [...kept]
    }
    const { root } = query.options
    // A root selector that no longer matches means nothing to find, not "search the whole page".
    if (typeof root === 'string' && !document.querySelector(root)) {
      this.#saved.set(name, [])
      return []
    }
    return this.select(query.selector, query.options)
  }

  /** Elements saved under `key`. */
  get(key: string, pick: Pick = 'all'): Element[] {
    return pickFrom(this.#saved.get(key) ?? [], pick)
  }

  forget(key: string): boolean {
    this.#queries.delete(key)
    return this.#saved.delete(key)
  }

  keys(): string[] {
    return [...this.#saved.keys()]
  }

  /** Runs `fn` on each element. */
  set(target: Target, fn: (element: Element, index: number) => void, options?: SelectOptions): this {
    this.select(target, options).forEach(fn)
    return this
  }

  /** Sets the text of each element. The value is never read as HTML. */
  text(target: Target, value: string | number, options?: SelectOptions): this {
    for (const el of this.select(target, options)) el.textContent = String(value)
    return this
  }

  /** Adds or removes one class. `force` true adds, false removes; leave it out to flip. */
  toggleClass(target: Target, name: string, force?: boolean, options?: SelectOptions): this {
    for (const el of this.select(target, options)) el.classList.toggle(name, force)
    return this
  }

  /**
   * Sets an attribute. `null` removes it. For attributes such as `disabled` or `hidden`, `true` adds and
   * `false` removes; `aria-*` and `data-*` attributes keep booleans as the text "true" or "false".
   */
  attr(target: Target, name: string, value: string | number | boolean | null, options?: SelectOptions): this {
    const keepsBooleans = /^(aria|data)-/i.test(name)
    for (const el of this.select(target, options)) {
      if (value === null || (value === false && !keepsBooleans)) el.removeAttribute(name)
      else el.setAttribute(name, value === true && !keepsBooleans ? '' : String(value))
    }
    return this
  }

  /** Sets inline styles. Accepts camelCase properties, kebab-case properties and `--custom` properties. */
  style(target: Target, styles: StyleMap, options?: SelectOptions): this {
    for (const el of this.select(target, options)) {
      const style = (el as HTMLElement).style
      if (!style) continue
      for (const [prop, value] of Object.entries(styles)) {
        if (value === undefined) continue
        if (prop.includes('-')) style.setProperty(prop, value)
        else (style as unknown as Record<string, string>)[prop] = value
      }
    }
    return this
  }

  /**
   * `'hide'` sets `display: none` and remembers the old inline value; `'show'` restores it
   * (falling back to `block` if a stylesheet still hides the element); `'toggle'` flips;
   * anything else is set as the display value.
   */
  display(target: Target, value: DisplayValue = 'toggle', options?: SelectOptions): this {
    for (const el of this.select(target, options)) {
      const style = (el as HTMLElement).style
      if (!style) continue
      const hidden = getComputedStyle(el).display === 'none'
      const action = value === 'toggle' ? (hidden ? 'show' : 'hide') : value
      if (action === 'hide') {
        if (!hidden) this.#hiddenDisplay.set(el, style.display)
        style.display = 'none'
      } else if (action === 'show') {
        style.display = this.#hiddenDisplay.get(el) ?? ''
        this.#hiddenDisplay.delete(el)
        if (getComputedStyle(el).display === 'none') style.display = 'block'
      } else {
        style.display = action
      }
    }
    return this
  }

  /** Replaces class `from` with `to`. With `toggle` (default), elements that have `to` get `from` back. */
  swapClass(target: Target, from: string, to: string, { toggle = true, ...options }: SelectOptions & { toggle?: boolean } = {}): this {
    for (const el of this.select(target, options)) {
      if (toggle && !el.classList.contains(from) && el.classList.contains(to)) el.classList.replace(to, from)
      else if (el.classList.contains(from)) el.classList.replace(from, to)
      else el.classList.add(to)
    }
    return this
  }

  #instruction(value: string): { key: string; pick: Pick; fromSaved: boolean; selector: string } | null {
    const [key = '', rawPick = '', selector = ''] = splitInstruction(value, 3)
    if (!PICKS.has(rawPick)) return null
    const fromSaved = rawPick.startsWith('_')
    const word = fromSaved ? rawPick.slice(1) : rawPick
    const pick: Pick = word === 'one' ? 'first' : (word as Pick)
    if (fromSaved && !key) throw new InstructionError(value, ELEMENT_FORMAT)
    if (!fromSaved && !selector) throw new InstructionError(value, ELEMENT_FORMAT)
    return { key, pick, fromSaved, selector }
  }

  #range(range: MediaRange | MediaInstruction): { min?: number; max?: number; outside: boolean } {
    const toPx = (value: Breakpoint | number | undefined) => {
      if (value === undefined || typeof value === 'number') return value
      const px = this.#breakpoints[value]
      if (px === undefined) throw new RangeError(`Unknown breakpoint "${value}".`)
      return px
    }
    if (typeof range !== 'string') return { min: toPx(range.min), max: toPx(range.max), outside: !!range.outside }
    const [filter, a, b] = range.split(':').filter(Boolean) as [string, Breakpoint?, Breakpoint?]
    if ((filter === 'min' || filter === 'max') && a && !b) return { [filter]: toPx(a), outside: false }
    if ((filter === 'between' || filter === 'around') && a && b) return { min: toPx(a), max: toPx(b), outside: filter === 'around' }
    throw new InstructionError(range, '"min:bp", "max:bp", "between:bp:bp" or "around:bp:bp"')
  }
}
