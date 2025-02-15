"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, TriangleAlertIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import Link from "next/link"
import { auth } from "@/lib/firebase/firebase"
import { verifyPasswordResetCode } from "firebase/auth"
import { useSearchParams } from "next/navigation"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "auth/invalid-credential":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Something</AlertTitle>
          <AlertDescription>
            Please check your email and password and try again.
          </AlertDescription>
        </Alert>
      )
    default:
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Unknown error code</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )
  }
}

const resetPasswordSchema = z.object({
  password: z.string().min(8),
})

export default function ResetPasswordForm({
  code,
  email,
}: {
  code: string
  email: string
}) {
  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
    },
  })
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (values: z.infer<typeof resetPasswordSchema>) => {
    const response = await fetch("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({
        email: email,
        password: values.password,
      }),
    })
    if (response.status === 200) {
      setError(null)
    } else {
      const res = await response.json()
      setError(res.error)
      console.error(res)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {error && (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>
            We were not able to reset your password. Please try again later.
          </AlertDescription>
        </Alert>
      )}
      {!error && form.formState.isSubmitSuccessful && (
        <Alert variant="success">
          <CheckIcon className="size-4" />
          <AlertTitle>Password reset successful</AlertTitle>
          <AlertDescription>
            Your password has been reset successfully. You can now login with
            your new password.
          </AlertDescription>
        </Alert>
      )}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <Input
                    withBackground
                    placeholder="Enter password..."
                    type="password"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            loading={form.formState.isSubmitting}
            type="submit"
            className="w-full mt-4"
          >
            Reset password
          </Button>
          {form.formState.isSubmitSuccessful && (
            <Link
              href="/accounts/sign-in"
              className={buttonVariants({ variant: "link" })}
            >
              Go to sign in
            </Link>
          )}
        </form>
      </Form>
    </div>
  )
}
