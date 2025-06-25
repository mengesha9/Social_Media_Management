"use client"

import { createClient } from "@/lib/supabase/client"
import { sendPasswordResetEmail } from "@/mutations/user/sendPasswordResetEmail"
import { signOutUser } from "@/mutations/user/signOutUser"
import { ReactNode, createContext, useCallback, useEffect, useState } from "react"
import { z } from "zod"

// Form schemas for validation
export const emailSchema = z.object({
  email: z.string().email("Invalid email address")
})

export const verificationSchema = z.object({
  email: z.string().email("Invalid email address"),
  token: z.string().min(6, "Verification code must be at least 6 characters")
})

export const passwordSchema = z.object({
  password: z.string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character"),
  confirmPassword: z.string()
})

export type EmailFormValues = z.infer<typeof emailSchema>
export type VerificationFormValues = z.infer<typeof verificationSchema>
export type PasswordFormValues = z.infer<typeof passwordSchema>

// Result types for provider functions
export type PasswordResetResult = {
  success: boolean
  message?: string
}

// Define the context type
type ForgotPasswordContextType = {
  // Critical application state
  email: string
  isLoading: boolean
  isVerifying: boolean
  emailSent: boolean
  setEmailSent: (emailSent: boolean) => void
  error: string | null
  setError: (error: string | null) => void
  isResetMode: boolean
  
  // Form action functions
  requestPasswordReset: (email: string) => Promise<PasswordResetResult>
  verifyPasswordResetCode: (token: string, email: string) => Promise<PasswordResetResult>
  resetPassword: (password: string, confirmPassword: string) => Promise<PasswordResetResult>
  
  // Helper functions
  handleSignOut: () => Promise<void>
  
  // Content
  headerContent: {
    title: string
    description: string
  }
  messageContent: {
    forgotPassword: {
      title: string
      description: string
    }
    resetPassword: {
      title: string
      description: string
    }
    verifyCode: {
      title: string
      description: string
    }
    verifyingCode: {
      title: string
      description: string
    }
  }
}

// Create the context
export const ForgotPasswordContext = createContext<ForgotPasswordContextType | null>(null)

// Provider component
export function ForgotPasswordProvider({ children }: { children: ReactNode }) {
  // Critical application state
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isResetMode, setIsResetMode] = useState(false)

  // Function to completely reset all state
  const resetAllState = useCallback(() => {
    console.log("Resetting all state")
    setEmail("")
    setEmailSent(false)
    setIsResetMode(false)
    setError(null)
  }, [])
  
  // Function to handle sign out and reset
  const handleSignOut = useCallback(async () => {
    console.log("Signing out user and resetting state")
    try {
      // First, try to sign out using the server action
      await signOutUser()
      
      // Also try to sign out on the client side
      try {
        const supabase = createClient()
        await supabase.auth.signOut()
      } catch (clientError) {
        console.error("Client-side sign out failed:", clientError)
        // Continue anyway as the server-side sign out should have worked
      }
      
      // Reset all state
      resetAllState()
    } catch (error) {
      console.error("Failed to sign out:", error)
    }
  }, [resetAllState])

  // For direct form submission
  const requestPasswordReset = async (emailValue: string): Promise<PasswordResetResult> => {
    console.log("Starting password reset for:", emailValue)
    setError(null)
    setIsLoading(true)

    try {
      // Clear any existing state to ensure we're starting fresh
      setIsResetMode(false)
      setEmailSent(false)
      
      const { error } = await sendPasswordResetEmail(emailValue)
      if (error) {
        throw new Error(error)
      }

      setEmail(emailValue)
      setEmailSent(true)
      console.log("Email sent, updating state", { emailSent: true, isResetMode: false })
      
      // Return success result
      return { 
        success: true, 
        message: "If an account exists with that email, a verification code has been sent." 
      }
    } catch (err) {
      console.error("Failed to send verification code:", err)
      // For security, we still show success message
      setEmail(emailValue)
      setEmailSent(true)
      console.log("Email error case, updating state", { emailSent: true, isResetMode: false })
      
      // Return success result even on error for security
      return { 
        success: true, 
        message: "If an account exists with that email, a verification code has been sent." 
      }
    } finally {
      setIsLoading(false)
    }
  }

  const verifyPasswordResetCode = useCallback(async (tokenValue: string, emailValue: string): Promise<PasswordResetResult> => {
    console.log("Verifying code:", tokenValue, "for email:", emailValue)
    setError(null)

    if (!tokenValue || tokenValue.length < 6) {
      setError("Please enter a valid verification code")
      return { success: false, message: "Please enter a valid verification code" }
    }

    if (!emailValue) {
      setError("Email is required")
      return { success: false, message: "Email is required" }
    }

    setIsLoading(true)

    try {
      setIsVerifying(true)
      const supabase = createClient()

      // Verify the token is valid for password recovery
      // This call will create an authenticated session if successful
      console.log("Verifying OTP token, which will create an auth session")
      const { error } = await supabase.auth.verifyOtp({
        token: tokenValue,
        type: "recovery",
        email: emailValue
      })

      if (error) {
        console.error("Token verification error:", error)
        setError(
          "Invalid or expired verification code. Please check the code and try again."
        )
        return { 
          success: false, 
          message: "Invalid or expired verification code. Please check the code and try again." 
        }
      } else {
        // Token is valid, show the password reset form
        setIsResetMode(true)
        console.log("Code verified successfully, setting isResetMode to true")
        
        return { 
          success: true, 
          message: "Code verified successfully. You can now reset your password." 
        }
      }
    } catch (err) {
      console.error("Error verifying token:", err)
      setError("An error occurred while verifying your code.")
      return { 
        success: false, 
        message: "An error occurred while verifying your code." 
      }
    } finally {
      setIsVerifying(false)
      setIsLoading(false)
    }
  }, [setError, setIsLoading, setIsVerifying, setIsResetMode]);

  // Initialize the provider with a clean state - Always start fresh on mount
  useEffect(() => {
    // Always start with a clean state on initial load
    resetAllState()
  }, [resetAllState])

  const resetPassword = async (passwordValue: string, confirmPasswordValue: string): Promise<PasswordResetResult> => {
    console.log("Reset password called, checking session")
    setError(null)

    if (passwordValue !== confirmPasswordValue) {
      setError("Passwords do not match")
      return { success: false, message: "Passwords do not match" }
    }

    setIsLoading(true)

    try {
      const supabase = createClient()
      
      // Check if we have a session before attempting to update the password
      const { data: sessionData } = await supabase.auth.getSession()
      console.log("Current session:", sessionData.session ? "Valid" : "None")
      
      if (!sessionData.session) {
        console.error("No valid session found")
        setError("Your session has expired. Please restart the password reset process.")
        return { 
          success: false, 
          message: "Your session has expired. Please restart the password reset process." 
        }
      }

      // Update the password using the authenticated session from OTP verification
      console.log("Updating password with authenticated session")
      const { error } = await supabase.auth.updateUser({
        password: passwordValue,
      })

      if (error) {
        console.error("Password update error:", error)
        throw error
      }

      // Password was updated successfully
      console.log("Password updated successfully")
      
      // NOW we can sign out and clean up after successful password change
      console.log("Signing out after successful password change")
      await supabase.auth.signOut()

      // Clear all saved state
      resetAllState()

      // Return success - let the component handle redirection after showing toast
      return { 
        success: true, 
        message: "Password updated successfully. You can now log in with your new password." 
      }
    } catch (err) {
      console.error("Failed to reset password:", err)
      const errorMessage = err instanceof Error ? err.message : "Failed to reset password. Please try again."
      setError(errorMessage)
      return { 
        success: false, 
        message: errorMessage 
      }
    } finally {
      setIsLoading(false)
    }
  }

  const messageContent = {
    forgotPassword: {
      title: "Reset your password",
      description:
        "Enter your email to receive a verification code",
    },
    resetPassword: {
      title: "Reset your password",
      description:
        "Enter your new password and confirm it to reset your password",
    },
    verifyCode: {
      title: "Enter Verification Code",
      description:
        "We've sent a verification code to your email. Please enter it below.",
    },
    verifyingCode: {
      title: "Verifying Code",
      description: "Please wait while we verify your code...",
    },
  }

  const headerContent = isVerifying
    ? messageContent.verifyingCode
    : isResetMode
      ? messageContent.resetPassword
      : emailSent
        ? messageContent.verifyCode
        : messageContent.forgotPassword

  const value = {
    // Critical application state
    email,
    isLoading,
    isVerifying,
    emailSent,
    setEmailSent,
    error,
    setError,
    isResetMode,
    
    // Form action functions
    requestPasswordReset,
    verifyPasswordResetCode,
    resetPassword,
    
    // Helper functions
    handleSignOut,
    
    // Content
    headerContent,
    messageContent
  }

  return (
    <ForgotPasswordContext.Provider value={value}>
      {children}
    </ForgotPasswordContext.Provider>
  )
}
