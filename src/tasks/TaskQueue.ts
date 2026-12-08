import { Queue } from '../structures/Queue.js'

export interface TaskQueueOptions {
  /** How many tasks run at the same time. Default `1`: one after another. */
  concurrency?: number
}

export interface AddTaskOptions {
  /**
   * A task added with the same key as one still waiting replaces it: only the newest runs, and both callers get
   * its result. For a quantity typed quickly, only the last value is sent.
   */
  key?: string
}

interface Job {
  task: () => unknown
  key: string | undefined
  callers: Array<{ resolve: (value: unknown) => void; reject: (reason: unknown) => void }>
}

/**
 * Runs async tasks in the order they were added, one at a time by default. In a shop: cart requests, so fast clicks
 * can't finish out of order and leave the cart wrong. A failed task rejects its own promise; the rest still run.
 *
 * @example
 * const cart = new TaskQueue()
 * cart.add(() => fetch('/cart/add.js', { method: 'POST', body }))
 * cart.add(() => fetch('/cart/change.js', { method: 'POST', body: qty }), { key: 'line-1' })
 * await cart.idle()   // all done: render the cart once
 */
export class TaskQueue {
  readonly concurrency: number
  #waiting = new Queue<Job>()
  #running = 0
  #idle: Array<() => void> = []

  constructor({ concurrency = 1 }: TaskQueueOptions = {}) {
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('`concurrency` must be a whole number of 1 or more.')
    this.concurrency = concurrency
  }

  /** Tasks waiting to start. */
  get size(): number {
    return this.#waiting.size
  }

  /** Tasks running now. */
  get running(): number {
    return this.#running
  }

  /** Adds a task and returns a promise for its result. It starts when the tasks before it have finished. */
  add<R>(task: () => R | PromiseLike<R>, { key }: AddTaskOptions = {}): Promise<Awaited<R>> {
    return new Promise<Awaited<R>>((resolve, reject) => {
      const caller = { resolve: resolve as (value: unknown) => void, reject }
      if (key !== undefined) {
        for (const job of this.#waiting) {
          if (job.key !== key) continue
          job.task = task
          job.callers.push(caller)
          return
        }
      }
      this.#waiting.enqueue({ task, key, callers: [caller] })
      this.#next()
    })
  }

  /** Resolves when nothing is waiting or running, such as after a burst of cart changes. */
  idle(): Promise<void> {
    if (this.#isIdle()) return Promise.resolve()
    return new Promise((resolve) => this.#idle.push(resolve))
  }

  /** Drops the tasks that haven't started; their promises reject with an `AbortError`. Returns how many. */
  clear(): number {
    const dropped = this.#waiting.toArray()
    this.#waiting.clear()
    const error = new DOMException('The task was cleared before it started.', 'AbortError')
    dropped.forEach((job) => job.callers.forEach((caller) => caller.reject(error)))
    this.#checkIdle()
    return dropped.length
  }

  #next(): void {
    while (this.#running < this.concurrency && !this.#waiting.isEmpty()) {
      const job = this.#waiting.dequeue()!
      this.#running++
      Promise.resolve()
        .then(job.task)
        .then(
          (value) => job.callers.forEach((caller) => caller.resolve(value)),
          (reason) => job.callers.forEach((caller) => caller.reject(reason)),
        )
        .finally(() => {
          this.#running--
          this.#next()
          this.#checkIdle()
        })
    }
  }

  #isIdle(): boolean {
    return this.#running === 0 && this.#waiting.isEmpty()
  }

  #checkIdle(): void {
    if (!this.#isIdle()) return
    this.#idle.splice(0).forEach((resolve) => resolve())
  }
}
