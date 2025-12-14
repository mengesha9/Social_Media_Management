"use client"
import { PasswordCheckItem } from "@/components/custom/password-check-item"
import { PasswordInput } from "@/components/custom/password-input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { expressFetch } from "@/lib/express/express-fetch"
import { trackError, trackSignUp } from "@/lib/posthog-events"
import getLocationDataFromIP from "@/mutations/user/getLocationDataFromIP"
import register from "@/mutations/user/register"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { signUpSchema } from "../../schemas/accounts/sign-up-schema"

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
    return locData
  } catch (error) {
    return null
  }
}

export default function SignUpPage() {
  const searchParams = useSearchParams()
  const referralCode = searchParams?.get("ref") || null

  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema as any),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      termsAndPrivacyAccepted: false,
      referralCode: referralCode || undefined,
    },
  })

  const [error, setError] = useState<string | null>(null)
  const [referralInfo, setReferralInfo] = useState<{
    valid: boolean
    referrerName?: string
    error?: string
  } | null>(null)
  const router = useRouter()
  const password = form.watch("password")

  // Update form value when referralCode changes
  useEffect(() => {
    if (referralCode) {
      form.setValue("referralCode", referralCode)
    }
  }, [referralCode, form])

  // Validate referral code on mount if present
  useEffect(() => {
    if (referralCode) {
      expressFetch<{ valid: boolean; referrerName?: string }>("/referrals/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ code: referralCode }),
      })
        .then((result) => {
          if (result.error) {
            setReferralInfo({
              valid: false,
              error: result.error || "Invalid referral code. You can still sign up without it.",
            })
          } else if (result.data?.valid) {
            setReferralInfo({ valid: true, referrerName: result.data.referrerName })
          } else {
            setReferralInfo({
              valid: false,
              error: "Invalid referral code. You can still sign up without it.",
            })
          }
        })
        .catch(() => {
          setReferralInfo({
            valid: false,
            error: "Unable to validate referral code. You can still sign up without it.",
          })
        })
    }
  }, [referralCode])

  const handleSubmit = async (values: z.infer<typeof signUpSchema>) => {
    try {
      setError(null)

      // Ensure referralCode is included from URL params if present
      const finalValues = {
        ...values,
        referralCode: referralCode || values.referralCode || undefined,
      }

      // Log for debugging
      console.log("Form submission values:", {
        hasReferralCode: !!finalValues.referralCode,
        referralCode: finalValues.referralCode,
        urlReferralCode: referralCode,
        formReferralCode: values.referralCode,
      })

      const locationData = await getUsersLocationData()

      const result = await register(finalValues, locationData)
      console.log("Registration result:", result)

      if (result.error) {
        console.error("Registration error:", result.error)
        setError(result.error)
        trackError("sign_up_failed", result.error, {
          email: values.email,
          full_name: values.fullName,
        })
        return
      }

      // Track successful sign up
      trackSignUp("email")

      router.push("/dashboard/overview")
    } catch (error) {
      setError("An unexpected error occurred")
      trackError("sign_up_failed", "Unexpected error occurred", {
        email: values.email,
        full_name: values.fullName,
      })
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && renderErrorAlert(error)}

      {referralInfo?.valid && (
        <Alert>
          <AlertTitle>Referred by {referralInfo.referrerName}</AlertTitle>
          <AlertDescription>
            You'll receive a special discount when you complete your signup!
          </AlertDescription>
        </Alert>
      )}
      {referralInfo && !referralInfo.valid && referralInfo.error && (
        <Alert variant="destructive">
          <AlertTitle>Referral Code Issue</AlertTitle>
          <AlertDescription>{referralInfo.error}</AlertDescription>
        </Alert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
          {/* Hidden field to ensure referralCode is registered with React Hook Form */}
          {referralCode && (
            <FormField
              control={form.control}
              name="referralCode"
              render={({ field }) => <input type="hidden" {...field} />}
            />
          )}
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
