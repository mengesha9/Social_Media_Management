"use client"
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
import { Checkbox } from "@/components/ui/checkbox"
import register from "@/mutations/user/register"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { signUpSchema } from "../../schemas/accounts/sign-up-schema"
import getLocationDataFromIP from "@/mutations/user/getLocationDataFromIP"
import { trackSignUp, trackError } from "@/lib/posthog-events"

const PASSWORD_REQUIREMENTS = {
  minLength: 8,
  requireCapital: /[A-Z]/,
  requireSpecial: /[^A-Za-z0-9]/,
  requireNumber: /[0-9]/,
} as const

const PASSWORD_CHECKS = [
  {
    label: "Must be at least 8 characters",
    validator: (password: string) => password.length >= PASSWORD_REQUIREMENTS.minLength,
  },
  {
    label: "Must contain at least one capital letter",
    validator: (password: string) => PASSWORD_REQUIREMENTS.requireCapital.test(password),
  },
  {
    label: "Must contain at least one special character",
    validator: (password: string) => PASSWORD_REQUIREMENTS.requireSpecial.test(password),
  },
  {
    label: "Must contain at least one number",
    validator: (password: string) => PASSWORD_REQUIREMENTS.requireNumber.test(password),
  },
] as const

const renderErrorAlert = (error: string) => {
  if (error === "user_already_exists") {
    return (
      <Alert variant="destructive">
        <TriangleAlertIcon className="size-4" />
        <AlertTitle>Email already exists</AlertTitle>
        <AlertDescription>
          <p>The email you entered is already in use.</p>
        </AlertDescription>
      </Alert>
    )
  } else if (error === "Invalid input data") {
    return (
      <Alert variant="destructive">
        <TriangleAlertIcon className="size-4" />
        <AlertTitle>Invalid input data</AlertTitle>
        <AlertDescription>
          <p>The data you entered is invalid. Please check your input and try again.</p>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive">
      <TriangleAlertIcon className="size-4" />
      <AlertTitle>Unexpected error</AlertTitle>
      <AlertDescription>
        <p>An unexpected error occurred. Please try again later or contact support.</p>
      </AlertDescription>
    </Alert>
  )
}

const getUsersLocationData = async () => {
  try {
    const response = await fetch("https://api.ipify.org")
    if (!response.ok) {
      throw new Error(`Failed to get user IP from ipify with status code ${response.status}`)
    }

    const ip = await response.text()
    if (!ip) {
      throw new Error("No IP address returned from ipify")
    }
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const locData = await getLocationDataFromIP(ip, timezone)
    console.log(locData)
    return locData
  } catch (error) {
    console.error("Failed to get user IP from ipify", error)
    return null
  }
}

export default function SignUpPage() {
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      termsAndPrivacyAccepted: false,
    },
  })

  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const password = form.watch("password")

  const handleSubmit = async (values: z.infer<typeof signUpSchema>) => {
    try {
      setError(null)

      const locationData = await getUsersLocationData()

      const { error: registrationError } = await register(values, locationData)

      if (registrationError) {
        setError(registrationError)
        trackError('sign_up_failed', registrationError, {
          email: values.email,
          full_name: values.fullName,
        })
        return
      }

      // Track successful sign up
      trackSignUp('email')

      router.push("/dashboard/overview")
    } catch (error) {
      console.error(error)
      setError("An unexpected error occurred")
      trackError('sign_up_failed', 'Unexpected error occurred', {
        email: values.email,
        full_name: values.fullName,
      })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && renderErrorAlert(error)}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input withBackground placeholder="Enter your name..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input withBackground placeholder="Enter your email..." {...field} />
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
                  <PasswordInput withBackground placeholder="Enter a password..." {...field} />
                </FormControl>
                <FormMessage />
                <div className="mt-4 flex flex-col gap-2">
                  {PASSWORD_CHECKS.map((check, index) => (
                    <PasswordCheckItem
                      key={index}
                      label={check.label}
                      condition={check.validator(password)}
                    />
                  ))}
                  <FormField
                    control={form.control}
                    name="termsAndPrivacyAccepted"
                    render={({ field }) => (
                      <FormItem className="flex items-start gap-1.5">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="data-[state=checked]:bg-primary mt-0.5 ml-0.5 size-4.5 cursor-pointer data-[state=checked]:text-white"
                          />
                        </FormControl>
                        <div className="flex flex-col">
                          <label className="text-muted-foreground text-sm font-normal">
                            I agree to the{" "}
                            <a
                              href="/terms"
                              className="hover:text-foreground underline underline-offset-2"
                            >
                              Terms of Service
                            </a>{" "}
                            and{" "}
                            <a
                              href="/privacy"
                              className="hover:text-foreground underline underline-offset-2"
                            >
                              Privacy Policy
                            </a>
                            .
                          </label>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                </div>
              </FormItem>
            )}
          />
          <div className="mt-4 flex flex-col gap-4">
            <Button loading={form.formState.isSubmitting} type="submit" className="w-full">
              Get started
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
