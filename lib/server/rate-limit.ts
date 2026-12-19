// Returns a function that resolves when the caller may start, in call order
// and at least `intervalMs` apart.
export function createLimiter(intervalMs: number) {
  let queue = Promise.resolve()
  let last = -Infinity

  return () => {
    queue = queue.then(async () => {
      // Loops because timers can fire slightly early
      for (let wait; (wait = last + intervalMs - performance.now()) > 0;)
        await new Promise((resolve) => setTimeout(resolve, Math.ceil(wait)))
      last = performance.now()
    })
    return queue
  }
}

// At most 2 requests per second to Nadeo. Kept on globalThis so separately
// bundled routes share one queue.
const shared = globalThis as { nadeoLimiter?: () => Promise<void> }
export const nadeoSlot = (shared.nadeoLimiter ??= createLimiter(500))
