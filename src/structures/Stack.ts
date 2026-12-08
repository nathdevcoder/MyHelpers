interface Node<T> {
  value: T
  below: Node<T> | null
}

/** Last in, first out. Push and pop are O(1). */
export class Stack<T> implements Iterable<T> {
  #top: Node<T> | null = null
  #size = 0

  constructor(values?: Iterable<T>) {
    if (values) for (const value of values) this.push(value)
  }

  get size(): number {
    return this.#size
  }

  isEmpty(): boolean {
    return this.#size === 0
  }

  push(value: T): this {
    this.#top = { value, below: this.#top }
    this.#size++
    return this
  }

  /** Removes and returns the newest item. */
  pop(): T | undefined {
    const node = this.#top
    if (!node) return undefined
    this.#top = node.below
    this.#size--
    return node.value
  }

  /** The newest item, without removing it. */
  peek(): T | undefined {
    return this.#top?.value
  }

  clear(): void {
    this.#top = null
    this.#size = 0
  }

  /** Bottom to top, the order the items were pushed. */
  toArray(): T[] {
    return [...this].reverse()
  }

  /** Top to bottom, the order `pop` would return them. */
  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.#top; node; node = node.below) yield node.value
  }
}
