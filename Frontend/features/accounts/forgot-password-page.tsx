"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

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
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/schemas/accounts/forgot-password-schema"
import { TriangleAlertIcon } from "lucide-react"
import { useEffect, useState } from "react"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "email_not_found":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Email not found</AlertTitle>
          <AlertDescription>
            We couldn&apos;t find an account with that email address.
          </AlertDescription>
        </Alert>
      )
    case "reset_request_failed":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Password reset failed</AlertTitle>
          <AlertDescription>
            There was a problem sending your password reset email. Please try
            again.
          </AlertDescription>
        </Alert>
      )
    case "too_many_requests":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Too many requests</AlertTitle>
          <AlertDescription>
            You&apos;ve made too many password reset requests. Please wait a
            while before trying again.
          </AlertDescription>
        </Alert>
      )
    default:
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Unknown error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )
  }
}

export default function ForgotPasswordPage({ token }: { token?: string }) {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  console.log("ForgotPasswordPage rendering with token: ", token)

  // Using a direct value instead of state to avoid render delays
  const showResetForm = !!token

  useEffect(() => {
    console.log("ForgotPasswordPage rendering with token:", token)
    console.log("Showing reset form:", showResetForm)
  }, [token, showResetForm])

  const forgotPasswordForm = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  })

  const resetPasswordForm = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const password = resetPasswordForm.watch("password")
  const passwordLongEnough = password.length >= 8
  const passwordCapitalLetter = /[A-Z]/.test(password)
  const passwordSpecialCharacter = /[^A-Za-z0-9]/.test(password)
  const passwordNumber = /[0-9]/.test(password)

  const onSubmitForgotPassword = async (
    values: z.infer<typeof forgotPasswordSchema>
  ) => {
    setError(null)
    setIsLoading(true)
    try {
      console.log(values)
    } catch (error) {
      console.error(error)
      setError(error instanceof Error ? error.message : "Unknown error")
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmitResetPassword = async (
    values: z.infer<typeof resetPasswordSchema>
  ) => {
    console.log(values)
  }

  if (showResetForm) {
    return (
      <div className="flex w-full flex-col gap-4">
        {error && getErrorMessage(error)}
        <Form {...resetPasswordForm}>
          <form
            onSubmit={resetPasswordForm.handleSubmit(onSubmitResetPassword)}
            className="mt-4 flex flex-col gap-4"
          >
            <FormField
              control={resetPasswordForm.control}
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
              control={resetPasswordForm.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input
                      withBackground
                      placeholder="Confirm your new password..."
                      type="password"
                      {...field}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            <Button loading={isLoading} type="submit" className="mt-4 w-full">
              Reset password
            </Button>
          </form>
        </Form>
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-4">
      {error && getErrorMessage(error)}
      <Form {...forgotPasswordForm}>
        <form
          onSubmit={forgotPasswordForm.handleSubmit(onSubmitForgotPassword)}
          className="mt-4 flex flex-col gap-0"
        >
          <FormField
            control={forgotPasswordForm.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    withBackground
                    placeholder="Enter your current email..."
                    type="email"
                    {...field}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <Button loading={isLoading} type="submit" className="mt-4 w-full">
            Reset password
          </Button>
        </form>
      </Form>
    </div>
  )
}
