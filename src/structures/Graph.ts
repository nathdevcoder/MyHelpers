export interface GraphOptions {
  /** Edges go one way only. Default `false`. */
  directed?: boolean
}

/** Adjacency-set graph. Vertices are compared like `Map` keys. */
export class Graph<T> {
  readonly directed: boolean
  #adjacent = new Map<T, Set<T>>()

  constructor({ directed = false }: GraphOptions = {}) {
    this.directed = directed
  }

  /** Number of vertices. */
  get size(): number {
    return this.#adjacent.size
  }

  get edgeCount(): number {
    let count = 0
    for (const [vertex, neighbors] of this.#adjacent) {
      count += neighbors.size
      if (!this.directed && neighbors.has(vertex)) count++ // a self-loop is stored once but counts as both ends
    }
    return this.directed ? count : count / 2
  }

  addVertex(vertex: T): this {
    if (!this.#adjacent.has(vertex)) this.#adjacent.set(vertex, new Set())
    return this
  }

  /** Adds missing vertices first. */
  addEdge(from: T, to: T): this {
    this.addVertex(from).addVertex(to)
    this.#adjacent.get(from)!.add(to)
    if (!this.directed) this.#adjacent.get(to)!.add(from)
    return this
  }

  removeEdge(from: T, to: T): boolean {
    const removed = this.#adjacent.get(from)?.delete(to) ?? false
    if (!this.directed) this.#adjacent.get(to)?.delete(from)
    return removed
  }

  removeVertex(vertex: T): boolean {
    if (!this.#adjacent.delete(vertex)) return false
    for (const neighbors of this.#adjacent.values()) neighbors.delete(vertex)
    return true
  }

  hasVertex(vertex: T): boolean {
    return this.#adjacent.has(vertex)
  }

  hasEdge(from: T, to: T): boolean {
    return this.#adjacent.get(from)?.has(to) ?? false
  }

  neighbors(vertex: T): T[] {
    return [...(this.#adjacent.get(vertex) ?? [])]
  }

  vertices(): T[] {
    return [...this.#adjacent.keys()]
  }

  /** Vertices reachable from `start`, nearest first. */
  bfs(start: T): T[] {
    if (!this.#adjacent.has(start)) return []
    const seen = new Set<T>([start])
    const order: T[] = [start]
    for (let i = 0; i < order.length; i++) {
      for (const next of this.#adjacent.get(order[i]!)!) {
        if (!seen.has(next)) {
          seen.add(next)
          order.push(next)
        }
      }
    }
    return order
  }

  /** Vertices reachable from `start`, one branch at a time. */
  dfs(start: T): T[] {
    if (!this.#adjacent.has(start)) return []
    const seen = new Set<T>()
    const order: T[] = []
    const stack: T[] = [start]
    while (stack.length) {
      const vertex = stack.pop()!
      if (seen.has(vertex)) continue
      seen.add(vertex)
      order.push(vertex)
      const next = [...this.#adjacent.get(vertex)!].reverse()
      for (const neighbor of next) if (!seen.has(neighbor)) stack.push(neighbor)
    }
    return order
  }

  /** A path with the fewest edges from `from` to `to`, or `null` if there is none. */
  path(from: T, to: T): T[] | null {
    if (!this.#adjacent.has(from) || !this.#adjacent.has(to)) return null
    const cameFrom = new Map<T, T | null>([[from, null]])
    const queue: T[] = [from]
    for (let i = 0; i < queue.length; i++) {
      const vertex = queue[i]!
      if (vertex === to) break
      for (const next of this.#adjacent.get(vertex)!) {
        if (!cameFrom.has(next)) {
          cameFrom.set(next, vertex)
          queue.push(next)
        }
      }
    }
    if (!cameFrom.has(to)) return null
    const route: T[] = []
    for (let at: T | null | undefined = to; at !== null && at !== undefined; at = cameFrom.get(at)) route.push(at)
    return route.reverse()
  }

  /** One line per vertex: `a --> b c`. */
  toString(): string {
    return [...this.#adjacent].map(([vertex, neighbors]) => `${String(vertex)} --> ${[...neighbors].map(String).join(' ')}`.trimEnd()).join('\n')
  }
}
