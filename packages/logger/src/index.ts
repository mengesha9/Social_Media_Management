import { config } from "dotenv"

config({ path: "../.env" })

enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

class Logger {
  private level: LogLevel

  constructor(level: LogLevel = LogLevel.INFO) {
    this.level = level
  }

  private log(level: LogLevel, message: string, ...args: any[]) {
    if (level < this.level) return

    const timestamp = new Date().toISOString()
    const levelName = LogLevel[level]
    const prefix = `[${timestamp}] [${levelName}]`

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

  debug(message: string, ...args: any[]) {
    this.log(LogLevel.DEBUG, message, ...args)
  }

  info(message: string, ...args: any[]) {
    this.log(LogLevel.INFO, message, ...args)
  }

  warn(message: string, ...args: any[]) {
    this.log(LogLevel.WARN, message, ...args)
  }

  error(message: string, ...args: any[]) {
    this.log(LogLevel.ERROR, message, ...args)
  }

  setLevel(level: LogLevel) {
    this.level = level
  }
}

// Create and export default logger instance
const logLevel = process.env.LOG_LEVEL

if (!logLevel) {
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

export default logger
