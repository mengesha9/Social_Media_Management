/**
 * LinkedIn Cookie Manager
 *
 * Manages rotation of multiple LinkedIn account cookies to prevent rate limiting
 * and distribute load across accounts. Implements circuit breaker pattern to
 * avoid hammering LinkedIn when all accounts are unavailable.
 *
 * Each account is auto-assigned a dedicated proxy from PROXY_LIST for IP isolation.
 */
import logger from "@squib/logger"
import fs from "fs"
import path from "path"
import { PROXY_LIST } from "../../creation/proxies"

export interface CookieAccount {
  id: string // e.g., "account-1"
  cookies: unknown[] // Cookie array
  userAgent: string // User agent string for this account
  proxyUrl: string // Dedicated proxy URL for this account (auto-assigned)
  filePath: string // Path to source file
  lastUsed?: Date // When last used (for load balancing)
  requestCount?: number // Total requests (for load balancing)
}

export type FailureReason = "rate_limit" | "auth_error"

interface AccountFailure {
  retryAfter: Date
  reason: FailureReason
  failureCount: number // Track consecutive failures for this account
}

export class CookieManager {
  private accounts: CookieAccount[] = []
  private currentIndex: number = 0
  private failedAccounts: Map<string, AccountFailure> = new Map()
  private readonly failureCooldownMinutes: number

  // Global circuit breaker state
  private globalCooldownUntil: Date | null = null
  private consecutiveGlobalFailures: number = 0
  private readonly baseGlobalCooldownMinutes: number = 5
  private readonly maxGlobalCooldownMinutes: number = 60

  // Quarantined accounts need manual intervention (e.g., cookie refresh)
  private quarantinedAccounts: Set<string> = new Set()

  constructor(failureCooldownMinutes: number = 30) {
    this.failureCooldownMinutes = failureCooldownMinutes
    this.initialize()
  }

  /**
   * Initialize cookie manager by loading accounts from directory or fallback sources
   */
  private initialize(): void {
    // Try to load from directory first (production mode)
    const cookiesDir = this.getCookiesDirectory()
    if (cookiesDir && fs.existsSync(cookiesDir)) {
      try {
        this.loadAccountsFromDirectory(cookiesDir)
        if (this.accounts.length > 0) {
          logger.info("CookieManager initialized with directory-based rotation", {
            accountCount: this.accounts.length,
            directory: cookiesDir,
          })
          return
        }
      } catch (error) {
        logger.warn("Failed to load cookies from directory, trying fallback", {
          error: error instanceof Error ? error.message : String(error),
          directory: cookiesDir,
        })
      }
    }

    // Fallback to single file (backwards compatibility)
    const singleFile = this.getSingleCookieFile()
    if (singleFile && fs.existsSync(singleFile)) {
      try {
        this.loadFromSingleFile(singleFile)
        logger.info("CookieManager initialized with single file (backwards compatible)", {
          file: singleFile,
        })
        return
      } catch (error) {
        logger.warn("Failed to load cookies from single file, trying environment variable", {
          error: error instanceof Error ? error.message : String(error),
          file: singleFile,
        })
      }
    }

    // Fallback to environment variable (backwards compatible)
    const envCookies = process.env.LINKEDIN_COOKIES_JSON
    if (envCookies) {
      try {
        this.loadFromEnvironmentVariable(envCookies)
        logger.info("CookieManager initialized from environment variable")
        return
      } catch (error) {
        logger.error("Failed to load cookies from environment variable", {
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    // If we get here, no cookies were found
    throw new Error(
      "Missing LinkedIn cookies. Either create linkedin-cookies/ directory with account-*.json files, create linkedin-cookies.json file, or set LINKEDIN_COOKIES_JSON environment variable",
    )
  }

  /**
   * Get cookies directory path based on context
   */
  private getCookiesDirectory(): string | null {
    // Check for custom directory from env var
    const customDir = process.env.LINKEDIN_COOKIES_DIR
    if (customDir) {
      return customDir
    }

    // Try express-api directory (production)
    const expressApiDir = path.join(process.cwd(), "linkedin-cookies")
    if (fs.existsSync(expressApiDir)) {
      return expressApiDir
    }

    // Try sigma-engine directory (development)
    const sigmaEngineDir = path.join(process.cwd(), "linkedin-cookies")
    if (fs.existsSync(sigmaEngineDir)) {
      return sigmaEngineDir
    }

    // Try parent directory (if running from packages)
    const parentDir = path.join(process.cwd(), "..", "express-api", "linkedin-cookies")
    if (fs.existsSync(parentDir)) {
      return parentDir
    }

    return null
  }

  /**
   * Get single cookie file path (backwards compatibility)
   */
  private getSingleCookieFile(): string | null {
    // Try current directory
    const currentDir = path.join(process.cwd(), "linkedin-cookies.json")
    if (fs.existsSync(currentDir)) {
      return currentDir
    }

    // Try express-api directory
    const expressApiFile = path.join(process.cwd(), "..", "express-api", "linkedin-cookies.json")
    if (fs.existsSync(expressApiFile)) {
      return expressApiFile
    }

    // Try sigma-engine directory
    const sigmaEngineFile = path.join(process.cwd(), "linkedin-cookies.json")
    if (fs.existsSync(sigmaEngineFile)) {
      return sigmaEngineFile
    }

    return null
  }

  /**
   * Load all cookie files from directory
   * Supports two formats:
   * - Legacy: Array of cookies (uses fallback user agent from env)
   * - New: Object with { cookies: [], userAgent: string }
   */
  private loadAccountsFromDirectory(dir: string): void {
    const files = fs.readdirSync(dir)
    const cookieFiles = files
      .filter((file) => file.startsWith("account-") && file.endsWith(".json"))
      .sort((a, b) => {
        // Sort by account number: account-1.json, account-2.json, etc.
        const numA = parseInt(a.match(/account-(\d+)\.json/)?.[1] || "0", 10)
        const numB = parseInt(b.match(/account-(\d+)\.json/)?.[1] || "0", 10)
        return numA - numB
      })

    if (cookieFiles.length === 0) {
      throw new Error(`No account-*.json files found in ${dir}`)
    }

    const fallbackUserAgent = process.env.LINKEDIN_USER_AGENT

    for (const file of cookieFiles) {
      try {
        const filePath = path.join(dir, file)
        const fileContent = fs.readFileSync(filePath, "utf-8")
        const parsed = JSON.parse(fileContent)

        let cookies: unknown[]
        let userAgent: string

        // Support both legacy array format and new object format
        if (Array.isArray(parsed)) {
          // Legacy format: just an array of cookies
          cookies = parsed
          if (!fallbackUserAgent) {
            logger.warn(
              `${file} uses legacy format without userAgent. Set LINKEDIN_USER_AGENT env var or migrate to new format`,
              { filePath },
            )
            continue
          }
          userAgent = fallbackUserAgent
        } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.cookies)) {
          // New format: { cookies: [], userAgent: string }
          cookies = parsed.cookies
          userAgent = parsed.userAgent
          if (!userAgent) {
            if (!fallbackUserAgent) {
              logger.warn(`${file} missing userAgent and no LINKEDIN_USER_AGENT fallback`, {
                filePath,
              })
              continue
            }
            userAgent = fallbackUserAgent
          }
        } else {
          logger.warn(`Skipping ${file}: must be array or object with cookies array`, { filePath })
          continue
        }

        // Skip empty cookies
        if (cookies.length === 0) {
          logger.debug(`Skipping ${file}: empty cookies array`, { filePath })
          continue
        }

        const accountId = file.replace(".json", "")
        // Auto-assign proxy based on account number (account-1 → PROXY_LIST[0], etc.)
        const accountNum = parseInt(file.match(/account-(\d+)\.json/)?.[1] || "1", 10)
        const proxyIndex = (accountNum - 1) % PROXY_LIST.length
        const proxyUrl = PROXY_LIST[proxyIndex]

        this.accounts.push({
          id: accountId,
          cookies,
          userAgent,
          proxyUrl,
          filePath,
          requestCount: 0,
        })

        logger.debug(`Loaded account from file`, {
          accountId,
          cookieCount: cookies.length,
          hasCustomUserAgent: userAgent !== fallbackUserAgent,
          proxyIndex,
        })
      } catch (error) {
        logger.warn(`Failed to load account from ${file}`, {
          error: error instanceof Error ? error.message : String(error),
          file,
        })
      }
    }

    if (this.accounts.length === 0) {
      throw new Error(`No valid cookie files found in ${dir}`)
    }
  }

  /**
   * Load from single file (backwards compatibility)
   */
  private loadFromSingleFile(filePath: string): void {
    const fileContent = fs.readFileSync(filePath, "utf-8")
    const parsed = JSON.parse(fileContent)
    const fallbackUserAgent = process.env.LINKEDIN_USER_AGENT

    let cookies: unknown[]
    let userAgent: string

    if (Array.isArray(parsed)) {
      cookies = parsed
      if (!fallbackUserAgent) {
        throw new Error("LINKEDIN_USER_AGENT required for legacy cookie format")
      }
      userAgent = fallbackUserAgent
    } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.cookies)) {
      cookies = parsed.cookies
      userAgent = parsed.userAgent || fallbackUserAgent
      if (!userAgent) {
        throw new Error("userAgent required in cookie file or LINKEDIN_USER_AGENT env var")
      }
    } else {
      throw new Error("linkedin-cookies.json must be array or object with cookies array")
    }

    this.accounts.push({
      id: "single-account",
      cookies,
      userAgent,
      proxyUrl: PROXY_LIST[0], // Default to first proxy for single account
      filePath,
      requestCount: 0,
    })
  }

  /**
   * Load from environment variable (backwards compatibility)
   */
  private loadFromEnvironmentVariable(raw: string): void {
    try {
      const parsed = JSON.parse(raw)
      const fallbackUserAgent = process.env.LINKEDIN_USER_AGENT

      let cookies: unknown[]
      let userAgent: string

      if (Array.isArray(parsed)) {
        cookies = parsed
        if (!fallbackUserAgent) {
          throw new Error("LINKEDIN_USER_AGENT required for legacy cookie format")
        }
        userAgent = fallbackUserAgent
      } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.cookies)) {
        cookies = parsed.cookies
        userAgent = parsed.userAgent || fallbackUserAgent
        if (!userAgent) {
          throw new Error("userAgent required in LINKEDIN_COOKIES_JSON or set LINKEDIN_USER_AGENT")
        }
      } else {
        throw new Error("LINKEDIN_COOKIES_JSON must be array or object with cookies array")
      }

      this.accounts.push({
        id: "env-account",
        cookies,
        userAgent,
        proxyUrl: PROXY_LIST[0], // Default to first proxy for env account
        filePath: "environment variable",
        requestCount: 0,
      })
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error("Invalid LINKEDIN_COOKIES_JSON format: Not valid JSON")
      }
      throw new Error(
        `Invalid LINKEDIN_COOKIES_JSON format: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }

  /**
   * Check if global circuit breaker is active
   */
  isInGlobalCooldown(): boolean {
    if (!this.globalCooldownUntil) {
      return false
    }
    if (new Date() >= this.globalCooldownUntil) {
      // Cooldown expired, reset
      this.globalCooldownUntil = null
      return false
    }
    return true
  }

  /**
   * Activate global circuit breaker with exponential backoff
   */
  private activateGlobalCooldown(): void {
    this.consecutiveGlobalFailures++

    // Exponential backoff: 5, 10, 20, 40, 60 (capped) minutes
    const backoffMinutes = Math.min(
      this.baseGlobalCooldownMinutes * Math.pow(2, this.consecutiveGlobalFailures - 1),
      this.maxGlobalCooldownMinutes,
    )

    this.globalCooldownUntil = new Date(Date.now() + backoffMinutes * 60 * 1000)

    logger.error("All LinkedIn accounts unavailable - activating global cooldown", {
      consecutiveFailures: this.consecutiveGlobalFailures,
      cooldownMinutes: backoffMinutes,
      cooldownUntil: this.globalCooldownUntil.toISOString(),
      quarantinedAccounts: Array.from(this.quarantinedAccounts),
      failedAccounts: Array.from(this.failedAccounts.keys()),
    })
  }

  /**
   * Reset global cooldown counter (call when a request succeeds)
   */
  resetGlobalCooldown(): void {
    if (this.consecutiveGlobalFailures > 0) {
      logger.info("Request succeeded, resetting global cooldown counter", {
        previousFailureCount: this.consecutiveGlobalFailures,
      })
    }
    this.consecutiveGlobalFailures = 0
    this.globalCooldownUntil = null
  }

  /**
   * Get next account in rotation (skipping failed ones)
   * Returns null if no accounts available (circuit breaker open)
   */
  getNextAccount(): CookieAccount | null {
    if (this.accounts.length === 0) {
      return null
    }

    // Check global circuit breaker first
    if (this.isInGlobalCooldown()) {
      const remainingMs = this.globalCooldownUntil!.getTime() - Date.now()
      logger.warn("Global cooldown active, no accounts available", {
        remainingSeconds: Math.ceil(remainingMs / 1000),
        cooldownUntil: this.globalCooldownUntil!.toISOString(),
      })
      return null
    }

    // Clean up expired failures
    this.cleanupFailedAccounts()

    // Get available accounts (not failed and not quarantined)
    const availableAccounts = this.getAvailableAccounts()

    if (availableAccounts.length === 0) {
      // All accounts unavailable - activate circuit breaker instead of retrying
      this.activateGlobalCooldown()
      return null
    }

    // Find next available account
    let attempts = 0
    while (attempts < this.accounts.length) {
      const account = this.accounts[this.currentIndex]
      this.currentIndex = (this.currentIndex + 1) % this.accounts.length

      if (!this.isAccountFailed(account.id) && !this.quarantinedAccounts.has(account.id)) {
        account.lastUsed = new Date()
        account.requestCount = (account.requestCount || 0) + 1
        return account
      }

      attempts++
    }

    // Should never reach here, but just in case
    this.activateGlobalCooldown()
    return null
  }

  /**
   * Get available accounts (not failed and not quarantined)
   */
  private getAvailableAccounts(): CookieAccount[] {
    return this.accounts.filter(
      (account) => !this.isAccountFailed(account.id) && !this.quarantinedAccounts.has(account.id),
    )
  }

  /**
   * Check if account is currently in temporary failure state
   */
  private isAccountFailed(accountId: string): boolean {
    const failure = this.failedAccounts.get(accountId)
    if (!failure) {
      return false
    }
    return new Date() < failure.retryAfter
  }

  /**
   * Clean up expired failures
   */
  private cleanupFailedAccounts(): void {
    const now = new Date()
    for (const [accountId, failure] of this.failedAccounts.entries()) {
      if (now >= failure.retryAfter) {
        this.failedAccounts.delete(accountId)
        logger.debug(`Account ${accountId} recovered from ${failure.reason}, rejoining rotation`)
      }
    }
  }

  /**
   * Mark account as failed with reason tracking
   * Auth errors quarantine the account; rate limits use exponential backoff
   */
  markAccountFailed(accountId: string, reason: FailureReason, retryAfterMinutes?: number): void {
    const existingFailure = this.failedAccounts.get(accountId)
    const failureCount = (existingFailure?.failureCount || 0) + 1

    if (reason === "auth_error") {
      // Auth errors = cookies likely expired, quarantine until manual fix
      this.quarantinedAccounts.add(accountId)
      this.failedAccounts.delete(accountId) // Remove from temp failures

      logger.error(`Account ${accountId} quarantined due to auth error - needs cookie refresh`, {
        accountId,
        failureCount,
        totalQuarantined: this.quarantinedAccounts.size,
        remainingAccounts: this.accounts.length - this.quarantinedAccounts.size,
      })
      return
    }

    // Rate limit - use exponential backoff based on failure count
    const baseCooldown = retryAfterMinutes || this.failureCooldownMinutes
    const backoffCooldown = Math.min(baseCooldown * Math.pow(1.5, failureCount - 1), 240) // Cap at 4 hours
    const retryAfter = new Date(Date.now() + backoffCooldown * 60 * 1000)

    this.failedAccounts.set(accountId, {
      retryAfter,
      reason,
      failureCount,
    })

    logger.warn(`Account ${accountId} rate limited, cooldown with backoff`, {
      accountId,
      reason,
      failureCount,
      cooldownMinutes: Math.round(backoffCooldown),
      retryAfter: retryAfter.toISOString(),
    })
  }

  /**
   * Get account by ID
   */
  getAccount(accountId: string): CookieAccount | null {
    return this.accounts.find((account) => account.id === accountId) || null
  }

  /**
   * Check if any accounts are available for use
   */
  hasAvailableAccounts(): boolean {
    if (this.isInGlobalCooldown()) {
      return false
    }
    this.cleanupFailedAccounts()
    return this.getAvailableAccounts().length > 0
  }

  /**
   * Get time in milliseconds until next account becomes available
   * Returns null if accounts are available now or if all are quarantined
   */
  getTimeUntilNextAvailable(): number | null {
    // If in global cooldown, return that time
    if (this.globalCooldownUntil) {
      const remaining = this.globalCooldownUntil.getTime() - Date.now()
      if (remaining > 0) {
        return remaining
      }
    }

    // If accounts available now, return 0
    this.cleanupFailedAccounts()
    if (this.getAvailableAccounts().length > 0) {
      return 0
    }

    // Find earliest retry time from failed (non-quarantined) accounts
    let earliestRetry: number | null = null
    for (const [accountId, failure] of this.failedAccounts.entries()) {
      if (!this.quarantinedAccounts.has(accountId)) {
        const retryTime = failure.retryAfter.getTime()
        if (earliestRetry === null || retryTime < earliestRetry) {
          earliestRetry = retryTime
        }
      }
    }

    if (earliestRetry === null) {
      // All accounts are quarantined - no automatic recovery
      return null
    }

    return Math.max(0, earliestRetry - Date.now())
  }

  /**
   * Get total available accounts (not failed and not quarantined)
   */
  getAvailableAccountCount(): number {
    this.cleanupFailedAccounts()
    return this.getAvailableAccounts().length
  }

  /**
   * Get total accounts (including failed)
   */
  getTotalAccountCount(): number {
    return this.accounts.length
  }

  /**
   * Get count of quarantined accounts
   */
  getQuarantinedAccountCount(): number {
    return this.quarantinedAccounts.size
  }

  /**
   * Get list of quarantined account IDs (for admin/monitoring)
   */
  getQuarantinedAccounts(): string[] {
    return Array.from(this.quarantinedAccounts)
  }

  /**
   * Manually remove account from quarantine (after cookie refresh)
   */
  unquarantineAccount(accountId: string): boolean {
    if (this.quarantinedAccounts.has(accountId)) {
      this.quarantinedAccounts.delete(accountId)
      logger.info(`Account ${accountId} removed from quarantine`, { accountId })
      return true
    }
    return false
  }

  /**
   * Get current account (for logging/debugging)
   */
  getCurrentAccountId(): string | null {
    if (this.accounts.length === 0) {
      return null
    }
    const prevIndex = (this.currentIndex - 1 + this.accounts.length) % this.accounts.length
    return this.accounts[prevIndex]?.id || null
  }

  /**
   * Get status summary for monitoring/debugging
   */
  getStatus(): {
    totalAccounts: number
    availableAccounts: number
    failedAccounts: number
    quarantinedAccounts: number
    inGlobalCooldown: boolean
    globalCooldownUntil: string | null
    consecutiveGlobalFailures: number
  } {
    this.cleanupFailedAccounts()
    return {
      totalAccounts: this.accounts.length,
      availableAccounts: this.getAvailableAccounts().length,
      failedAccounts: this.failedAccounts.size,
      quarantinedAccounts: this.quarantinedAccounts.size,
      inGlobalCooldown: this.isInGlobalCooldown(),
      globalCooldownUntil: this.globalCooldownUntil?.toISOString() || null,
      consecutiveGlobalFailures: this.consecutiveGlobalFailures,
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let cookieManagerInstance: CookieManager | null = null

/**
 * Get the singleton CookieManager instance.
 * This ensures rotation state persists across requests.
 */
export function getCookieManager(failureCooldownMinutes: number = 30): CookieManager {
  if (!cookieManagerInstance) {
    cookieManagerInstance = new CookieManager(failureCooldownMinutes)
    logger.info("CookieManager singleton initialized", {
      accountCount: cookieManagerInstance.getTotalAccountCount(),
    })
  }
  return cookieManagerInstance
}
