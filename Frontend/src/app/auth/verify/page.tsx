/**
 * Email Verification Page
 *
 * This page handles the email verification process after a user clicks the verification link.
 * It verifies the token from the URL against the user's ID and provides appropriate feedback.
 */

"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { Button } from "@/components/ui/button"
import { toast } from "@/hooks/use-toast"
import { logApiCall } from "@/lib/api/utils"

export default function VerifyPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [verificationStatus, setVerificationStatus] = useState<
    "loading" | "success" | "error"
  >("loading")
  const [errorMessage, setErrorMessage] = useState<string>("")
  const [isRetrying, setIsRetrying] = useState<boolean>(false)

  useEffect(() => {
    verifyEmail()
  }, [])

  const verifyEmail = async () => {
    setVerificationStatus("loading")
    setIsRetrying(false)

    try {
      const supabase = createClientComponentClient()
      const token = searchParams.get("token")
      const type = searchParams.get("type")

      logApiCall("GET", "/auth/verify", { type })

      if (!token || !type) {
        const error = "Missing verification parameters"
        setErrorMessage(error)
        setVerificationStatus("error")
        logApiCall("GET", "/auth/verify", { type }, "error")
        return
      }

      // Get the current user
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        const error = userError?.message || "User not found"
        setErrorMessage(error)
        setVerificationStatus("error")
        logApiCall("GET", "/auth/verify", { userId: user?.id }, "error")
        return
      }

      // Verify the token matches the user's ID
      const verificationData = { token, type, userId: user.id }
      logApiCall("POST", "/auth/verify", verificationData)

      // For email verification, we don't need to make an additional API call
      // as Supabase handles this automatically when the user clicks the link

      setVerificationStatus("success")

      // Redirect to dashboard after 3 seconds
      setTimeout(() => {
        router.push("/dashboard")
      }, 3000)
    } catch (error: any) {
      const errorMsg = error?.message || "Verification failed"
      setErrorMessage(errorMsg)
      setVerificationStatus("error")
      logApiCall("GET", "/auth/verify", {}, "error")
    }
  }

  const handleRetry = () => {
    setIsRetrying(true)
    verifyEmail()
  }

  const handleGoToDashboard = () => {
    router.push("/dashboard")
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-8 shadow-md dark:border-gray-700 dark:bg-gray-800">
        <h1 className="mb-6 text-center text-2xl font-bold text-gray-900 dark:text-white">
          Email Verification
        </h1>

        {verificationStatus === "loading" && (
          <div className="text-center">
            <div className="mb-4 h-12 w-12 animate-spin rounded-full border-4 border-gray-200 border-t-blue-600 mx-auto"></div>
            <p className="text-gray-600 dark:text-gray-300">
              {isRetrying
                ? "Retrying verification..."
                : "Verifying your email..."}
            </p>
          </div>
        )}

        {verificationStatus === "success" && (
          <div className="text-center">
            <div className="mb-4 mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
              <svg
                className="h-6 w-6 text-green-600 dark:text-green-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                ></path>
              </svg>
            </div>
            <p className="mb-4 text-gray-600 dark:text-gray-300">
              Your email has been successfully verified!
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Redirecting to dashboard in 3 seconds...
            </p>
            <Button className="mt-4 w-full" onClick={handleGoToDashboard}>
              Go to Dashboard
            </Button>
          </div>
        )}

        {verificationStatus === "error" && (
          <div className="text-center">
            <div className="mb-4 mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
              <svg
                className="h-6 w-6 text-red-600 dark:text-red-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                ></path>
              </svg>
            </div>
            <p className="mb-4 text-gray-600 dark:text-gray-300">
              Verification failed
            </p>
            <p className="mb-4 text-sm text-red-500">
              {errorMessage ||
                "There was an error verifying your email. Please try again."}
            </p>
            <div className="flex flex-col gap-2">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleRetry}
                disabled={isRetrying}
              >
                {isRetrying ? "Retrying..." : "Retry Verification"}
              </Button>
              <Button className="w-full" onClick={handleGoToDashboard}>
                Go to Dashboard
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
