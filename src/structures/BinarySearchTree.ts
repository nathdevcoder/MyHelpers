interface Node<T> {
  value: T
  left: Node<T> | null
  right: Node<T> | null
}

export type Compare<T> = (a: T, b: T) => number

const defaultCompare = <T>(a: T, b: T): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * Binary search tree holding unique values (inserting a value already present is a no-op).
 * Pass `compare` to order anything other than numbers or strings. Traversals are iterative,
 * so a degenerate (sorted-insert) tree cannot overflow the call stack.
 */
export class BinarySearchTree<T> implements Iterable<T> {
  #root: Node<T> | null = null
  #size = 0
  readonly #compare: Compare<T>

  constructor(values?: Iterable<T>, compare: Compare<T> = defaultCompare) {
    this.#compare = compare
    if (values) for (const value of values) this.insert(value)
  }

  get size(): number {
    return this.#size
  }

  /** Edges on the longest root-to-leaf path. -1 for an empty tree. */
  get height(): number {
    let height = -1
    let level: Node<T>[] = this.#root ? [this.#root] : []
    while (level.length) {
      height++
      level = level.flatMap((node) => [node.left, node.right].filter((child): child is Node<T> => child !== null))
    }
    return height
  }

  /** Returns `false` if the value was already there. */
  insert(value: T): boolean {
    const node: Node<T> = { value, left: null, right: null }
    if (!this.#root) {
      this.#root = node
      this.#size++
      return true
    }
    let current = this.#root
    for (;;) {
      const order = this.#compare(value, current.value)
      if (order === 0) return false
      const side = order < 0 ? 'left' : 'right'
      const child = current[side]
      if (!child) {
        current[side] = node
        this.#size++
        return true
      }
      current = child
    }
  }

  has(value: T): boolean {
    return this.#find(value).node !== null
  }

  /** Returns `false` if the value was not there. */
  remove(value: T): boolean {
    const { node, parent } = this.#find(value)
    if (!node) return false
    if (node.left && node.right) {
      // Two children: take the in-order successor's value, then remove the successor (it has no left child).
      let successorParent = node
      let successor = node.right
      while (successor.left) {
        successorParent = successor
        successor = successor.left
      }
      node.value = successor.value
      this.#replace(successorParent, successor, successor.right)
    } else {
      this.#replace(parent, node, node.left ?? node.right)
    }
    this.#size--
    return true
  }

  min(): T | undefined {
    let node = this.#root
    while (node?.left) node = node.left
    return node?.value
  }

  max(): T | undefined {
    let node = this.#root
    while (node?.right) node = node.right
    return node?.value
  }

  clear(): void {
    this.#root = null
    this.#size = 0
  }

  /** Breadth-first, level by level. */
  levelOrder(): T[] {
    const out: T[] = []
    const queue: Node<T>[] = this.#root ? [this.#root] : []
    for (let i = 0; i < queue.length; i++) {
      const node = queue[i]!
      out.push(node.value)
      if (node.left) queue.push(node.left)
      if (node.right) queue.push(node.right)
    }
    return out
  }

  /** Sorted order. */
  inOrder(): T[] {
    return [...this]
  }

  preOrder(): T[] {
    const out: T[] = []
    const stack: Node<T>[] = this.#root ? [this.#root] : []
    while (stack.length) {
      const node = stack.pop()!
      out.push(node.value)
      if (node.right) stack.push(node.right)
      if (node.left) stack.push(node.left)
    }
    return out
  }

  postOrder(): T[] {
    const out: T[] = []
    const stack: Node<T>[] = this.#root ? [this.#root] : []
    while (stack.length) {
      const node = stack.pop()!
      out.push(node.value)
      if (node.left) stack.push(node.left)
      if (node.right) stack.push(node.right)
    }
    return out.reverse()
  }

  /** Sorted order. */
  *[Symbol.iterator](): Iterator<T> {
    const stack: Node<T>[] = []
    let node = this.#root
    while (node || stack.length) {
      while (node) {
        stack.push(node)
        node = node.left
      }
      node = stack.pop()!
      yield node.value
      node = node.right
    }
  }

  #find(value: T): { node: Node<T> | null; parent: Node<T> | null } {
    let parent: Node<T> | null = null
    let node = this.#root
    while (node) {
      const order = this.#compare(value, node.value)
      if (order === 0) break
      parent = node
      node = order < 0 ? node.left : node.right
    }
    return { node, parent }
  }

  #replace(parent: Node<T> | null, node: Node<T>, replacement: Node<T> | null): void {
    if (!parent) this.#root = replacement
    else if (parent.left === node) parent.left = replacement
    else parent.right = replacement
  }
}
