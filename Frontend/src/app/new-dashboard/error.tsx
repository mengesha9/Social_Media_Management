"use client"

import LayoutPage, {
  LayoutPageContent,
  LayoutPageNavigation,
} from "@/components/new-dashboard/layouts/layout-page"
import MainNavigation from "@/components/new-dashboard/navigation/main/main-navigation"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()

  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Dashboard error:", error)
  }, [error])

  return (
    <LayoutPage>
      <LayoutPageNavigation>
        <MainNavigation />
      </LayoutPageNavigation>
      <LayoutPageContent>
        <div className="flex flex-col items-center justify-center h-full p-4 gap-6">
          <h1 className="text-3xl font-bold text-red-500">
            Something went wrong
          </h1>
          <p className="text-xl text-muted-foreground max-w-xl text-center">
            {error.message || "An unexpected error occurred. Please try again."}
          </p>
          <div className="flex gap-4">
            <Button onClick={reset} variant="primary">
              Try again
            </Button>
            <Button
              onClick={() => router.push("/new-dashboard/overview")}
              variant="outline"
            >
              Go to Home
            </Button>
          </div>
        </div>
      </LayoutPageContent>
    </LayoutPage>
  )
}
