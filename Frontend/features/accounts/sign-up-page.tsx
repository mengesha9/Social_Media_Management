/**
 * Sign Up Page Component
 *
 * This file provides the user registration form interface for creating new accounts.
 * It handles form validation, password strength checking, error handling, and
 * user registration flow with proper feedback and navigation.
 *
 * Features:
 * - Real-time form validation using Zod schema
 * - Password strength indicators with visual feedback
 * - Comprehensive error handling with user-friendly messages
 * - Loading states and form submission handling
 * - Automatic navigation after successful registration
 *
 * @author Squib Labs
 * @since 1.0.0
 */

"use client"
import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import register from "@/mutations/user/register"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { signUpSchema } from "../../schemas/accounts/sign-up-schema"

/**
 * Type definition for sign-up form data
 */
type SignUpFormData = z.infer<typeof signUpSchema>

/**
 * Known error types that can occur during registration
 */
type RegistrationError =
  | "user_already_exists"
  | "signup_disabled"
  | "session_error"
  | "weak_password"
  | "invalid_email"
  | "email_rate_limit_exceeded"
  | "password_too_short"
  | "network_error"
  | "server_error"
  | "stripe_error"
  | "database_error"
  | "validation_error"
  | string

/**
 * Password validation requirements configuration
 */
const PASSWORD_REQUIREMENTS = {
  minLength: 8,
  requireCapital: /[A-Z]/,
  requireSpecial: /[^A-Za-z0-9]/,
  requireNumber: /[0-9]/,
} as const

/**
 * Default form values for the registration form
 */
const DEFAULT_FORM_VALUES: SignUpFormData = {
  fullName: "",
  email: "",
  password: "",
}

/**
 * Error message configurations for different registration error types
 */
const ERROR_MESSAGES: Record<
  string,
  { title: string; description: string; action?: string }
> = {
  user_already_exists: {
    title: "Email already in use",
    description: "An account with this email address already exists.",
    action: "Try signing in instead, or use a different email address.",
  },
  signup_disabled: {
    title: "Our current cohort is closed",
    description: "New account registration is temporarily disabled.",
    action:
      "Please book a demo to get started or contact support for assistance.",
  },
  session_error: {
    title: "Session error",
    description: "There was a problem creating your account session.",
    action:
      "Please try registering again. If the problem persists, clear your browser cache.",
  },
  weak_password: {
    title: "Password too weak",
    description: "Your password doesn't meet our security requirements.",
    action:
      "Use a stronger password with at least 8 characters, including uppercase, lowercase, numbers, and special characters.",
  },
  invalid_email: {
    title: "Invalid email address",
    description: "The email address format is not valid.",
    action: "Please enter a valid email address (e.g., user@example.com).",
  },
  email_rate_limit_exceeded: {
    title: "Too many attempts",
    description: "You've made too many registration attempts with this email.",
    action: "Please wait 10-15 minutes before trying again.",
  },
  password_too_short: {
    title: "Password too short",
    description: "Your password must be at least 8 characters long.",
    action:
      "Please choose a longer password that meets all requirements below.",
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
  stripe_error: {
    title: "Payment setup error",
    description: "There was an issue setting up your billing account.",
    action: "Please try again or contact support if the problem persists.",
  },
  database_error: {
    title: "Database error",
    description: "There was an issue saving your account information.",
    action: "Please try again. If the problem persists, contact support.",
  },
  validation_error: {
    title: "Invalid information",
    description: "Some of the information you provided is not valid.",
    action: "Please check all fields and ensure they meet the requirements.",
  },
}

/**
 * Password strength check configuration
 */
const PASSWORD_CHECKS = [
  {
    label: "Must be at least 8 characters",
    validator: (password: string) =>
      password.length >= PASSWORD_REQUIREMENTS.minLength,
  },
  {
    label: "Must contain at least one capital letter",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireCapital.test(password),
  },
  {
    label: "Must contain at least one special character",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireSpecial.test(password),
  },
  {
    label: "Must contain at least one number",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireNumber.test(password),
  },
] as const

/**
 * Renders an error alert component based on the error type
 */
const renderErrorAlert = (error: RegistrationError) => {
  const errorConfig = ERROR_MESSAGES[error]

  if (errorConfig) {
    return (
      <Alert variant="destructive" className="mb-2">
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
    <Alert variant="destructive" className="mb-2">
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
 * Maps registration errors to our custom error types
 */
const mapRegistrationError = (error: string): RegistrationError => {
  if (!error) return "server_error"

  const errorLower = error.toLowerCase()

  // Map specific error patterns
  if (
    errorLower.includes("user_already_exists") ||
    errorLower.includes("email already")
  ) {
    return "user_already_exists"
  }
  if (
    errorLower.includes("signup_disabled") ||
    errorLower.includes("registration disabled")
  ) {
    return "signup_disabled"
  }
  if (
    errorLower.includes("weak_password") ||
    errorLower.includes("password too weak")
  ) {
    return "weak_password"
  }
  if (
    errorLower.includes("invalid_email") ||
    errorLower.includes("invalid email")
  ) {
    return "invalid_email"
  }
  if (errorLower.includes("rate_limit") || errorLower.includes("too many")) {
    return "email_rate_limit_exceeded"
  }
  if (errorLower.includes("password") && errorLower.includes("short")) {
    return "password_too_short"
  }
  if (
    errorLower.includes("stripe") ||
    errorLower.includes("payment") ||
    errorLower.includes("billing")
  ) {
    return "stripe_error"
  }
  if (errorLower.includes("database") || errorLower.includes("db")) {
    return "database_error"
  }
  if (
    errorLower.includes("validation") ||
    errorLower.includes("invalid input")
  ) {
    return "validation_error"
  }
  if (errorLower.includes("network") || errorLower.includes("connection")) {
    return "network_error"
  }
  if (errorLower.includes("session")) {
    return "session_error"
  }

  // Default fallback
  return error
}

/**
 * Sign Up Page Component
 *
 * Renders a comprehensive user registration form with real-time validation,
 * password strength checking, and error handling. Manages the complete
 * sign-up flow from form submission to navigation after successful registration.
 */
export default function SignUpPage() {
  // Form setup with validation
  const form = useForm<SignUpFormData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  })

  // Component state
  const [error, setError] = useState<RegistrationError | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  // Navigation
  const router = useRouter()

  // Watch password for real-time validation
  const password = form.watch("password")

  /**
   * Handles form submission and user registration
   */
  const handleSubmit = async (values: SignUpFormData) => {
    try {
      setIsLoading(true)
      setError(null)

      const { data, error: registrationError } = await register(values)

      if (!data || registrationError) {
        setIsLoading(false)

        // Map the error to our custom error types
        const mappedError = mapRegistrationError(
          registrationError || "Unknown error"
        )
        setError(mappedError)
        return
      }

      // Successful registration - redirect to pending access page
      // The middleware will handle further redirects based on user status
      router.push("/accounts/pending-access")
    } catch (error) {
      setIsLoading(false)
      console.error("Error during sign up:", error)

      // Handle network and other errors
      if (error instanceof TypeError && error.message.includes("fetch")) {
        setError("network_error")
      } else {
        setError("server_error")
      }
    }
  }

  /**
   * Renders the password strength indicators
   */
  const renderPasswordChecks = () => (
    <div className="mt-4 flex flex-col gap-2">
      {PASSWORD_CHECKS.map((check, index) => (
        <PasswordCheckItem
          key={index}
          label={check.label}
          condition={check.validator(password)}
        />
      ))}
    </div>
  )

  /**
   * Renders the full name form field
   */
  const renderNameField = () => (
    <FormField
      control={form.control}
      name="fullName"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input withBackground placeholder="Enter your name..." {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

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
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  )

  /**
   * Renders the password form field with strength indicators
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
              placeholder="Enter a password..."
              {...field}
            />
          </FormControl>
          <FormMessage />
          {renderPasswordChecks()}
        </FormItem>
      )}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {/* Error Display */}
      {error && renderErrorAlert(error)}

      {/* Registration Form */}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="flex flex-col gap-4"
        >
          {/* Form Fields */}
          {renderNameField()}
          {renderEmailField()}
          {renderPasswordField()}

          {/* Submit Button */}
          <div className="mt-4 flex flex-col gap-4">
            <Button loading={isLoading} type="submit" className="w-full">
              Get started
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
