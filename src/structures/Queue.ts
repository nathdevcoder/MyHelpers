interface Node<T> {
  value: T
  next: Node<T> | null
}

/** First in, first out. Enqueue and dequeue are O(1). */
export class Queue<T> implements Iterable<T> {
  #first: Node<T> | null = null
  #last: Node<T> | null = null
  #size = 0

  constructor(values?: Iterable<T>) {
    if (values) for (const value of values) this.enqueue(value)
  }

  get size(): number {
    return this.#size
  }

  isEmpty(): boolean {
    return this.#size === 0
  }

  enqueue(value: T): this {
    const node: Node<T> = { value, next: null }
    if (this.#last) this.#last.next = node
    else this.#first = node
    this.#last = node
    this.#size++
    return this
  }

  /** Removes and returns the oldest item. */
  dequeue(): T | undefined {
    const node = this.#first
    if (!node) return undefined
    this.#first = node.next
    if (!this.#first) this.#last = null
    this.#size--
    return node.value
  }

  /** The oldest item, without removing it. */
  peek(): T | undefined {
    return this.#first?.value
  }

  clear(): void {
    this.#first = this.#last = null
    this.#size = 0
  }

  toArray(): T[] {
    return [...this]
  }

  /** Oldest first. */
  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.#first; node; node = node.next) yield node.value
  }
}
