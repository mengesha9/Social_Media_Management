"use client"

import { useToast } from "@/hooks/use-toast"
import { createClient } from "@/lib/supabase/client"
import { sendPasswordResetEmail } from "@/mutations/user/sendPasswordResetEmail"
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
  requestPasswordReset: (email: string) => Promise<boolean>
  verifyPasswordResetCode: (token: string, email: string) => Promise<boolean | undefined>
  resetPassword: (password: string, confirmPassword: string) => Promise<boolean>
  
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

  const { toast } = useToast()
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

  // For direct form submission
  const requestPasswordReset = async (emailValue: string) => {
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
      
      toast({
        title: "Verification Code Sent",
        description:
          "If an account exists with that email, a verification code has been sent.",
        variant: "default",
      })
      return true
    } catch (err) {
      console.error("Failed to send verification code:", err)
      // For security, we still show success message
      setEmail(emailValue)
      setEmailSent(true)
      console.log("Email error case, updating state", { emailSent: true, isResetMode: false })
      
      toast({
        title: "Verification Code Sent",
        description:
          "If an account exists with that email, a verification code has been sent.",
        variant: "default",
      })
      return true
    } finally {
      setIsLoading(false)
    }
  }

  const verifyPasswordResetCode = useCallback(async (tokenValue: string, emailValue: string) => {
    console.log("Verifying code:", tokenValue, "for email:", emailValue)
    setError(null)

    if (!tokenValue || tokenValue.length < 6) {
      setError("Please enter a valid verification code")
      return false
    }

    if (!emailValue) {
      setError("Email is required")
      return false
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
        return false
      } else {
        // Token is valid, show the password reset form
        setIsResetMode(true)
        console.log("Code verified successfully, setting isResetMode to true")
        
        // Show a warning toast about refreshing
        toast({
          title: "Important: Don't Refresh",
          description: "If you refresh the page, you'll need to restart the password reset process.",
          variant: "destructive",
          duration: 10000, // Show for 10 seconds to make sure user sees it
        })
        
        return true
      }
    } catch (err) {
      console.error("Error verifying token:", err)
      setError("An error occurred while verifying your code.")
      return false
    } finally {
      setIsVerifying(false)
      setIsLoading(false)
    }
  }, [toast, setError, setIsLoading, setIsVerifying, setIsResetMode]);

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
        verifyPasswordResetCode(tokenParam, emailParam).then(success => {
          if (success) {
            console.log("Automatic verification successful")
          } else {
            console.log("Automatic verification failed")
          }
        })
      }
    }
    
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
          
          // The user has come from a password reset email
          // We should now show the password reset form
          setIsResetMode(true)
        }
      }
    )
    
    // Cleanup subscription on unmount
    return () => {
      subscription.unsubscribe()
    }
  }, [pathname]);

  const resetPassword = async (passwordValue: string, confirmPasswordValue: string) => {
    console.log("Reset password called, checking session")
    setError(null)

    if (passwordValue !== confirmPasswordValue) {
      setError("Passwords do not match")
      return false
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
        return false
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
      toast({
        title: "Password updated successfully",
        description: "You can now log in with your new password",
        variant: "default",
      })

      // NOW we can sign out and clean up after successful password change
      console.log("Signing out after successful password change")
      await supabase.auth.signOut()

      // Clear all saved state
      resetAllState()

      // Redirect to login page
      router.push("/accounts/sign-in")
      return true
    } catch (err) {
      console.error("Failed to reset password:", err)
      setError(
        err instanceof Error
          ? err.message
          : "Failed to reset password. Please try again."
      )
      return false
    } finally {
      setIsLoading(false)
    }
  }

  // Initialize the provider with a clean state - Always start fresh on mount
  useEffect(() => {
    console.log("Provider mounted, pathname:", pathname)
    
    // Always start with a clean state on initial load unless we're processing a URL
    // This ensures if the user refreshes during reset mode, they'll go back to the first step
    if (!processingUrl) {
      resetAllState()
    }
  }, [pathname, resetAllState, processingUrl])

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
