"use client"

import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

import { RefreshCw, Home, AlertTriangle } from "lucide-react"
import { errorReporter } from "@/lib/error-reporting"

interface GlobalErrorProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    // Add breadcrumb for debugging
    errorReporter.addBreadcrumb(
      "Global error boundary triggered",
      "error",
      "error"
    )

    // Log error using our error reporting system with Sentry integration
    errorReporter.logError(error, "global-error")
  }, [error])

  // Don't show sensitive error details to users
  const displayError = "A critical error occurred"

  return (
    <html>
      <body>
        <div className="bg-background flex min-h-screen items-center justify-center p-4 font-sans antialiased">
          <Card className="mx-auto w-full max-w-md">
            <CardHeader className="text-center">
              <div className="bg-destructive/10 mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full">
                <AlertTriangle className="text-destructive h-6 w-6" />
              </div>
              <CardTitle className="text-xl">Critical Error</CardTitle>
              <CardDescription>
                A critical error occurred that prevented the application from
                loading properly.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="text-muted-foreground text-center text-sm">
                Please refresh the page or contact us at{" "}
                <a href="mailto:support@heysquib.com" className="underline">
                  support@heysquib.com
                </a>{" "}
                if the problem persists.
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-2">
              <Button onClick={reset} className="w-full" variant="primary">
                <RefreshCw className="mr-2 h-4 w-4" />
                Try Again
              </Button>

              <Button
                onClick={() => (window.location.href = "/")}
                variant="outline"
                className="w-full"
              >
                <Home className="mr-2 h-4 w-4" />
                Go to Homepage
              </Button>
            </CardFooter>
          </Card>
        </div>
      </body>
    </html>
  )
}
