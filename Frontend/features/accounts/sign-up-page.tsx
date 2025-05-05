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
import register from "@/mutations/user/register"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { signUpSchema } from "../../schemas/accounts/sign-up-schema"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "user_already_exists":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Email already in use</AlertTitle>
          <AlertDescription>
            There is already an account associated with this email.
          </AlertDescription>
        </Alert>
      )
    case "signup_disabled":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Our current cohort is closed</AlertTitle>
          <AlertDescription>
            Please book a demo to get started.
          </AlertDescription>
        </Alert>
      )
    case "session_error":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Session error</AlertTitle>
          <AlertDescription>
            There was a problem creating your session. Please try again.
          </AlertDescription>
        </Alert>
      )

    default:
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Unknown error code</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )
  }
}

export default function SignUpPage() {
  const form = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  })
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const password = form.watch("password")

  const onSubmit = async (values: z.infer<typeof signUpSchema>) => {
    try {
      setIsLoading(true)
      setError(null)

      const { data, error } = await register(values)

      if (!data || error) {
        setIsLoading(false)
        if (error && error.includes("signup_disabled")) {
          setError("signup_disabled")
        } else {
          setError(error || "Unknown error")
        }
        return
      }

      // After successful registration, redirect directly to the pending-access page
      // The middleware will handle redirects based on pending/onboarding status
      router.push("/accounts/pending-access")
    } catch (error) {
      setIsLoading(false)
      console.error("Error during sign up:", error)
      setError("Something went wrong")
    }
  }

  const passwordLongEnough = password.length >= 8
  const passwordCapitalLetter = /[A-Z]/.test(password)
  const passwordSpecialCharacter = /[^A-Za-z0-9]/.test(password)
  const passwordNumber = /[0-9]/.test(password)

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
                  <PasswordCheckItem
                    label="Must be at least 8 characters"
                    condition={passwordLongEnough}
                  />
                  <PasswordCheckItem
                    label="Must contain at least one capital letter"
                    condition={passwordCapitalLetter}
                  />
                  <PasswordCheckItem
                    label="Must contain at least one special character"
                    condition={passwordSpecialCharacter}
                  />
                  <PasswordCheckItem
                    label="Must contain at least one number"
                    condition={passwordNumber}
                  />
                </div>
              </FormItem>
            )}
          />
          <div className="mt-4 flex flex-col gap-4">
            <Button loading={isLoading} type="submit" className="w-full">
              Get started
            </Button>
            {/* <Button type="button" variant="outline" className="w-full">
              <Image
                src={`${getPublicUrl()}/branding/external/google.svg`}
                alt="Google"
                width={16}
                height={16}
              />
              Sign up with Google
            </Button> */}
          </div>
        </form>
      </Form>
    </div>
  )
}
