"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"
import { sendPasswordResetEmail } from "@/mutations/user/sendPasswordResetEmail"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { z } from "zod"

interface ForgotPasswordPageProps {
  token?: string
}

const emailSchema = z.string().email("Invalid email address")

export default function ForgotPasswordPage({
  token: propToken,
}: ForgotPasswordPageProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [token, setToken] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isResetMode, setIsResetMode] = useState(false)
  const [isLinkVerified, setIsLinkVerified] = useState(false)
  const { toast } = useToast()
  const router = useRouter()
  const searchParams = useSearchParams()

  // Verify the token is valid
  const verifyToken = useCallback(
    async (tokenValue: string) => {
      try {
        const supabase = createClient()

        // Verify the token is valid for password recovery
        const { error } = await supabase.auth.verifyOtp({
          token: tokenValue,
          type: "recovery",
          email: email,
        })

        if (error) {
          console.error("Token verification error:", error)
          setError(
            "Invalid or expired reset link. Please request a new password reset link."
          )
        } else {
          // Token is valid, show the password reset form
          setIsResetMode(true)
          setIsLinkVerified(true)
        }
      } catch (err) {
        console.error("Error verifying token:", err)
        setError("An error occurred while verifying your reset link.")
      } finally {
        setIsVerifying(false)
      }
    },
    [email]
  )

  // Check for active session, URL token, or email in params
  useEffect(() => {
    const checkAuthSession = async () => {
      const supabase = createClient()
      const {
        data: { session },
      } = await supabase.auth.getSession()

      // If there's an active session after password reset flow
      if (session?.user) {
        setIsResetMode(true)
        setIsLinkVerified(true)
        setEmail(session.user.email || "")
        return
      }

      // Otherwise check URL parameters
      const urlToken = searchParams?.get("token") || propToken
      const urlEmail = searchParams?.get("email")

      if (urlToken) {
        // We have a token directly in the URL (from the email)
        setIsVerifying(true)
        if (urlEmail) {
          setEmail(urlEmail)
        }
        setToken(urlToken)
        verifyToken(urlToken)
      }
    }

    checkAuthSession()
  }, [searchParams, propToken, verifyToken])

  const validateEmail = () => {
    try {
      emailSchema.parse(email)
      return true
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.errors[0].message)
      }
      return false
    }
  }

  const validatePassword = () => {
    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      return false
    }

    if (!/[A-Z]/.test(password)) {
      setError("Password must contain at least one uppercase letter")
      return false
    }

    if (!/[a-z]/.test(password)) {
      setError("Password must contain at least one lowercase letter")
      return false
    }

    if (!/[0-9]/.test(password)) {
      setError("Password must contain at least one number")
      return false
    }

    return true
  }

  const handleSubmitRequestReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!validateEmail()) {
      return
    }

    setIsLoading(true)

    try {
      const { error } = await sendPasswordResetEmail(email)
      if (error) {
        throw new Error(error)
      }

      setEmailSent(true)
      toast({
        title: "Reset Link Sent",
        description:
          "If an account exists with that email, a password reset link has been sent.",
        variant: "default",
      })
    } catch (err) {
      console.error("Failed to send reset email:", err)
      // For security, we still show success message
      setEmailSent(true)
      toast({
        title: "Reset Link Sent",
        description:
          "If an account exists with that email, a password reset link has been sent.",
        variant: "default",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleManualVerifyToken = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!token || token.length < 6) {
      setError("Please enter a valid verification code")
      return
    }

    setIsLoading(true)

    try {
      await verifyToken(token)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmitResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!validatePassword()) {
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    setIsLoading(true)

    try {
      const supabase = createClient()

      // Since we already verified the OTP token, we can now update the password
      const { error } = await supabase.auth.updateUser({
        password,
      })

      if (error) {
        throw error
      }

      toast({
        title: "Password updated successfully",
        description: "You can now log in with your new password",
        variant: "default",
      })

      // Sign out the user after password change for security
      await supabase.auth.signOut()

      // Redirect to login page
      router.push("/accounts/sign-in")
    } catch (err) {
      console.error("Failed to reset password:", err)
      setError(
        err instanceof Error
          ? err.message
          : "Failed to reset password. Please try again."
      )
    } finally {
      setIsLoading(false)
    }
  }

  // Show loading state when verifying token
  if (isVerifying) {
    return (
      <div className="space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Verifying Reset Link
          </h1>
          <p className="text-muted-foreground text-sm">
            Please wait while we verify your reset link...
          </p>
        </div>
      </div>
    )
  }

  // Show password reset form if the token is valid
  if (isResetMode) {
    return (
      <div className="space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Reset Your Password
          </h1>
          <p className="text-muted-foreground text-sm">
            Enter your new password below
          </p>
        </div>

        {!isLinkVerified && (
          <form onSubmit={handleManualVerifyToken} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="token"
                className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Verification Code
              </label>
              <Input
                id="token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter the code from your email"
                required
              />
            </div>
            {error && (
              <div className="text-destructive text-sm font-medium">
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              variant="primary"
              loading={isLoading}
            >
              Verify Code
            </Button>
          </form>
        )}

        {isLinkVerified && (
          <form onSubmit={handleSubmitResetPassword} className="space-y-4">
            {email && (
              <div className="space-y-2">
                <label className="text-muted-foreground text-sm leading-none font-medium">
                  Email
                </label>
                <div className="bg-muted rounded p-2 text-sm">{email}</div>
              </div>
            )}
            <div className="space-y-2">
              <label
                htmlFor="password"
                className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                New Password
              </label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            <div className="space-y-2">
              <label
                htmlFor="confirmPassword"
                className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
              >
                Confirm Password
              </label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>
            {error && (
              <div className="text-destructive text-sm font-medium">
                {error}
              </div>
            )}
            <Button
              type="submit"
              className="w-full"
              variant="primary"
              loading={isLoading}
            >
              Reset Password
            </Button>
          </form>
        )}
      </div>
    )
  }

  // Show email request form (default view)
  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Reset Your Password
        </h1>
        <p className="text-muted-foreground text-sm">
          Enter your email and we&apos;ll send you a reset link
        </p>
      </div>
      {error && (
        <div className="text-destructive text-sm font-medium">{error}</div>
      )}
      {!emailSent ? (
        <form onSubmit={handleSubmitRequestReset} className="space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="email"
              className="text-sm leading-none font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Email
            </label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            variant="primary"
            loading={isLoading}
          >
            Send Reset Link
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-center">
            Check your email for a link to reset your password. If it
            doesn&apos;t appear within a few minutes, check your spam folder.
          </p>
          <div className="space-y-2">
            <p className="text-muted-foreground text-center text-sm">
              You can also enter the verification code from the email below:
            </p>
            <form onSubmit={handleManualVerifyToken} className="space-y-4">
              <div className="space-y-2">
                <Input
                  id="token"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Enter verification code"
                  required
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                variant="outline"
                loading={isLoading}
              >
                Verify Code
              </Button>
            </form>
          </div>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setEmailSent(false)}
          >
            Try Again
          </Button>
        </div>
      )}
    </div>
  )
}
