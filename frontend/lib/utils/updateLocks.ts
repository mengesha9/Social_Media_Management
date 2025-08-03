/**
 * Update locks to prevent race conditions from multiple settings updates
 * This ensures only one settings update per agent can happen at a time
 */

// In-memory locks for current session
const updateLocks = new Map<string, Promise<any>>()

// Debounce timers for rapid changes
const debounceTimers = new Map<string, NodeJS.Timeout>()

export interface LockedUpdateOptions {
  debounceMs?: number
  lockTimeout?: number
}

/**
 * Execute an update function with atomic locking to prevent race conditions
 */
export async function withUpdateLock<T>(
  lockKey: string,
  updateFn: () => Promise<T>,
  options: LockedUpdateOptions = {}
): Promise<T> {
  const { debounceMs = 0, lockTimeout = 30000 } = options

  // If there's a debounce period, handle debouncing first
  if (debounceMs > 0) {
    return withDebounce(lockKey, () => executeWithLock(lockKey, updateFn, lockTimeout), debounceMs)
  }

  return executeWithLock(lockKey, updateFn, lockTimeout)
}

/**
 * Debounce rapid updates to the same resource
 */
function withDebounce<T>(
  key: string,
  fn: () => Promise<T>,
  debounceMs: number
): Promise<T> {
  return new Promise((resolve, reject) => {
    // Clear existing timer
    const existingTimer = debounceTimers.get(key)
    if (existingTimer) {
      clearTimeout(existingTimer)
    }

    // Set new timer
    const timer = setTimeout(async () => {
      debounceTimers.delete(key)
      try {
        const result = await fn()
        resolve(result)
      } catch (error) {
        reject(error)
      }
    }, debounceMs)

    debounceTimers.set(key, timer)
  })
}

/**
 * Execute function with exclusive lock
 */
async function executeWithLock<T>(
  lockKey: string,
  updateFn: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  // Wait for any existing update to complete
  const existingLock = updateLocks.get(lockKey)
  if (existingLock) {
    try {
      await existingLock
    } catch (error) {
      // Ignore errors from previous updates
      console.warn(`Previous update for ${lockKey} failed:`, error)
    }
  }

  // Create new update promise
  const updatePromise = executeWithTimeout(updateFn, timeoutMs)
  updateLocks.set(lockKey, updatePromise)

  try {
    const result = await updatePromise
    updateLocks.delete(lockKey)
    return result
  } catch (error) {
    updateLocks.delete(lockKey)
    throw error
  }
}

/**
 * Execute function with timeout protection
 */
async function executeWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`Update operation timed out after ${timeoutMs}ms`))
    }, timeoutMs)
  })

  return Promise.race([fn(), timeoutPromise])
}

/**
 * Clear all locks (useful for cleanup or testing)
 */
export function clearAllLocks(): void {
  updateLocks.clear()
  
  // Clear all debounce timers
  for (const timer of debounceTimers.values()) {
    clearTimeout(timer)
  }
  debounceTimers.clear()
}

/**
 * Check if a resource is currently locked
 */
export function isLocked(lockKey: string): boolean {
  return updateLocks.has(lockKey)
}

/**
 * Get all currently locked resources
 */
export function getLockedResources(): string[] {
  return Array.from(updateLocks.keys())
}