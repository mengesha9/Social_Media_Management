/**
 * Sign In Page Component
 *
 * This file provides the user authentication form interface for existing users to log in.
 * It handles form validation, error handling, authentication flow, and proper navigation
 * based on user onboarding status.
 *
 * Features:
 * - Real-time form validation using Zod schema
 * - Comprehensive error handling with user-friendly messages
 * - Loading states and form submission handling
 * - Automatic navigation based on onboarding status
 * - Forgot password link integration
 *
 * @author Squib Labs
 * @since 1.0.0
 */

"use client"

import { PasswordInput } from "@/components/custom/password-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"
import { signInSchema } from "@/schemas/accounts/sign-in-schema"
import { zodResolver } from "@hookform/resolvers/zod"
import { AuthError } from "@supabase/supabase-js"
import { TriangleAlertIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

/**
 * Type definition for sign-in form data
 */
type SignInFormData = z.infer<typeof signInSchema>

/**
 * Known error types that can occur during authentication
 */
type AuthenticationError =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "too_many_requests"
  | "weak_password"
  | "signup_disabled"
  | "user_not_found"
  | "session_error"
  | "network_error"
  | "server_error"
  | "invalid_email"
  | "account_locked"
  | string

/**
 * User metadata structure from Supabase
 */
interface UserMetadata {
  onboard_complete?: boolean
  pending_access?: number
  isRegistered?: boolean
}

/**
 * Default form values for the sign-in form
 */
const DEFAULT_FORM_VALUES: SignInFormData = {
  email: "",
  password: "",
}

/**
 * Error message configurations for different authentication error types
 */
const ERROR_MESSAGES: Record<
  string,
  { title: string; description: string; action?: string }
> = {
  invalid_credentials: {
    title: "Invalid email or password",
    description:
      "The email or password you entered is incorrect. Please check your credentials and try again.",
    action:
      "Double-check your email and password, or use the 'Forgot password?' link below.",
  },
  email_not_confirmed: {
    title: "Email not verified",
    description:
      "Please check your email and click the verification link before signing in.",
    action:
      "Check your email inbox (including spam folder) for a verification email from us.",
  },
  too_many_requests: {
    title: "Too many attempts",
    description:
      "You've made too many sign-in attempts. Please wait a few minutes before trying again.",
    action: "Wait 5-10 minutes before attempting to sign in again.",
  },
  weak_password: {
    title: "Password too weak",
    description: "Your password doesn't meet our security requirements.",
    action:
      "Please use a stronger password with at least 8 characters, including uppercase, lowercase, numbers, and special characters.",
  },
  signup_disabled: {
    title: "Sign-ups currently disabled",
    description: "New account creation is temporarily disabled.",
    action: "Please contact support or try again later.",
  },
  user_not_found: {
    title: "Account not found",
    description: "No account exists with this email address.",
    action: "Please check your email address or create a new account.",
  },
  session_error: {
    title: "Session error",
    description:
      "There was a problem creating your session. This might be a temporary issue.",
    action:
      "Please try signing in again. If the problem persists, clear your browser cache and cookies.",
  },
  network_error: {
    title: "Connection problem",
    description:
      "Unable to connect to our servers. Please check your internet connection.",
    action: "Check your internet connection and try again.",
  },
  server_error: {
    title: "Server error",
    description:
      "Our servers are experiencing issues. This is temporary and we're working to fix it.",
    action:
      "Please try again in a few minutes. If the problem persists, contact support.",
  },
  invalid_email: {
    title: "Invalid email format",
    description: "The email address format is not valid.",
    action: "Please enter a valid email address (e.g., user@example.com).",
  },
  account_locked: {
    title: "Account temporarily locked",
    description:
      "Your account has been temporarily locked due to multiple failed sign-in attempts.",
    action:
      "Please wait 30 minutes before trying again, or contact support for assistance.",
  },
}

/**
 * Navigation routes based on user status
 */
const NAVIGATION_ROUTES = {
  onboarding: "/accounts/onboarding",
  curation: "/onboarding",
  dashboard: "/dashboard/agents",
  updatePassword: "/accounts/update-password",
  pendingAccess: "/accounts/pending-access",
} as const

/**
 * Renders an error alert component based on the error type
 */
const renderErrorAlert = (error: AuthenticationError) => {
  const errorConfig = ERROR_MESSAGES[error]

  if (errorConfig) {
    return (
      <Alert variant="destructive">
        <TriangleAlertIcon className="size-4" />
        <AlertTitle>{errorConfig.title}</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>{errorConfig.description}</p>
          {errorConfig.action && (
            <p className="text-destructive-foreground/80 text-sm font-medium">
              💡 {errorConfig.action}
            </p>
          )}
        </AlertDescription>
      </Alert>
    )
  }

  // Fallback for unknown errors
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon className="size-4" />
      <AlertTitle>Unexpected error</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>An unexpected error occurred: {error}</p>
        <p className="text-destructive-foreground/80 text-sm font-medium">
          💡 Please try again or contact support if the problem persists.
        </p>
      </AlertDescription>
    </Alert>
  )
}

/**
 * Maps Supabase auth errors to our custom error types
 */
const mapAuthError = (error: AuthError): AuthenticationError => {
  if (!error) return "session_error"

  const errorCode = error.code?.toLowerCase() || ""
  const errorMessage = error.message?.toLowerCase() || ""

  // Map specific Supabase error codes
  switch (errorCode) {
    case "invalid_credentials":
    case "invalid_grant":
      return "invalid_credentials"
    case "email_not_confirmed":
      return "email_not_confirmed"
    case "too_many_requests":
      return "too_many_requests"
    case "weak_password":
      return "weak_password"
    case "signup_disabled":
      return "signup_disabled"
    case "user_not_found":
      return "user_not_found"
    case "invalid_email":
      return "invalid_email"
    default:
      break
  }

  // Map based on error message content
  if (errorMessage.includes("invalid login credentials")) {
    return "invalid_credentials"
  }
  if (errorMessage.includes("email not confirmed")) {
    return "email_not_confirmed"
  }
  if (errorMessage.includes("too many requests")) {
    return "too_many_requests"
  }
  if (errorMessage.includes("user not found")) {
    return "user_not_found"
  }
  if (errorMessage.includes("invalid email")) {
    return "invalid_email"
  }
  if (
    errorMessage.includes("account locked") ||
    errorMessage.includes("temporarily locked")
  ) {
    return "account_locked"
  }
  if (errorMessage.includes("network") || errorMessage.includes("connection")) {
    return "network_error"
  }
  if (errorMessage.includes("server") || errorMessage.includes("internal")) {
    return "server_error"
  }

  // Default fallback
  return error.message || "session_error"
}

/**
 * Sign In Page Component
 *
 * Renders a user authentication form with validation, error handling, and
 * smart navigation. Manages the complete sign-in flow from form submission
 * to appropriate redirection based on user onboarding status.
 */
const SignInPage = () => {
  // Form setup with validation
  const form = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  })

  // Component state
  const [error, setError] = useState<AuthenticationError | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Navigation
  const router = useRouter()

  /**
   * Determines the appropriate navigation route based on user metadata
   */
  const getNavigationRoute = (
    userMetadata: UserMetadata | undefined
  ): string => {
    const onboarding = userMetadata?.onboard_complete === false
    const curation = userMetadata?.pending_access === 5
    const updatePassword = userMetadata?.isRegistered === false
    const pendingAccess =
      userMetadata?.pending_access !== undefined &&
      userMetadata.pending_access < 5 &&
      userMetadata.pending_access >= 0

    switch (true) {
      case onboarding:
        return NAVIGATION_ROUTES.onboarding
      case curation:
        return NAVIGATION_ROUTES.curation
      case updatePassword:
        return NAVIGATION_ROUTES.updatePassword
      case pendingAccess:
        return NAVIGATION_ROUTES.pendingAccess
      default:
        return NAVIGATION_ROUTES.dashboard
    }
  }

  /**
   * Handles form submission and user authentication
   */
  const handleSubmit = async (values: SignInFormData) => {
    try {
      setError(null)
      setIsLoading(true)

      const supabase = createClient()

      // Attempt sign in with password
      const { data, error: authError } = await supabase.auth.signInWithPassword(
        {
          email: values.email,
          password: values.password,
        }
      )

      if (authError) {
        setIsLoading(false)
        const mappedError = mapAuthError(authError)
        setError(mappedError)
        console.error("Error during sign in:", authError)
        return
      }

      if (!data?.user) {
        setIsLoading(false)
        setError("session_error")
        console.error("No user data received during sign in")
        return
      }

      // Navigate based on onboarding status
      const navigationRoute = getNavigationRoute(data.user.user_metadata)
      router.push(navigationRoute)
    } catch (error) {
      setIsLoading(false)
      console.error("Error during sign in:", error)

      // Handle network and other errors
      if (error instanceof TypeError && error.message.includes("fetch")) {
        setError("network_error")
      } else {
        setError("server_error")
      }
    }
  }

  /**
   * Renders the email form field
   */
  const renderEmailField = () => (
    <FormField
      control={form.control}
      name="email"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Email</FormLabel>
          <FormControl>
            <Input
              withBackground
              placeholder="Enter your email..."
              type="email"
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  /**
   * Renders the password form field
   */
  const renderPasswordField = () => (
    <FormField
      control={form.control}
      name="password"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Password</FormLabel>
          <FormControl>
            <PasswordInput
              withBackground
              placeholder="Enter your password..."
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  /**
   * Renders the forgot password link
   */
  const renderForgotPasswordLink = () => (
    <Link
      href="/accounts/forgot-password"
      className={buttonVariants({ variant: "link" })}
    >
      Forgot password?
    </Link>
  )

  return (
    <div className="flex flex-col gap-4">
      {/* Error Display */}
      {error && renderErrorAlert(error)}

      {/* Sign In Form */}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-col gap-4"
        >
          {/* Form Fields */}
          {renderEmailField()}
          {renderPasswordField()}

          {/* Submit Button */}
          <Button loading={isLoading} type="submit" className="mt-4 w-full">
            Log in
          </Button>
        </form>
      </Form>

      {/* Forgot Password Link */}
      {renderForgotPasswordLink()}
    </div>
  )
}

export default SignInPage
