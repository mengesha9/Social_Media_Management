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
import { PasswordInput } from "@/components/ui/password-input"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, TriangleAlertIcon, XIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import registerUser from "../../actions/registerUser"
import { agentSignUpSchema } from "../../schemas/agent-schema"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "auth/email-already-in-use":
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

const Register = () => {
  const form = useForm<z.infer<typeof agentSignUpSchema>>({
    resolver: zodResolver(agentSignUpSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
    },
  })
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const password = form.watch("password")

  const onSubmit = async (values: z.infer<typeof agentSignUpSchema>) => {
    try {
      setError(null)
      
      // Call the server action to register the user
      const response = await registerUser(values)
      
      if (!response.success) {
        console.error("Registration error:", response.error)
        setError(response.error || "Unknown error")
        return
      }
      
      if (!response.user) {
        console.error("No user data returned after registration")
        setError("session_error")
        return
      }

      console.log("Successfully registered user, redirecting to onboarding")
      
      // After successful registration, route to onboarding through the auth callback
      // to ensure the session is properly established
      router.push("/auth/callback?registration=true")
    } catch (error) {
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
                <div className="flex flex-col gap-2 mt-4">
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
          <div className="flex flex-col gap-4 mt-4">
            <Button
              loading={form.formState.isSubmitting}
              type="submit"
              className="w-full"
            >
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
        className={`flex items-center justify-center rounded-full transition-colors duration-200 p-1 ${
          condition ? "bg-green-200" : "bg-muted"
        }`}
      >
        {condition ? (
          <CheckIcon className={`size-3 stroke-[3px] text-green-700`} />
        ) : (
          <XIcon className={`size-3 stroke-[3px] text-gray-400`} />
        )}
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  )
}

export default Register
