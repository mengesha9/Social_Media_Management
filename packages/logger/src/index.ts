import { Logtail } from "@logtail/node"
import { config } from "dotenv"

config({ path: "../.env" })

enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

type Environment = "development" | "staging" | "production"

class Logger {
  private level: LogLevel
  private logtail: Logtail | null = null
  private environment: Environment
  private enableConsoleLogging: boolean = true
  private enableRemoteLogging: boolean = false

  constructor(level: LogLevel = LogLevel.INFO) {
    this.level = level
    this.environment = this.detectEnvironment()
    this.configureLoggingMethods()
    this.initializeBetterStack()
  }

  private detectEnvironment(): Environment {
    const nodeEnv = process.env.NODE_ENV?.toLowerCase()

    // Check for common staging indicators
    if (
      nodeEnv === "staging" ||
      process.env.VERCEL_ENV === "preview" ||
      process.env.RAILWAY_ENVIRONMENT === "staging" ||
      process.env.APP_ENV === "staging"
    ) {
      return "staging"
    }

    // Check for production
    if (
      nodeEnv === "production" ||
      process.env.VERCEL_ENV === "production" ||
      process.env.RAILWAY_ENVIRONMENT === "production"
    ) {
      return "production"
    }

    // Default to development
    return "development"
  }

  private configureLoggingMethods() {
    switch (this.environment) {
      case "development":
        this.enableConsoleLogging = true
        this.enableRemoteLogging = false // Optional in dev, only if token is provided
        break
      case "staging":
        this.enableConsoleLogging = true // Keep console for debugging
        this.enableRemoteLogging = true
        break
      case "production":
        this.enableConsoleLogging = true // Enable console in production for BetterStack
        this.enableRemoteLogging = true
        break
    }
  }

  private initializeBetterStack() {
    const sourceToken = process.env.BETTERSTACK_SOURCE_TOKEN
    const ingestionHost = process.env.BETTERSTACK_INGESTING_HOST || "in.logs.betterstack.com"

    // Only initialize if remote logging is enabled or token is explicitly provided
    if (sourceToken && (this.enableRemoteLogging || this.environment === "development")) {
      try {
        this.logtail = new Logtail(sourceToken, {
          endpoint: `https://${ingestionHost}`,
        })

        if (this.environment === "development") {
          console.info(`[Logger] BetterStack initialized for ${this.environment} environment`)
        }
      } catch (error) {
        if (this.enableConsoleLogging) {
          console.error("[Logger] Failed to initialize BetterStack:", error)
        }
      }
    } else if (this.enableRemoteLogging && !sourceToken) {
      if (this.enableConsoleLogging) {
        console.warn(
          `[Logger] BetterStack token missing in ${this.environment} environment - remote logging disabled`,
        )
      }
    }
  }

  private async log(level: LogLevel, message: string, ...args: any[]) {
    if (level < this.level) return

    const timestamp = new Date().toISOString()
    const levelName = LogLevel[level]
    const prefix = `[${timestamp}] [${levelName}] [${this.environment.toUpperCase()}]`

    // Console logging (based on environment configuration)
    if (this.enableConsoleLogging) {
      switch (level) {
        case LogLevel.DEBUG:
          console.debug(prefix, message, ...args)
          break
        case LogLevel.INFO:
          console.info(prefix, message, ...args)
          break
        case LogLevel.WARN:
          console.warn(prefix, message, ...args)
          break
        case LogLevel.ERROR:
          console.error(prefix, message, ...args)
          break
      }
    }

    // BetterStack logging (if configured and enabled)
    if (this.logtail && (this.enableRemoteLogging || this.environment === "development")) {
      try {
        const logData = {
          message,
          level: levelName.toLowerCase(),
          timestamp,
          environment: this.environment,
          ...(args.length > 0 && { data: args }),
        }

        switch (level) {
          case LogLevel.DEBUG:
            await this.logtail.debug(message, logData)
            break
          case LogLevel.INFO:
            await this.logtail.info(message, logData)
            break
          case LogLevel.WARN:
            await this.logtail.warn(message, logData)
            break
          case LogLevel.ERROR:
            await this.logtail.error(message, logData)
            break
        }
      } catch (error) {
        if (this.enableConsoleLogging) {
          console.error("[Logger] Failed to send log to BetterStack:", error)
        }
      }
    }
  }

  debug(message: string, ...args: any[]) {
    return this.log(LogLevel.DEBUG, message, ...args)
  }

  info(message: string, ...args: any[]) {
    return this.log(LogLevel.INFO, message, ...args)
  }

  warn(message: string, ...args: any[]) {
    return this.log(LogLevel.WARN, message, ...args)
  }

  error(message: string, ...args: any[]) {
    return this.log(LogLevel.ERROR, message, ...args)
  }

  setLevel(level: LogLevel) {
    this.level = level
  }

  getEnvironment(): Environment {
    return this.environment
  }

  isRemoteLoggingEnabled(): boolean {
    return this.enableRemoteLogging && this.logtail !== null
  }

  // Flush logs to BetterStack (useful for serverless environments)
  async flush() {
    if (this.logtail) {
      try {
        await this.logtail.flush()
      } catch (error) {
        if (this.enableConsoleLogging) {
          console.error("[Logger] Failed to flush logs to BetterStack:", error)
        }
      }
    }
  }
}

// Create and export default logger instance
const logLevel = process.env.LOG_LEVEL

if (!logLevel && process.env.NODE_ENV !== "production") {
  console.error("LOG_LEVEL is not set, defaulting to INFO")
}

let level = LogLevel.INFO

switch (logLevel) {
  case "debug":
    level = LogLevel.DEBUG
    break
  case "warn":
    level = LogLevel.WARN
    break
  case "error":
    level = LogLevel.ERROR
    break
  default:
    level = LogLevel.INFO
}

const logger = new Logger(level)

// Support both CommonJS and ESM
export default logger
export { Logger, logger, LogLevel, type Environment }
