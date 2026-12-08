# Data structures

`LinkedList`, `Queue`, `Stack`, `BinarySearchTree` and `Graph`, on their own entry point. They are not in the
browser bundle, so pages that don't use them don't download them.

```js
import { LinkedList, Queue, Stack, BinarySearchTree, Graph } from '@nathdevcoder/myhelpers/structures'
```

Without a bundler, load them as a module from the package's `dist/structures.js`:

```html
<script type="module">
  import { Stack } from '{{ "structures.js" | asset_url }}'
</script>
```

For most theme code, arrays, `Map` and `Set` are enough. These help when the shape of the problem is the shape of
the structure.

## Stack: layers that close in order

A size chart opened over the cart drawer: Escape closes the one on top first.

```js
const layers = new Stack()
const open = (el) => { el.hidden = false; layers.push(el) }
listener.on('keydown.escape document', () => {
  const top = layers.pop()
  if (top) top.hidden = true
})
```

## Graph: a quiz with branching questions

```js
const quiz = new Graph({ directed: true })
  .addEdge('start', 'hair-type').addEdge('hair-type', 'curly').addEdge('hair-type', 'straight')
  .addEdge('curly', 'result-cream').addEdge('straight', 'result-spray')

quiz.neighbors('hair-type')            // ['curly', 'straight']: the choices
quiz.path('start', 'result-cream')     // ['start', 'hair-type', 'curly', 'result-cream']: steps for a progress bar
```

## Reference

```js
const list = LinkedList.from([1, 2, 3]).insert(0, 0).reverse()   // iterable; at(-1), removeAt, remove, indexOf
const queue = new Queue(['a', 'b']); queue.dequeue()              // 'a'
const stack = new Stack([1, 2]); stack.pop()                      // 2
const tree = new BinarySearchTree([9, 4, 20, 1])                  // sorted and unique; optional comparator
tree.inOrder(); tree.levelOrder(); tree.remove(4); tree.height
const graph = new Graph().addEdge('a', 'b').addEdge('b', 'c')     // { directed: true } for one-way edges
graph.path('a', 'c')                                              // ['a', 'b', 'c']: shortest by steps
graph.bfs('a'); graph.dfs('a')
```

All of them are iterable or give arrays (`toArray()`, `vertices()`), and none use recursion, so large inputs can't
overflow the stack.

For async work in order, such as cart requests, see [TaskQueue](./task-queue).
