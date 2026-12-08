interface Node<T> {
  value: T
  prev: Node<T> | null
  next: Node<T> | null
}

/** Doubly linked list. Index lookups walk from whichever end is closer. */
export class LinkedList<T> implements Iterable<T> {
  #head: Node<T> | null = null
  #tail: Node<T> | null = null
  #size = 0

  constructor(values?: Iterable<T>) {
    if (values) for (const value of values) this.append(value)
  }

  static from<T>(values: Iterable<T>): LinkedList<T> {
    return new LinkedList(values)
  }

  get size(): number {
    return this.#size
  }

  get first(): T | undefined {
    return this.#head?.value
  }

  get last(): T | undefined {
    return this.#tail?.value
  }

  append(value: T): this {
    const node: Node<T> = { value, prev: this.#tail, next: null }
    if (this.#tail) this.#tail.next = node
    else this.#head = node
    this.#tail = node
    this.#size++
    return this
  }

  prepend(value: T): this {
    const node: Node<T> = { value, prev: null, next: this.#head }
    if (this.#head) this.#head.prev = node
    else this.#tail = node
    this.#head = node
    this.#size++
    return this
  }

  /** Inserts before the item at `index`. An index at or past the end appends. */
  insert(index: number, value: T): this {
    this.#checkIndex(index, true)
    if (index === 0) return this.prepend(value)
    if (index >= this.#size) return this.append(value)
    const after = this.#nodeAt(index)!
    const node: Node<T> = { value, prev: after.prev, next: after }
    after.prev!.next = node
    after.prev = node
    this.#size++
    return this
  }

  at(index: number): T | undefined {
    return this.#nodeAt(index < 0 ? this.#size + index : index)?.value
  }

  indexOf(value: T): number {
    let i = 0
    for (let node = this.#head; node; node = node.next, i++) if (Object.is(node.value, value)) return i
    return -1
  }

  /** Removes and returns the item at `index`. */
  removeAt(index: number): T | undefined {
    const node = this.#nodeAt(index)
    if (!node) return undefined
    this.#unlink(node)
    return node.value
  }

  /** Removes the first item equal to `value`. */
  remove(value: T): boolean {
    for (let node = this.#head; node; node = node.next) {
      if (Object.is(node.value, value)) {
        this.#unlink(node)
        return true
      }
    }
    return false
  }

  reverse(): this {
    let node = this.#head
    while (node) {
      const next = node.next
      node.next = node.prev
      node.prev = next
      node = next
    }
    ;[this.#head, this.#tail] = [this.#tail, this.#head]
    return this
  }

  clear(): void {
    this.#head = this.#tail = null
    this.#size = 0
  }

  toArray(): T[] {
    return [...this]
  }

  *[Symbol.iterator](): Iterator<T> {
    for (let node = this.#head; node; node = node.next) yield node.value
  }

  #nodeAt(index: number): Node<T> | null {
    if (!Number.isInteger(index) || index < 0 || index >= this.#size) return null
    if (index < this.#size / 2) {
      let node = this.#head
      for (let i = 0; i < index; i++) node = node!.next
      return node
    }
    let node = this.#tail
    for (let i = this.#size - 1; i > index; i--) node = node!.prev
    return node
  }

  #unlink(node: Node<T>): void {
    if (node.prev) node.prev.next = node.next
    else this.#head = node.next
    if (node.next) node.next.prev = node.prev
    else this.#tail = node.prev
    this.#size--
  }

  #checkIndex(index: number, allowEnd: boolean): void {
    if (!Number.isInteger(index) || index < 0 || (!allowEnd && index >= this.#size)) {
      throw new RangeError(`Index ${index} is out of range.`)
    }
  }
}
