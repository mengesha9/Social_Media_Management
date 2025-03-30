"use client"

import Link from "next/link"
import { useEffect } from "react"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <html lang="en">
      <body>
        <div className="flex flex-col items-center justify-center min-h-screen px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">Something went wrong!</h2>
          <p className="mb-6">An unexpected server error has occurred.</p>
          <div className="flex gap-4">
            <button
              onClick={() => reset()}
              className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              Try again
            </button>
            <Link
              href="/"
              className="px-4 py-2 rounded bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Return Home
            </Link>
          </div>
        </div>
      </body>
    </html>
  )
}
