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

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function Error({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    // Add breadcrumb for debugging
    errorReporter.addBreadcrumb(
      "Page error boundary triggered",
      "error",
      "error"
    )

    // Log error using our error reporting system with Sentry integration
    errorReporter.logError(error, "page-error")
  }, [error])

  return (
    <div className="bg-background flex min-h-screen items-center justify-center p-4">
      <Card className="mx-auto w-full max-w-md">
        <CardHeader className="text-center">
          <div className="bg-destructive/10 mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full">
            <AlertTriangle className="text-destructive h-6 w-6" />
          </div>
          <CardTitle className="text-xl">Oops! Something went wrong</CardTitle>
          <CardDescription>
            We apologize for the inconvenience. An error occurred while
            processing your request.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="text-muted-foreground text-center text-sm">
            If this problem continues, please contact us at{" "}
            <a href="mailto:support@heysquib.com" className="underline">
              support@heysquib.com
            </a>
            .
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
  )
}
