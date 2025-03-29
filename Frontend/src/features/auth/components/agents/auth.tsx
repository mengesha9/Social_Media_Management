"use client"
import Link from "next/link"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import { zodResolver } from "@hookform/resolvers/zod"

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
import { PasswordInput } from "@/components/ui/password-input"
import { createClient } from "@/lib/utils/supabase/client"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"

const authSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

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

const Auth = () => {
  const form = useForm<z.infer<typeof authSchema>>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const onSubmit = async (values: z.infer<typeof authSchema>) => {
    try {
      setError(null)
      const supabase = createClient()
      
      // Sign in with password
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      })
      
      if (error) {
        console.error("Login error:", error)
        setError(error.code as string)
        return
      }
      
      if (!data?.user) {
        console.error("No user data returned after login")
        setError("session_error")
        return
      }
      
      // Check if user needs to complete onboarding
      const needsOnboarding = data.user.user_metadata?.onboard_complete === false
      
      if (needsOnboarding) {
        router.push("/accounts/onboarding")
      } else {
        // Use the auth callback endpoint to ensure proper session setup
        router.push("/auth/callback")
      }
    } catch (err) {
      console.error("Unexpected login error:", err)
      setError("session_error")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && getErrorMessage(error)}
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
            className="w-full mt-4"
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

export default Auth
