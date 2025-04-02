"use client"

import { Button } from "@/components/new-dashboard/ui/button"
import { UserInfo } from "@/lib/database/user/getUserInfo"
import { resendVerificationEmail } from "@/new-src/actions/server/auth"
import { useEffect, useState } from "react"
import IconRender from "../icon/icon-render"

export default function EmailValidation({
  email,
  name,
  user,
}: {
  email: string
  name: string
  user: UserInfo
}) {
  const [isLoading, setIsLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)

  useEffect(() => {
    let timeoutId: NodeJS.Timeout | undefined

    if (emailSent) {
      timeoutId = setTimeout(() => {
        setEmailSent(false)
      }, 10000)
    }

    // Cleanup function to clear the timeout when component unmounts or emailSent changes
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    }
  }, [emailSent])

  const handleResendVerificationEmail = async () => {
    setIsLoading(true)
    try {
      const result = await resendVerificationEmail(
        user,
        email,
        name,
        `${process.env.NEXT_PUBLIC_APP_URL}/new-dashboard/verification/email-verification`
      )
      setIsLoading(false)
      if (result) {
        setEmailSent(true)
      }
    } catch (error) {
      setIsLoading(false)
      console.error("Failed to resend verification email:", error)
    }
  }

  return (
    <div className="flex flex-row items-start gap-3 border border-amber-300/50 rounded-md p-3 bg-amber-50">
      <div className="h-6 flex flex-col items-center justify-center">
        <IconRender
          iconName="triangle-alert"
          className="w-5 h-5 text-amber-500"
        />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-1">
          <h4 className="text-gray-900 text-md font-medium">
            Verify Your Email
          </h4>
          <p className="text-md text-gray-600">
            A verification link has been sent to your email. Please click the
            link to validate your email address and proceed.
          </p>
        </div>
        <div className="flex flex-row items-center gap-2">
          {emailSent && (
            <div className="flex flex-row items-center h-9">
              <p className="text-sm text-amber-600 text-medium">
                Verification Email Sent
              </p>
            </div>
          )}
          {!emailSent && (
            <Button
              variant="link"
              className="p-0 text-amber-600"
              onClick={handleResendVerificationEmail}
              disabled={isLoading}
            >
              {isLoading ? "Resending..." : "Resend Verification Email"}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
