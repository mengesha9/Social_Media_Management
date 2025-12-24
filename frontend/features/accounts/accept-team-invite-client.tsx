"use client"

import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { trackError, trackSignUp } from "@/lib/posthog-events"
import acceptTeamInvite from "@/mutations/team/acceptTeamInvite"
import validateTeamInvite from "@/mutations/team/validateTeamInvite"
import getLocationDataFromIP from "@/mutations/user/getLocationDataFromIP"
import register from "@/mutations/user/register"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { signUpSchema } from "../../schemas/accounts/sign-up-schema"

async function getUsersLocationData() {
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
    return locData
  } catch (error) {
    return null
  }
}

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

export default function AcceptTeamInviteClient() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams?.get("token") || null

  const [inviteData, setInviteData] = useState<{
    email: string
    role: string
    agencyName: string
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema as any),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      termsAndPrivacyAccepted: false,
    },
  })

  const password = form.watch("password")

  useEffect(() => {
    const validateInvite = async () => {
      if (!token) {
        setError("Invalid invite link - token is missing")
        setLoading(false)
        return
      }

      try {
        const { data, error: validateError } = await validateTeamInvite(token)

        if (validateError || !data) {
          setError(validateError || "Invalid or expired invite")
          setLoading(false)
          return
        }

        setInviteData({
          email: data.email,
          role: data.role,
          agencyName: data.agencyName,
        })

        form.setValue("email", data.email)
        form.setValue("fullName", "")
        form.setValue("password", "")
        form.setValue("termsAndPrivacyAccepted", false)
        setLoading(false)
      } catch (err) {
        setError("Failed to validate invite. Please try again.")
        setLoading(false)
      }
    }

    validateInvite()
  }, [token, form])

  const handleSubmit = async (values: z.infer<typeof signUpSchema>) => {
    if (!token) {
      setError("Invalid invite link")
      return
    }

    if (values.email.toLowerCase() !== inviteData?.email.toLowerCase()) {
      setError("Email must match the invited email address")
      return
    }

    try {
      setIsSubmitting(true)
      setError(null)

      const locationData = await getUsersLocationData()

      const result = await register(values, locationData)

      if (result.error) {
        setError(result.error)
        trackError("sign_up_failed", result.error, {
          email: values.email,
          full_name: values.fullName,
        })
        setIsSubmitting(false)
        return
      }

      trackSignUp("email")

      const acceptResult = await acceptTeamInvite(token)
      if (acceptResult.error) {
        setError(`Account created but failed to join team: ${acceptResult.error}`)
        setIsSubmitting(false)
        return
      }

      router.push("/dashboard/overview")
    } catch (err) {
      setError("An unexpected error occurred")
      trackError("sign_up_failed", "Unexpected error occurred", {
        email: values.email,
        full_name: values.fullName,
      })
      setIsSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-semibold">Accept Team Invite</h1>
        <p className="text-muted-foreground">Validating invite...</p>
      </div>
    )
  }

  if (error && !inviteData) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-semibold">Invalid Invite</h1>
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!inviteData) {
    return null
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-2xl font-semibold">Join {inviteData.agencyName}</h1>
        <p className="text-muted-foreground">
          You&apos;ve been invited to join as a <strong>{inviteData.role}</strong>. Create your
          account to get started.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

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
                  <Input
                    withBackground
                    type="email"
                    placeholder="your@email.com"
                    {...field}
                    disabled
                  />
                </FormControl>
                <FormDescription className="text-xs">
                  This email is locked to match your invitation
                </FormDescription>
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
            <Button loading={isSubmitting} type="submit" className="w-full">
              Get started
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
