"use client"

import { PasswordInput } from "@/components/custom/password-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/client"
import { signInSchema } from "@/schemas/accounts/sign-in-schema"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

const renderErrorAlert = (error: string) => {
  if (error === "invalid_credentials") {
    return (
      <Alert variant="destructive">
        <TriangleAlertIcon className="size-4" />
        <AlertTitle>Invalid credentials</AlertTitle>
        <AlertDescription>
          <p>The email or password you entered is incorrect.</p>
        </AlertDescription>
      </Alert>
    )
  }
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon className="size-4" />
      <AlertTitle>Unexpected error</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          An unexpected error occurred. Please try again later or contact
          support.
        </p>
      </AlertDescription>
    </Alert>
  )
}

const SignInPage = () => {
  const form = useForm<z.infer<typeof signInSchema>>({
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = async (values: z.infer<typeof signInSchema>) => {
    try {
      setError(null)

      const supabase = createClient()

      // Attempt sign in with password
      const { error, data } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      })
      if (error) {
        console.error(error)
        setError(error.code ?? "An unexpected error occurred")
        return
      }
      if (!data.user) {
        setError("generic_failed")
        return
      }
      if (data.user.user_metadata.pending_access === 4) {
        router.push("/dashboard/overview")
      } else if (data.user.user_metadata.pending_access === 3) {
        router.push("/onboarding/curation")
      } else if (data.user.user_metadata.pending_access === 2) {
        router.push("/onboarding/curation")
      } else if (data.user.user_metadata.pending_access === 1) {
        router.push("/onboarding/research")
      } else if (data.user.user_metadata.pending_access === 0) {
        router.push("/onboarding/checkout")
      } else {
        router.push("/dashboard/overview")
      }
    } catch (error) {
      console.error(error)
      setError("An unexpected error occurred")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && renderErrorAlert(error)}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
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
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    withBackground
                    placeholder="Enter your password..."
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
            className="mt-4 w-full"
          >
            Log in
          </Button>
        </form>
      </Form>

      <Link
        href="/accounts/forgot-password"
        className={buttonVariants({ variant: "link" })}
      >
        Forgot password?
      </Link>
    </div>
  )
}

export default SignInPage
