'use client'

import { Button } from "@/components/ui/button"
import { FallbackProps } from "react-error-boundary"

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <div className="flex flex-col items-center justify-center h-[50vh] w-full gap-4 p-4">
      <h2 className="text-2xl font-bold text-red-500">Something went wrong</h2>
      <p className="text-muted-foreground text-center max-w-xl">
        {error.message || "An unexpected error occurred"}
      </p>
      <Button onClick={resetErrorBoundary}>Try again</Button>
    </div>
  )
} 