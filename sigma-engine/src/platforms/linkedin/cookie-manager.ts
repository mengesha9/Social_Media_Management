/**
 * LinkedIn Cookie Manager
 * 
 * Manages rotation of multiple LinkedIn account cookies to prevent rate limiting
 * and distribute load across accounts.
 */
import fs from "fs"
import path from "path"
import logger from "@squib/logger"

export interface CookieAccount {
  id: string // e.g., "account-1"
  cookies: unknown[] // Cookie array
  filePath: string // Path to source file
  lastUsed?: Date // When last used (for load balancing)
  requestCount?: number // Total requests (for load balancing)
}

export class CookieManager {
  private accounts: CookieAccount[] = []
  private currentIndex: number = 0
  private failedAccounts: Map<string, Date> = new Map() // accountId -> retryAfter
  private readonly failureCooldownMinutes: number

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
      "Missing LinkedIn cookies. Either create linkedin-cookies/ directory with account-*.json files, create linkedin-cookies.json file, or set LINKEDIN_COOKIES_JSON environment variable"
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

    for (const file of cookieFiles) {
      try {
        const filePath = path.join(dir, file)
        const fileContent = fs.readFileSync(filePath, "utf-8")
        const parsed = JSON.parse(fileContent)

        if (!Array.isArray(parsed)) {
          logger.warn(`Skipping ${file}: must contain a JSON array`, { filePath })
          continue
        }

        // Skip empty arrays (placeholder files)
        if (parsed.length === 0) {
          logger.debug(`Skipping ${file}: empty array (placeholder)`, { filePath })
          continue
        }

        const accountId = file.replace(".json", "")
        this.accounts.push({
          id: accountId,
          cookies: parsed,
          filePath,
          requestCount: 0,
        })

        logger.debug(`Loaded account from file`, { accountId, cookieCount: parsed.length })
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

    if (!Array.isArray(parsed)) {
      throw new Error("linkedin-cookies.json must contain a JSON array")
    }

    this.accounts.push({
      id: "single-account",
      cookies: parsed,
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
      if (!Array.isArray(parsed)) {
        throw new Error("LINKEDIN_COOKIES_JSON must be a JSON array")
      }

      this.accounts.push({
        id: "env-account",
        cookies: parsed,
        filePath: "environment variable",
        requestCount: 0,
      })
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error("Invalid LINKEDIN_COOKIES_JSON format: Not valid JSON")
      }
      throw new Error(
        `Invalid LINKEDIN_COOKIES_JSON format: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  /**
   * Get next account in rotation (skipping failed ones)
   */
  getNextAccount(): CookieAccount | null {
    if (this.accounts.length === 0) {
      return null
    }

    // Clean up expired failures
    this.cleanupFailedAccounts()

    // If all accounts are failed, reset failures and try again
    const availableAccounts = this.getAvailableAccounts()
    if (availableAccounts.length === 0) {
      logger.warn("All accounts are temporarily unavailable, resetting failures and retrying")
      this.failedAccounts.clear()
      return this.accounts[this.currentIndex] || null
    }

    // Find next available account
    let attempts = 0
    while (attempts < this.accounts.length) {
      const account = this.accounts[this.currentIndex]
      this.currentIndex = (this.currentIndex + 1) % this.accounts.length

      if (!this.isAccountFailed(account.id)) {
        account.lastUsed = new Date()
        account.requestCount = (account.requestCount || 0) + 1
        return account
      }

      attempts++
    }

    // Should never reach here, but just in case
    return this.accounts[0] || null
  }

  /**
   * Get available accounts (not failed)
   */
  private getAvailableAccounts(): CookieAccount[] {
    return this.accounts.filter((account) => !this.isAccountFailed(account.id))
  }

  /**
   * Check if account is currently failed
   */
  private isAccountFailed(accountId: string): boolean {
    const retryAfter = this.failedAccounts.get(accountId)
    if (!retryAfter) {
      return false
    }

    return new Date() < retryAfter
  }

  /**
   * Clean up expired failures
   */
  private cleanupFailedAccounts(): void {
    const now = new Date()
    for (const [accountId, retryAfter] of this.failedAccounts.entries()) {
      if (now >= retryAfter) {
        this.failedAccounts.delete(accountId)
        logger.debug(`Account ${accountId} recovered from failure, rejoining rotation`)
      }
    }
  }

  /**
   * Mark account as failed (rate limited or auth error)
   */
  markAccountFailed(accountId: string, retryAfterMinutes?: number): void {
    const cooldown = retryAfterMinutes || this.failureCooldownMinutes
    const retryAfter = new Date(Date.now() + cooldown * 60 * 1000)
    this.failedAccounts.set(accountId, retryAfter)

    logger.warn(`Account ${accountId} marked as failed, will retry after ${cooldown} minutes`, {
      accountId,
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
   * Get total available accounts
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
   * Get current account (for logging/debugging)
   */
  getCurrentAccountId(): string | null {
    if (this.accounts.length === 0) {
      return null
    }
    const prevIndex = (this.currentIndex - 1 + this.accounts.length) % this.accounts.length
    return this.accounts[prevIndex]?.id || null
  }
}

