import { useCallback, useEffect } from "react"
import { errorReporter } from "@/lib/error-reporting"
import { usePathname } from "next/navigation"

interface UserContext {
  id?: string
  email?: string
  username?: string
}

interface UseErrorReportingOptions {
  user?: UserContext
  context?: string
}

export function useErrorReporting(options: UseErrorReportingOptions = {}) {
  const pathname = usePathname()
  const { user, context } = options

  // Set user context when hook is initialized
  useEffect(() => {
    if (user?.id) {
      errorReporter.setUserContext({
        id: user.id,
        email: user.email,
        username: user.username,
      })
    }
  }, [user])

  // Add breadcrumb for route changes
  useEffect(() => {
    errorReporter.addBreadcrumb(
      `Navigated to ${pathname}`,
      "navigation",
      "info"
    )
  }, [pathname])

  const reportError = useCallback(
    (error: Error, errorContext?: string, userAction?: string) => {
      const fullContext = errorContext || context || "unknown"

      if (user?.id && userAction) {
        errorReporter.logErrorWithUserContext(error, fullContext, {
          userId: user.id,
          userEmail: user.email,
          action: userAction,
          route: pathname || undefined,
        })
      } else {
        errorReporter.logError(error, fullContext)
      }
    },
    [user, context, pathname]
  )

  const addBreadcrumb = useCallback(
    (
      message: string,
      category: string = "custom",
      level: "info" | "warning" | "error" = "info"
    ) => {
      errorReporter.addBreadcrumb(message, category, level)
    },
    []
  )

  const reportCustomError = useCallback(
    (message: string, details?: Record<string, any>, userAction?: string) => {
      const error = new Error(message)
      if (details) {
        Object.assign(error, details)
      }
      reportError(error, context, userAction)
    },
    [reportError, context]
  )

  const clearUserContext = useCallback(() => {
    errorReporter.clearUserContext()
  }, [])

  return {
    reportError,
    reportCustomError,
    addBreadcrumb,
    clearUserContext,
  }
}
