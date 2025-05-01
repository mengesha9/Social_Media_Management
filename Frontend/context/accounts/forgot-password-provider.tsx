"use client"

import { createClient } from "@/lib/supabase/client"
import { sendPasswordResetEmail } from "@/mutations/user/sendPasswordResetEmail"
import { signOutUser } from "@/mutations/user/signOutUser"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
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
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"]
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

// Helper function to get hash parameters from a URL
const getHashParams = (hash: string) => {
  if (!hash || hash.length <= 1) return {}
  
  // Remove the leading # if it exists
  const hashString = hash.startsWith('#') ? hash.substring(1) : hash
  
  return hashString.split('&').reduce((result: Record<string, string>, item: string) => {
    const parts = item.split('=')
    if (parts.length === 2) {
      result[parts[0]] = decodeURIComponent(parts[1])
    }
    return result
  }, {})
}

// Provider component
export function ForgotPasswordProvider({ children }: { children: ReactNode }) {
  // Critical application state
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isResetMode, setIsResetMode] = useState(false)
  const [processingUrl, setProcessingUrl] = useState(false)

  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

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

  // Check for URL parameters that indicate we're coming from a password reset email
  useEffect(() => {
    // Only run if we're on the forgot-password page
    if (!pathname?.includes('forgot-password') || processingUrl) {
      return
    }

    setProcessingUrl(true)
    
    // Get parameters from the URL search params
    const emailParam = searchParams?.get('email')
    const verificationParam = searchParams?.get('verification')
    
    // Check for hash params in case Supabase appends auth data there
    const hashParams = getHashParams(window.location.hash)
    const typeParam = hashParams?.type
    const tokenParam = hashParams?.token
    const accessTokenParam = hashParams?.access_token
    
    console.log("URL parameters:", { 
      emailParam, 
      verificationParam, 
      typeParam, 
      tokenPresent: !!tokenParam,
      accessTokenPresent: !!accessTokenParam
    })
    
    // This is a user coming from the reset email
    if ((verificationParam === 'true' || typeParam === 'recovery') && emailParam) {
      console.log("User coming from reset email, setting emailSent to true")
      setEmail(emailParam)
      setEmailSent(true)
      
      // Automatically try to verify if we have a token
      if (tokenParam) {
        console.log("Found token in URL, attempting automatic verification")
        verifyPasswordResetCode(tokenParam, emailParam).then(result => {
          if (result.success) {
            console.log("Automatic verification successful")
          } else {
            console.log("Automatic verification failed")
          }
        })
      }
    }
    
    // Check if user already has a session and is in reset flow
    const checkForExistingSession = async () => {
      try {
        const supabase = createClient()
        const { data: sessionData } = await supabase.auth.getSession()
        
        if (sessionData.session && (verificationParam === 'true' || typeParam === 'recovery') && emailParam) {
          console.log("User has active session and is in reset flow, enabling reset mode")
          setEmail(emailParam)
          setEmailSent(true)
          setIsResetMode(true)
        }
      } catch (error) {
        console.error("Error checking session:", error)
      }
    }

    checkForExistingSession()
    
    setProcessingUrl(false)
  }, [pathname, searchParams, processingUrl, verifyPasswordResetCode]);
  
  // Listen for auth state changes - useful for handling the redirect from Supabase
  useEffect(() => {
    if (!pathname?.includes('forgot-password')) {
      return
    }
    
    const supabase = createClient()
    
    // Listen for auth state changes, particularly PASSWORD_RECOVERY events
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event) => {
        console.log("Auth state change:", event)
        
        if (event === "PASSWORD_RECOVERY") {
          console.log("PASSWORD_RECOVERY event detected")
          
          // Get the email from URL parameters if available
          const emailParam = searchParams?.get('email')
          
          if (emailParam) {
            setEmail(emailParam)
          }
          
          // The user has come from a password reset email
          // We should now show the password reset form
          setEmailSent(true)
          setIsResetMode(true)
        }
      }
    )
    
    // Cleanup subscription on unmount
    return () => {
      subscription.unsubscribe()
    }
  }, [pathname, searchParams]);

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

      // Redirect to login page
      router.push("/accounts/sign-in")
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

  // Initialize the provider with a clean state - Always start fresh on mount
  useEffect(() => {
    console.log("Provider mounted, pathname:", pathname)
    
    const initializeState = async () => {
      // Check if we already have an authenticated session
      const supabase = createClient()
      const { data } = await supabase.auth.getSession()
      
      // If we have a session and are on forgot-password page with parameters, we might be in reset mode
      if (data.session && pathname?.includes('forgot-password')) {
        const emailParam = searchParams?.get('email')
        const verificationParam = searchParams?.get('verification')
        
        if (emailParam && verificationParam === 'true') {
          console.log("Found active session and verification params, setting reset mode")
          setEmail(emailParam)
          setEmailSent(true)
          setIsResetMode(true)
          return // Don't reset state if we've determined we're in reset mode
        }
        
        // Check if we have stored email from a refresh
        const storedEmail = localStorage.getItem('password_reset_email')
        if (storedEmail) {
          console.log("Found stored email from refresh, restoring state")
          setEmail(storedEmail)
          setEmailSent(true)
          setIsResetMode(true)
          return // Don't reset state if we're restoring from stored data
        }
      }
      
      // Always start with a clean state on initial load unless we're processing a URL
      // This ensures if the user refreshes during reset mode, they'll go back to the first step
      if (!processingUrl) {
        resetAllState()
      }
    }
    
    initializeState()
  }, [pathname, resetAllState, processingUrl, searchParams])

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
