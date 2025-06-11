"use client"

import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="space-y-6 text-center">
        <h1 className="text-muted-foreground text-6xl font-bold">404</h1>
        <h2 className="text-4xl font-bold">Page Not Found</h2>
        <p className="text-muted-foreground max-w-md text-lg">
          Sorry, we couldn&apos;t find the page you&apos;re looking for. It
          might have been moved, deleted, or doesn&apos;t exist.
        </p>
        <div className="flex justify-center gap-4">
          <Link
            href="/"
            className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg px-6 py-3 transition-colors"
          >
            Go Home
          </Link>
          <button
            onClick={() => window.history.back()}
            className="border-border hover:bg-muted rounded-lg border px-6 py-3 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    </div>
  )
}
