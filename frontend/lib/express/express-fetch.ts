import { getPrivateEnv } from "@/utils/getPrivateEnv"
import logger from "@squib/logger"

const EXPRESS_API_URL_VALUE = getPrivateEnv("EXPRESS_API_URL")
const EXPRESS_SECRET_VALUE = getPrivateEnv("EXPRESS_SECRET")

if (!EXPRESS_API_URL_VALUE || !EXPRESS_SECRET_VALUE) {
  throw new Error("EXPRESS_API_URL or EXPRESS_SECRET is not configured")
}

const EXPRESS_API_URL = EXPRESS_API_URL_VALUE
const EXPRESS_SECRET = EXPRESS_SECRET_VALUE

const DEFAULT_TIMEOUT = 30000 // 30 seconds

/**
 * Calls express-api with timeout and error handling
 * @param path - API path (e.g., "/calendar/entries")
 * @param init - Fetch options
 * @param timeout - Timeout in milliseconds (default: 30000)
 */
export async function callExpress(
  path: string,
  init?: RequestInit,
  timeout: number = DEFAULT_TIMEOUT,
) {
  const url = `${EXPRESS_API_URL}${path}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  try {
    const response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers ?? {}),
        "X-Express-Secret": EXPRESS_SECRET,
      },
      cache: "no-store",
      signal: controller.signal,
    })

    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)

    // Log the error for debugging
    logger.error("callExpress failed", {
      url,
      method: init?.method || "GET",
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : "Unknown",
      timestamp: new Date().toISOString(),
    })

    // Re-throw so callers can handle it
    throw error
  }
}
