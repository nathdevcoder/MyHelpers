import { TaskQueue } from '../src/tasks/TaskQueue'

/** A task that finishes when the test says so. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)))
  return { promise, resolve, reject }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('TaskQueue', () => {
  it('runs tasks one after another, in the order added', async () => {
    const queue = new TaskQueue()
    const order: string[] = []
    const slow = deferred<string>()
    const first = queue.add(() => (order.push('start add'), slow.promise))
    const second = queue.add(() => (order.push('start change'), 'changed'))
    await tick()
    expect(order).toEqual(['start add'])
    expect([queue.running, queue.size]).toEqual([1, 1])
    slow.resolve('added')
    expect(await first).toBe('added')
    expect(await second).toBe('changed')
    expect(order).toEqual(['start add', 'start change'])
  })

  it('a failed task rejects its own promise, and the rest still run', async () => {
    const queue = new TaskQueue()
    const failed = queue.add(() => Promise.reject(new Error('422')))
    const thrown = queue.add(() => {
      throw new Error('sync')
    })
    const ok = queue.add(() => 'ok')
    await expect(failed).rejects.toThrow('422')
    await expect(thrown).rejects.toThrow('sync')
    await expect(ok).resolves.toBe('ok')
  })

  it('with a key, a waiting task is replaced and both callers get the newest result', async () => {
    const queue = new TaskQueue()
    const blocker = deferred<void>()
    queue.add(() => blocker.promise)
    const sent: number[] = []
    const send = (qty: number) => () => (sent.push(qty), qty)
    const a = queue.add(send(1), { key: 'line-1' })
    const b = queue.add(send(2), { key: 'line-1' })
    const other = queue.add(send(9), { key: 'line-2' })
    const c = queue.add(send(3), { key: 'line-1' })
    expect(queue.size).toBe(2)
    blocker.resolve()
    expect(await Promise.all([a, b, c, other])).toEqual([3, 3, 3, 9])
    expect(sent).toEqual([3, 9])
  })

  it('a key never replaces a task that already started', async () => {
    const queue = new TaskQueue()
    const running = deferred<number>()
    const first = queue.add(() => running.promise, { key: 'k' })
    await tick()
    const second = queue.add(() => 2, { key: 'k' })
    running.resolve(1)
    expect([await first, await second]).toEqual([1, 2])
  })

  it('idle resolves once nothing is waiting or running', async () => {
    const queue = new TaskQueue()
    await expect(queue.idle()).resolves.toBeUndefined()
    const slow = deferred<void>()
    queue.add(() => slow.promise)
    queue.add(() => {})
    let done = false
    const idle = queue.idle().then(() => (done = true))
    await tick()
    expect(done).toBe(false)
    slow.resolve()
    await idle
    expect([queue.running, queue.size]).toEqual([0, 0])
  })

  it('clear drops waiting tasks with an AbortError', async () => {
    const queue = new TaskQueue()
    const slow = deferred<string>()
    const running = queue.add(() => slow.promise)
    const waiting = queue.add(() => 'never')
    expect(queue.clear()).toBe(1)
    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' })
    slow.resolve('still finishes')
    await expect(running).resolves.toBe('still finishes')
  })

  it('runs up to concurrency tasks at once', async () => {
    const queue = new TaskQueue({ concurrency: 2 })
    const gates = [deferred<void>(), deferred<void>(), deferred<void>()]
    gates.forEach((gate) => queue.add(() => gate.promise))
    await tick()
    expect([queue.running, queue.size]).toEqual([2, 1])
    gates[0]!.resolve()
    await tick()
    expect([queue.running, queue.size]).toEqual([2, 0])
    expect(() => new TaskQueue({ concurrency: 0 })).toThrow(RangeError)
  })

  it('types the result', () => {
    const queue = new TaskQueue()
    expectTypeOf(queue.add(() => Promise.resolve(1))).toEqualTypeOf<Promise<number>>()
    expectTypeOf(queue.add(() => 'x')).toEqualTypeOf<Promise<string>>()
  })
})
