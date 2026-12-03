const WINDOW_MS = 10 * 60 * 1000
const MAX_ATTEMPTS_PER_WINDOW = 5

interface RateLimitEntry {
  count: number
  resetAt: number
}

const attempts = new Map<string, RateLimitEntry>()

/**
 * Best-effort protection for a manually-triggered endpoint. The bearer token
 * remains the primary protection because Vercel Functions do not share memory
 * across all instances. A durable distributed limiter can replace this later.
 */
export function allowProvisioningAttempt(identity: string, now = Date.now()): boolean {
  const current = attempts.get(identity)
  if (!current || current.resetAt <= now) {
    attempts.set(identity, { count: 1, resetAt: now + WINDOW_MS })
    return true
  }
  if (current.count >= MAX_ATTEMPTS_PER_WINDOW) return false
  current.count += 1
  return true
}

export function resetProvisioningRateLimitForTests(): void {
  attempts.clear()
}
