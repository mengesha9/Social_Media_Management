"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useErrorReporting } from "@/hooks/use-error-reporting"

// Component that throws an error when rendered
function CrashingComponent({ shouldCrash }: { shouldCrash: boolean }) {
  if (shouldCrash) {
    throw new Error("This is a test React render error!")
  }
  return <div>Component is working fine!</div>
}

export default function TestErrorsPage() {
  const [shouldCrash, setShouldCrash] = useState(false)
  const { reportError, reportCustomError, addBreadcrumb } = useErrorReporting({
    user: { id: "test-user-123", email: "test@example.com" },
    context: "error-testing",
  })

  const handleAsyncError = async () => {
    try {
      addBreadcrumb("Starting async operation test", "test", "info")

      // Simulate an async operation that fails
      await new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error("This is a test async error!"))
        }, 1000)
      })
    } catch (error) {
      reportError(error as Error, "async-test", "async-operation")
    }
  }

  const handleCustomError = () => {
    addBreadcrumb("User triggered custom error test", "test", "warning")
    reportCustomError(
      "This is a test custom error!",
      {
        testData: "some test context",
        userId: "test-user-123",
        action: "custom-error-button",
      },
      "custom-error-test"
    )
  }

  const handleUnhandledPromiseRejection = () => {
    addBreadcrumb("Triggering unhandled promise rejection", "test", "warning")

    // This will trigger an unhandled promise rejection
    Promise.reject(new Error("This is an unhandled promise rejection!"))
  }

  const handleGlobalError = () => {
    addBreadcrumb("Triggering global error", "test", "error")

    // This will throw an error outside of React's error boundary
    setTimeout(() => {
      throw new Error("This is a global JavaScript error!")
    }, 100)
  }

  return (
    <div className="container mx-auto space-y-6 p-8">
      <Card>
        <CardHeader>
          <CardTitle>🧪 Error Testing Dashboard</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Use these buttons to test different error scenarios and verify
            Sentry integration:
          </p>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Button
              onClick={() => setShouldCrash(true)}
              variant="destructive"
              className="w-full"
            >
              🔥 Trigger React Error Boundary
            </Button>

            <Button
              onClick={handleAsyncError}
              variant="destructive"
              className="w-full"
            >
              ⏳ Trigger Async Error
            </Button>

            <Button
              onClick={handleCustomError}
              variant="destructive"
              className="w-full"
            >
              📝 Trigger Custom Error
            </Button>

            <Button
              onClick={handleUnhandledPromiseRejection}
              variant="destructive"
              className="w-full"
            >
              💥 Unhandled Promise Rejection
            </Button>

            <Button
              onClick={handleGlobalError}
              variant="destructive"
              className="w-full"
            >
              🌍 Global JavaScript Error
            </Button>

            <Button
              onClick={() => (window.location.href = "/non-existent-page")}
              variant="outline"
              className="w-full"
            >
              🔍 Test 404 Page
            </Button>
          </div>

          <div className="mt-6">
            <h3 className="mb-2 font-semibold">Testing Instructions:</h3>
            <ol className="text-muted-foreground space-y-1 text-sm">
              <li>1. Open your Sentry dashboard in another tab</li>
              <li>2. Click any error button above</li>
              <li>3. Check Sentry for the error (may take 30-60 seconds)</li>
              <li>4. Verify error context, user info, and breadcrumbs</li>
            </ol>
          </div>

          <div className="bg-muted/50 rounded border p-4">
            <CrashingComponent shouldCrash={shouldCrash} />
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
