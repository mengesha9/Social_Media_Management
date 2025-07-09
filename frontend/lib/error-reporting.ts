import * as Sentry from "@sentry/nextjs"

interface ErrorInfo {
  message: string
  stack?: string
  digest?: string
  timestamp: string
  userAgent: string
  url: string
  userId?: string
}

class ErrorReporting {
  private isClient = typeof window !== "undefined"

  logError(error: Error & { digest?: string }, context?: string) {
    const errorInfo: ErrorInfo = {
      message: error.message,
      stack: error.stack,
      digest: error.digest,
      timestamp: new Date().toISOString(),
      userAgent: this.isClient ? window.navigator.userAgent : "server",
      url: this.isClient ? window.location.href : "server",
    }

    // Send to Sentry in all environments (Sentry handles dev vs prod internally)
    this.sendToSentry(error, errorInfo, context)
  }

  private sendToSentry(
    error: Error & { digest?: string },
    errorInfo: ErrorInfo,
    context?: string
  ) {
    try {
      Sentry.withScope((scope) => {
        // Add context tags
        if (context) {
          scope.setTag("errorContext", context)
        }

        // Add error digest if available (Next.js specific)
        if (error.digest) {
          scope.setTag("nextjsDigest", error.digest)
        }

        // Add extra context information
        scope.setExtra("errorInfo", errorInfo)
        scope.setExtra("timestamp", errorInfo.timestamp)
        scope.setExtra("userAgent", errorInfo.userAgent)
        scope.setExtra("url", errorInfo.url)

        // Set error level based on context
        if (context === "global-error") {
          scope.setLevel("fatal")
        } else if (context === "page-error") {
          scope.setLevel("error")
        } else {
          scope.setLevel("error")
        }

        // Capture the exception
        Sentry.captureException(error)
      })
    } catch (sentryError) {
      // Don't let Sentry errors crash the app
      console.error("Failed to report error to Sentry:", sentryError)
    }
  }

  // Utility method for logging custom errors
  logCustomError(message: string, details?: Record<string, any>) {
    const customError = new Error(message)
    if (details) {
      Object.assign(customError, details)
    }
    this.logError(customError, "custom")
  }

  // Utility method for logging user actions that led to errors
  logErrorWithUserContext(
    error: Error & { digest?: string },
    context: string,
    userContext?: {
      userId?: string
      userEmail?: string
      action?: string
      route?: string
    }
  ) {
    if (userContext) {
      Sentry.withScope((scope) => {
        if (userContext.userId) {
          scope.setUser({
            id: userContext.userId,
            email: userContext.userEmail,
          })
        }
        if (userContext.action) {
          scope.setTag("userAction", userContext.action)
        }
        if (userContext.route) {
          scope.setTag("route", userContext.route)
        }

        this.logError(error, context)
      })
    } else {
      this.logError(error, context)
    }
  }

  // Setup global error handlers (already handled by Sentry, but kept for consistency)
  setupGlobalErrorHandlers() {
    if (!this.isClient) return

    // Sentry already handles these, but we can add custom logic if needed
    window.addEventListener("error", (event) => {
      // Additional custom handling if needed
      console.debug("Global error captured by Sentry")
    })

    window.addEventListener("unhandledrejection", (event) => {
      // Additional custom handling if needed
      console.debug("Unhandled promise rejection captured by Sentry")
    })
  }

  // Utility to add breadcrumbs for debugging
  addBreadcrumb(
    message: string,
    category: string = "custom",
    level: "info" | "warning" | "error" = "info"
  ) {
    Sentry.addBreadcrumb({
      message,
      category,
      level,
      timestamp: Date.now() / 1000,
    })
  }

  // Set user context for better error tracking
  setUserContext(user: { id: string; email?: string; username?: string }) {
    Sentry.setUser(user)
  }

  // Clear user context (e.g., on logout)
  clearUserContext() {
    Sentry.setUser(null)
  }
}

export const errorReporter = new ErrorReporting()

// Auto-setup global error handlers in the browser
if (typeof window !== "undefined") {
  errorReporter.setupGlobalErrorHandlers()
}
