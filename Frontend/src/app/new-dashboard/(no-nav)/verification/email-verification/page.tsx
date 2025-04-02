"use client"

import LayoutContent, {
  LayoutContentMain,
} from "@/components/new-dashboard/layouts/layout-content"
import { updateUserValidation } from "@/new-src/actions/server/auth"
import { useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

export default function EmailVerificationPage() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")
  const [countdown, setCountdown] = useState(10)
  const [isTokenValid, setIsTokenValid] = useState(true)
  const [isTokenExpired, setIsTokenExpired] = useState(true)
  const [isToken, setIsToken] = useState(true)

  const updateUser = useCallback(async (userId: string) => {
    const updatedUser = await updateUserValidation(userId)
    console.log("Updated user: ", updatedUser)
  }, [])

  useEffect(() => {
    if (token) {
      // Decode the token
      const decodedToken = atob(token)

      // Split the token into userId and timestamp
      const [userId, timestamp] = decodedToken.split(":")

      // Get the current timestamp
      const currentTimestamp = Date.now()

      // Convert the timestamp to an integer
      const tokenTimestamp = parseInt(timestamp, 10)

      // Check if the token has expired
      const isExpired = currentTimestamp - tokenTimestamp > 1000 * 60 * 60 * 24 // 24 hours

      if (isExpired) {
        setIsTokenExpired(true)
      } else {
        updateUser(userId)
        setIsTokenValid(true)
      }

      setIsToken(true)
    }
  }, [token, updateUser])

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

  if (!token) {
    setIsToken(false)
  }

  const generateMessage = () => {
    if (!isToken) {
      return "Invalid token"
    } else if (isTokenValid) {
      return "Email verification successful"
    } else if (isTokenExpired) {
      return "Token expired"
    }
  }

  return (
    <LayoutContent>
      <LayoutContentMain>
        <div className="group flex justify-center mt-32">
          <div className="bg-white rounded-md p-4 border border-gray-200 w-full max-w-md">
            <h1 className="text-2xl font-bold text-center mb-4">
              {generateMessage()}
            </h1>
            <p className="text-center text-gray-700 mb-4">
              Your email has been successfully verified. Thank you for
              confirming your account.
            </p>
            <p className="text-center text-gray-500 text-sm">
              This tab will automatically close in <span>{countdown}</span>{" "}
              seconds.
            </p>
          </div>
        </div>
      </LayoutContentMain>
    </LayoutContent>
  )
}
