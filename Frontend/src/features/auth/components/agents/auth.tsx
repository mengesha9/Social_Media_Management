"use client"
import React, { useState } from "react"
import Link from "next/link"
import { z } from "zod"
import { useForm } from "react-hook-form"

import { zodResolver } from "@hookform/resolvers/zod"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { buttonVariants, Button } from "@/components/ui/button"
import { useAuth } from "@/context/auth-provider"
import { TriangleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { useRouter } from "next/navigation"
import { PasswordInput } from "@/components/ui/password-input"
import { createClient } from "@/lib/utils/supabase/client"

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
    const supabase = createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    })
    if (error) {
      setError(error.code as string)
    } else {
      router.push("/dashboard/ai-agents")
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
            Sign in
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
