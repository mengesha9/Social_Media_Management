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
const ERROR_MESSAGES: Record<string, { title: string; description: string }> = {
  user_already_exists: {
    title: "Email already in use",
    description: "There is already an account associated with this email.",
  },
  signup_disabled: {
    title: "Our current cohort is closed",
    description: "Please book a demo to get started.",
  },
  session_error: {
    title: "Session error",
    description: "There was a problem creating your session. Please try again.",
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
        <AlertDescription>{errorConfig.description}</AlertDescription>
      </Alert>
    )
  }

  // Fallback for unknown errors
  return (
    <Alert variant="destructive" className="mb-2">
      <TriangleAlertIcon className="size-4" />
      <AlertTitle>Unknown error code</AlertTitle>
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  )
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

        // Handle specific error types
        if (registrationError?.includes("signup_disabled")) {
          setError("signup_disabled")
        } else {
          setError(registrationError || "Unknown error")
        }
        return
      }

      // Successful registration - redirect to pending access page
      // The middleware will handle further redirects based on user status
      router.push("/accounts/pending-access")
    } catch (error) {
      setIsLoading(false)
      console.error("Error during sign up:", error)
      setError("Something went wrong")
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
