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
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import Link from "next/link"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "auth/invalid-credential":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Invalid email or password</AlertTitle>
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

const forgotPasswordSchema = z.object({
  email: z.string().email(),
})

export default function ForgotPasswordForm() {
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  })
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (values: z.infer<typeof forgotPasswordSchema>) => {
    const response = await fetch("/api/auth/send-password-reset", {
      method: "POST",
      body: JSON.stringify(values),
    })
    if (response.status === 200) {
      setError(null)
    } else {
      const res = await response.json()
      setError(res.error)
    }
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {error && getErrorMessage(error)}
      {form.formState.isSubmitted && !error && (
        <Alert variant="success">
          <CheckIcon className="size-4" />
          <AlertTitle>Email sent</AlertTitle>
          <AlertDescription>
            We&apos;ve sent you an email to reset your password.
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
          <Button
            loading={form.formState.isSubmitting}
            type="submit"
            className="w-full mt-4"
          >
            Send recovery email
          </Button>
          <Link
            href="/accounts/sign-in"
            className={buttonVariants({ variant: "link" })}
          >
            Back to sign in
          </Link>
        </form>
      </Form>
    </div>
  )
}
