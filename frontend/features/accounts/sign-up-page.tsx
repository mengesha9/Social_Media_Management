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
import { useState, useEffect } from "react"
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
    validator: (password: string) =>
      password.length >= PASSWORD_REQUIREMENTS.minLength,
  },
  {
    label: "Must contain at least one capital letter",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireCapital.test(password),
  },
  {
    label: "Must contain at least one special character",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireSpecial.test(password),
  },
  {
    label: "Must contain at least one number",
    validator: (password: string) =>
      PASSWORD_REQUIREMENTS.requireNumber.test(password),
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
          <p>
            The data you entered is invalid. Please check your input and try
            again.
          </p>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Alert variant="destructive">
      <TriangleAlertIcon className="size-4" />
      <AlertTitle>Unexpected error</AlertTitle>
      <AlertDescription>
        <p>
          An unexpected error occurred. Please try again later or contact
          support.
        </p>
      </AlertDescription>
    </Alert>
  )
}

interface LocationData {
  region?: string
  country?: string
  city?: string
  timezone?: string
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
  const [locationData, setLocationData] = useState<LocationData>({})
  const [locationLoading, setLocationLoading] = useState(false)
  const router = useRouter()
  const password = form.watch("password")

  // Detect user location on component mount
  useEffect(() => {
    detectUserLocation()
  }, [])

  const detectUserLocation = async () => {
    setLocationLoading(true)
    try {
      let location: LocationData = {}

      // Try geolocation API first
      if (navigator.geolocation) {
        try {
          const position = await new Promise<GeolocationPosition>(
            (resolve, reject) => {
              navigator.geolocation.getCurrentPosition(resolve, reject, {
                timeout: 10000,
                enableHighAccuracy: false,
              })
            }
          )

          // Reverse geocode using a free service
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${position.coords.latitude}&longitude=${position.coords.longitude}&localityLanguage=en`
          )

          if (response.ok) {
            const geoData = await response.json()
            location = {
              region: geoData.principalSubdivision || geoData.countryName,
              country: geoData.countryCode,
              city: geoData.locality || geoData.city,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            }
          }
        } catch (geoError) {
          console.warn(
            "Geolocation failed, falling back to IP-based detection:",
            geoError
          )
        }
      }

      // Fallback to IP-based location detection
      if (!location.country) {
        try {
          const response = await fetch("https://ipapi.co/json/")
          if (response.ok) {
            const ipData = await response.json()
            location = {
              region: ipData.region,
              country: ipData.country_code,
              city: ipData.city,
              timezone:
                ipData.timezone ||
                Intl.DateTimeFormat().resolvedOptions().timeZone,
            }
          }
        } catch (ipError) {
          console.warn("IP-based location detection failed:", ipError)
          // Final fallback - just timezone
          location = {
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }
        }
      }

      setLocationData(location)
    } catch (error) {
      console.error("Location detection failed:", error)
      // Fallback to timezone only
      setLocationData({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      })
    } finally {
      setLocationLoading(false)
    }
  }

  const handleSubmit = async (values: z.infer<typeof signUpSchema>) => {
    try {
      setError(null)
      const { error: registrationError } = await register(
        values,
        true,
        locationData
      )

      if (registrationError) {
        setError(registrationError)
        return
      }

      router.push("/onboarding/checkout")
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
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input
                    withBackground
                    placeholder="Enter your name..."
                    {...field}
                  />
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
                    placeholder="Enter a password..."
                    {...field}
                  />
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
                            className="data-[state=checked]:bg-primary mt-0.5 ml-0.5 size-4.5 data-[state=checked]:text-white"
                          />
                        </FormControl>
                        <div className="flex flex-col">
                          <label className="text-muted-foreground text-sm font-normal">
                            I agree to the{" "}
                            <a
                              href="/terms"
                              className="text-primary hover:underline"
                            >
                              Terms of Service
                            </a>{" "}
                            and{" "}
                            <a
                              href="/privacy"
                              className="text-primary hover:underline"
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
            <Button
              loading={form.formState.isSubmitting || locationLoading}
              type="submit"
              className="w-full"
              disabled={locationLoading}
            >
              {locationLoading ? "Detecting location..." : "Get started"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
