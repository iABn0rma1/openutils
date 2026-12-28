export class TimeoutError extends Error {}
export class CancelledError extends Error {}

type Reply<R> = { ready: true } | { result: R } | { error: string }

/** Answers requests in a worker. Pair it with TimedWorker. */
export function serve<Q, R>(handle: (request: Q) => R | Promise<R>) {
  self.onmessage = async (e: MessageEvent<Q>) => {
    try {
      self.postMessage({ result: await handle(e.data) })
    } catch (err) {
      self.postMessage({ error: err instanceof Error ? err.message : String(err) })
    }
  }
  self.postMessage({ ready: true })
}

/**
 * Runs one request at a time off the main thread. A request that takes too long
 * is stopped by ending the worker; the next request starts a new one. Loading
 * time does not count, so a slow connection is not mistaken for slow code.
 */
export class TimedWorker<Q, R> {
  private worker?: Worker
  private ready = false
  private pending?: { request: Q; resolve: (r: R) => void; reject: (e: Error) => void; timer?: ReturnType<typeof setTimeout> }
  private create: () => Worker
  private timeout: number

  constructor(create: () => Worker, timeout: number) {
    this.create = create
    this.timeout = timeout
  }

  run(request: Q): Promise<R> {
    this.cancel()
    return new Promise((resolve, reject) => {
      this.pending = { request, resolve, reject }
      if (!this.worker) this.start()
      else if (this.ready) this.send()
    })
  }

  /** Drops the current request, stopping it if it has started. */
  cancel() {
    if (!this.pending) return
    const started = this.pending.timer !== undefined
    this.settle((p) => p.reject(new CancelledError()))
    if (started) this.stop()
  }

  stop() {
    this.worker?.terminate()
    this.worker = undefined
    this.ready = false
  }

  private start() {
    const w = (this.worker = this.create())
    w.onmessage = (e: MessageEvent<Reply<R>>) => {
      const m = e.data
      if ('ready' in m) {
        this.ready = true
        if (this.pending) this.send()
      } else if ('error' in m) this.settle((p) => p.reject(new Error(m.error)))
      else this.settle((p) => p.resolve(m.result))
    }
    w.onerror = () => {
      this.stop()
      this.settle((p) => p.reject(new Error('This part of the page did not load. Check your connection and reload.')))
    }
  }

  private send() {
    this.pending!.timer = setTimeout(() => {
      this.stop()
      this.settle((p) => p.reject(new TimeoutError()))
    }, this.timeout)
    this.worker!.postMessage(this.pending!.request)
  }

  private settle(fn: (p: NonNullable<typeof this.pending>) => void) {
    const p = this.pending
    if (!p) return
    clearTimeout(p.timer)
    this.pending = undefined
    fn(p)
  }
}
