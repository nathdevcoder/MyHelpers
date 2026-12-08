import { BinarySearchTree } from '../src/structures/BinarySearchTree'
import { Graph } from '../src/structures/Graph'
import { LinkedList } from '../src/structures/LinkedList'
import { Queue } from '../src/structures/Queue'
import { Stack } from '../src/structures/Stack'

describe('LinkedList', () => {
  it('appends, prepends and inserts anywhere (v1 looped forever on insert(0))', () => {
    const list = new LinkedList<number>()
    list.append(2).append(4).prepend(1).insert(2, 3).insert(0, 0).insert(99, 5)
    expect(list.toArray()).toEqual([0, 1, 2, 3, 4, 5])
    expect([list.first, list.last, list.size]).toEqual([0, 5, 6])
    expect(() => list.insert(-1, 9)).toThrow(RangeError)
  })

  it('reads by index from either end', () => {
    const list = LinkedList.from('abcdef')
    expect([list.at(1), list.at(4), list.at(-1), list.at(6)]).toEqual(['b', 'e', 'f', undefined])
    expect(list.indexOf('d')).toBe(3)
  })

  it('removes by index and by value (v1 remove() was broken)', () => {
    const list = LinkedList.from([1, 2, 3, 4])
    expect(list.removeAt(0)).toBe(1)
    expect(list.removeAt(2)).toBe(4)
    expect(list.remove(2)).toBe(true)
    expect(list.remove(42)).toBe(false)
    expect(list.toArray()).toEqual([3])
    expect([list.first, list.last]).toEqual([3, 3])
    list.removeAt(0)
    expect([list.size, list.first, list.last]).toEqual([0, undefined, undefined])
  })

  it('reverses with prev links intact', () => {
    const list = LinkedList.from([1, 2, 3, 4]).reverse()
    expect(list.toArray()).toEqual([4, 3, 2, 1])
    expect([list.at(3), list.at(2)]).toEqual([1, 2]) // walks from the tail via prev
    list.append(0)
    expect(list.toArray()).toEqual([4, 3, 2, 1, 0])
  })
})

describe('Queue and Stack', () => {
  it('queue is first in, first out', () => {
    const queue = new Queue(['joy', 'enrik'])
    queue.enqueue('jobert')
    expect(queue.peek()).toBe('joy')
    expect([queue.dequeue(), queue.dequeue(), queue.dequeue(), queue.dequeue()]).toEqual(['joy', 'enrik', 'jobert', undefined])
    expect(queue.isEmpty()).toBe(true)
    queue.enqueue('again')
    expect(queue.toArray()).toEqual(['again'])
  })

  it('stack is last in, first out', () => {
    const stack = new Stack([1, 2, 3])
    expect(stack.peek()).toBe(3)
    expect([...stack]).toEqual([3, 2, 1])
    expect(stack.toArray()).toEqual([1, 2, 3])
    expect([stack.pop(), stack.pop(), stack.pop(), stack.pop()]).toEqual([3, 2, 1, undefined])
    expect(stack.size).toBe(0)
  })
})

describe('BinarySearchTree', () => {
  const values = [9, 4, 6, 20, 170, 15, 1]

  it('keeps values sorted and unique', () => {
    const tree = new BinarySearchTree(values)
    expect(tree.insert(6)).toBe(false)
    expect(tree.inOrder()).toEqual([1, 4, 6, 9, 15, 20, 170])
    expect([tree.size, tree.min(), tree.max(), tree.height]).toEqual([7, 1, 170, 2])
    expect([tree.has(15), tree.has(16)]).toEqual([true, false])
  })

  it('traverses in every order', () => {
    const tree = new BinarySearchTree(values)
    expect(tree.levelOrder()).toEqual([9, 4, 20, 1, 6, 15, 170])
    expect(tree.preOrder()).toEqual([9, 4, 1, 6, 20, 15, 170])
    expect(tree.postOrder()).toEqual([1, 6, 4, 15, 170, 20, 9])
  })

  it('removes leaves, one-child nodes, two-child nodes and the root', () => {
    const tree = new BinarySearchTree(values)
    expect(tree.remove(1)).toBe(true) // leaf
    expect(tree.remove(4)).toBe(true) // one child
    expect(tree.remove(20)).toBe(true) // two children
    expect(tree.remove(9)).toBe(true) // root
    expect(tree.remove(9)).toBe(false)
    expect(tree.inOrder()).toEqual([6, 15, 170])
    expect(tree.size).toBe(3)
  })

  it('takes a comparator, and handles a sorted (degenerate) insert without recursion', () => {
    const byLength = new BinarySearchTree(['ccc', 'a', 'bb'], (a, b) => a.length - b.length)
    expect(byLength.inOrder()).toEqual(['a', 'bb', 'ccc'])
    const tall = new BinarySearchTree(Array.from({ length: 20000 }, (_, i) => i))
    expect(tall.inOrder()).toHaveLength(20000)
    expect(tall.postOrder()[0]).toBe(19999)
  })
})

describe('Graph', () => {
  const build = (directed = false) =>
    new Graph<number>({ directed }).addEdge(0, 1).addEdge(0, 2).addEdge(1, 3).addEdge(2, 4).addEdge(3, 4).addEdge(4, 5)

  it('adds vertices for unknown edges (v1 threw) and counts edges', () => {
    const graph = build()
    expect(graph.size).toBe(6)
    expect(graph.edgeCount).toBe(6)
    expect(graph.neighbors(4)).toEqual([2, 3, 5])
    expect(graph.hasEdge(5, 4)).toBe(true)
    expect(graph.toString().split('\n')[0]).toBe('0 --> 1 2')
  })

  it('walks breadth-first, depth-first and finds a shortest path', () => {
    const graph = build()
    expect(graph.bfs(0)).toEqual([0, 1, 2, 3, 4, 5])
    expect(graph.dfs(0)).toEqual([0, 1, 3, 4, 2, 5])
    expect(graph.path(0, 5)).toEqual([0, 2, 4, 5])
    expect(graph.path(0, 0)).toEqual([0])
    graph.addVertex(99)
    expect(graph.path(0, 99)).toBeNull()
  })

  it('removes edges and vertices', () => {
    const graph = build()
    expect(graph.removeEdge(2, 4)).toBe(true)
    expect(graph.hasEdge(4, 2)).toBe(false)
    expect(graph.removeVertex(3)).toBe(true)
    expect(graph.path(0, 5)).toBeNull()
    expect(graph.removeVertex(3)).toBe(false)
  })

  it('directed edges go one way; self-loops count once', () => {
    const graph = build(true)
    expect(graph.path(5, 0)).toBeNull()
    expect(graph.edgeCount).toBe(6)
    const loop = new Graph<string>().addEdge('a', 'a').addEdge('a', 'b')
    expect(loop.edgeCount).toBe(2)
  })
})
