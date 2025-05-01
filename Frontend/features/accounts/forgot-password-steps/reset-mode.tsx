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
import { zodResolver } from "@hookform/resolvers/zod"
import { useContext, useEffect, useState } from "react"
import { useForm } from "react-hook-form"

export default function ResetMode() {
  const {
    email,
    isLoading,
    error,
    setError,
    resetPassword,
  } = useContext(ForgotPasswordContext)!

  // Password validation states - managed locally
  const [passwordLongEnough, setPasswordLongEnough] = useState(false)
  const [passwordCapitalLetter, setPasswordCapitalLetter] = useState(false)
  const [passwordSpecialCharacter, setPasswordSpecialCharacter] =
    useState(false)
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
    await resetPassword(data.password, data.confirmPassword)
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
          disabled={isLoading || !form.formState.isValid}
        >
          Reset Password
        </Button>
      </form>
    </Form>
  )
}
