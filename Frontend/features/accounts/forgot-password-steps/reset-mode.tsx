import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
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
import {
  ForgotPasswordContext,
  PasswordFormValues,
  passwordSchema,
} from "@/context/accounts/forgot-password-provider"
import { useToast } from "@/hooks/use-toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useContext, useEffect, useState } from "react"
import { useForm } from "react-hook-form"

export default function ResetMode() {
  const { email, isLoading, error, setError, resetPassword, handleSignOut } =
    useContext(ForgotPasswordContext)!

  const { toast } = useToast()
  const router = useRouter()

  // Add refresh confirmation when in reset mode and sign out on refresh
  useEffect(() => {
    // First check if we need to sign out from a previous refresh
    const checkForPreviousRefresh = async () => {
      if (localStorage.getItem("password_reset_refreshed") === "true") {
        console.log("Detected refresh during password reset, signing out")
        localStorage.removeItem("password_reset_refreshed")
        await handleSignOut()
      }
    }

    checkForPreviousRefresh()

    // Store the current state in localStorage to help with refresh handling
    if (email) {
      localStorage.setItem("password_reset_email", email)
    }

    // Add beforeunload listener to confirm refresh
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      const message =
        "You are in the middle of resetting your password. If you refresh, you'll need to start over. Are you sure you want to leave?"
      e.preventDefault()

      // Set flag to indicate this page is being refreshed
      localStorage.setItem("password_reset_refreshed", "true")

      // This is needed for older browsers
      e.returnValue = message

      // For modern browsers
      return message
    }

    // Add event listener
    window.addEventListener("beforeunload", handleBeforeUnload)

    // Cleanup listener when component unmounts
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload)
    }
  }, [handleSignOut, email])

  // Password validation states - managed locally
  const [passwordLongEnough, setPasswordLongEnough] = useState(false)
  const [passwordCapitalLetter, setPasswordCapitalLetter] = useState(false)
  const [passwordSpecialCharacter, setPasswordSpecialCharacter] = useState(false)
  const [passwordNumber, setPasswordNumber] = useState(false)

  // Form state managed by React Hook Form
  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const watchPassword = form.watch("password")

  // Update password validation states when password changes
  useEffect(() => {
    if (watchPassword) {
      setPasswordLongEnough(watchPassword.length >= 8)
      setPasswordCapitalLetter(/[A-Z]/.test(watchPassword))
      setPasswordSpecialCharacter(/[^A-Za-z0-9]/.test(watchPassword))
      setPasswordNumber(/[0-9]/.test(watchPassword))
    } else {
      setPasswordLongEnough(false)
      setPasswordCapitalLetter(false)
      setPasswordSpecialCharacter(false)
      setPasswordNumber(false)
    }
  }, [watchPassword])

  // Form submission - only pass values to provider when form is submitted
  const onSubmit = async (data: PasswordFormValues) => {
    if (setError) setError(null)
    
    // Manually check if passwords match
    if (data.password !== data.confirmPassword) {
      // Set form error for confirmPassword field instead of using toast
      form.setError("confirmPassword", { 
        type: "manual", 
        message: "Passwords do not match. Please make sure both passwords are identical." 
      });
      return
    }
    
    const result = await resetPassword(data.password, data.confirmPassword)
    
    if (result.success) {
      toast({
        title: "Password Successfully Updated",
        description:
          "Your password has been reset. Please log in with your new password.",
        variant: "default",
      })
      
      // Short delay before redirect to ensure toast is visible
      setTimeout(() => {
        // Redirect to sign-in page after toast is shown
        router.push("/accounts/sign-in")
      }, 2000)
    } else {
      toast({
        title: "Error",
        description:
          result.message || "An error occurred while updating your password",
        variant: "destructive",
      })
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {email && (
          <div className="space-y-2">
            <FormLabel htmlFor="email" className="text-muted-foreground">
              Email
            </FormLabel>
            <Input
              id="email"
              type="email"
              value={email}
              disabled
              className="bg-muted cursor-not-allowed opacity-70"
              readOnly
            />
          </div>
        )}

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
              <div className="mt-4 flex flex-col gap-2">
                <PasswordCheckItem
                  label="Must be at least 8 characters"
                  condition={passwordLongEnough}
                />
                <PasswordCheckItem
                  label="Must contain at least one capital letter"
                  condition={passwordCapitalLetter}
                />
                <PasswordCheckItem
                  label="Must contain at least one special character"
                  condition={passwordSpecialCharacter}
                />
                <PasswordCheckItem
                  label="Must contain at least one number"
                  condition={passwordNumber}
                />
              </div>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem className="space-y-2">
              <FormLabel>Confirm Password</FormLabel>
              <FormControl>
                <PasswordInput
                  withBackground
                  placeholder="Enter a password..."
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {error && (
          <div className="text-destructive text-sm font-medium">{error}</div>
        )}

        <Button
          type="submit"
          className="mt-4 w-full"
          variant="primary"
          loading={isLoading}
          disabled={isLoading || !watchPassword || !form.watch("confirmPassword")}
        >
          Reset Password
        </Button>
      </form>
    </Form>
  )
}
