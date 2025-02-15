"use client"
import AuthLayout from "@/components/layout/auth-layout"
import { buttonVariants } from "@/components/ui/button"
import ResetPasswordForm from "@/features/auth/components/agents/reset-password-form"
import { auth } from "@/lib/firebase/firebase"
import { verifyPasswordResetCode } from "firebase/auth"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

export default function page() {
  const searchParams = useSearchParams()
  const code = searchParams.get("code")

  const [email, setEmail] = useState<string | null>(null)
  useEffect(() => {
    const verify = async () => {
      if (!code) {
        return
      }
      const codeEmail = await verifyPasswordResetCode(auth, code)
      setEmail(codeEmail)
    }
    verify()
  }, [code])

  if (!code || !email) {
    return (
      <AuthLayout isSignIn={true}>
        <div className="flex flex-col items-center mt-12 w-[320px] mx-auto gap-4">
          <div className="flex flex-col items-center gap-2">
            <h3 className="text-2xl font-semibold">Invalid code provided</h3>
            <p className="text-base text-gray-500 text-center">
              The code you provided is invalid. Please try again.
            </p>
            <Link
              href="/accounts/sign-in"
              className={`w-full mt-8 ${buttonVariants({ variant: "primary" })}`}
            >
              Go to sign in
            </Link>
            <Link
              href="/accounts/sign-up"
              className={`w-full ${buttonVariants({ variant: "link" })}`}
            >
              Send another link
            </Link>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout isSignIn={true}>
      <div className="flex flex-col items-center mt-24 w-[320px] mx-auto gap-4">
        <div className="flex flex-col items-center gap-2">
          <h3 className="text-2xl font-semibold">Reset your password</h3>
          <p className="text-base text-gray-500">
            Enter your new password below
          </p>
        </div>

        <ResetPasswordForm code={code} email={email} />

        {/* <AuthWrapper /> */}
      </div>
    </AuthLayout>
  )
}
