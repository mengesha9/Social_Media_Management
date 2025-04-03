"use client"

import { useEffect, useState } from "react"

type EmailValidationMessageProps = {
  title: string
  message: string
}

export default function EmailValidationMessage({
  title,
  message,
}: EmailValidationMessageProps) {
  const [countdown, setCountdown] = useState(10)

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          try {
            window.close()
          } catch {
            // If we're still here after trying to close, window.close() failed
            console.error("Failed to close tab")
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  return (
    <div className="flex justify-center mt-32">
      <div className="bg-white rounded-md p-4 border border-gray-200 w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-4">
          {title || "Invalid token"}
        </h1>
        <p className="text-center text-gray-700 mb-4">
          {message || "Please check your email for a valid token"}
        </p>
        <p className="text-center text-gray-500 text-sm">
          This tab will automatically close in <span>{countdown}</span> seconds.
        </p>
      </div>
    </div>
  )
}
