"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { forgotPasswordSchema } from "@/schemas/accounts/forgot-password-schema"
import { TriangleAlertIcon } from "lucide-react"
import { useState } from "react"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "invalid_credentials":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Invalid email or password</AlertTitle>
          <AlertDescription>
            Please check your email and password and try again.
          </AlertDescription>
        </Alert>
      )
    case "session_error":
      return (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Session error</AlertTitle>
          <AlertDescription>
            There was a problem creating your session. Please try again.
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

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  })

  const onSubmit = async (values: z.infer<typeof forgotPasswordSchema>) => {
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

  return (
    <div className="flex w-full flex-col gap-4">
      {error && getErrorMessage(error)}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-4 flex flex-col gap-0"
        >
          <FormField
            control={form.control}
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
