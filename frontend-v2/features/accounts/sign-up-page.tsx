"use client"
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
import { PasswordInput } from "@/components/custom/password-input"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import register from "@/mutations/user/register"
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

      // Call the server action to register the user
      const { data, error } = await register(values)

      if (!data) {
        console.error("Registration error:", error)
        setIsLoading(false)
        setError(error || "Unknown error")
        return
      }

      router.push("/accounts/onboarding")
    } catch (error) {
      setIsLoading(false)
      console.error("Unexpected error during registration:", error)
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

interface PasswordCheckItemProps {
  label: string
  condition: boolean
}

const PasswordCheckItem = ({ label, condition }: PasswordCheckItemProps) => {
  return (
    <div className="flex items-center gap-1.5">
      <div
        className={`flex items-center justify-center rounded-full p-1 transition-colors duration-200 ${
          condition ? "bg-green-200" : "bg-muted"
        }`}
      >
        {condition ? (
          <CheckIcon className={`size-3 stroke-[3px] text-green-700`} />
        ) : (
          <XIcon className={`size-3 stroke-[3px] text-gray-400`} />
        )}
      </div>
      <p className="text-muted-foreground text-sm">{label}</p>
    </div>
  )
}
