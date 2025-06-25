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
import { updateRegistration } from "@/fetches/user/updateRegistration"
import updatePassword from "@/mutations/user/updatePassword"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { TriangleAlertIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { updatePasswordSchema } from "../../schemas/accounts/sign-up-schema"

const getErrorMessage = (error: string) => {
  switch (error) {
    case "update_password_error":
      return (
        <Alert variant="destructive" className="mb-2">
          <TriangleAlertIcon className="size-4" />
          <AlertTitle>Update password error</AlertTitle>
          <AlertDescription>
            There was a problem updating your password. Please try again.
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

export default function UpdatePasswordPage() {
  const form = useForm<z.infer<typeof updatePasswordSchema>>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const password = form.watch("password")

  const onSubmit = async (values: z.infer<typeof updatePasswordSchema>) => {
    setIsLoading(true)
    setError(null)
    if (values.password !== values.confirmPassword) {
      form.setError("confirmPassword", {
        message: "Passwords do not match",
      })
      setIsLoading(false)
      return
    }

    try {
      const { data, error } = await updatePassword(values)

      if (!data || error) {
        setIsLoading(false)
        setError("update_password_error")
        return
      }

      toast({
        title: "Password updated",
        description: "Your password has been updated",
      })

      const { error: registrationError } = await updateRegistration(true)

      if (registrationError) {
        setError("update_password_error")
      }
      setIsLoading(false)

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
    <div className="flex flex-col gap-4 mt-2">
      {error && getErrorMessage(error)}
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
        >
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
                <div className="mt-2 flex flex-col gap-2">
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
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    withBackground
                    placeholder="Enter a password..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="mt-4 flex flex-col gap-4">
            <Button loading={isLoading} type="submit" className="w-full">
              Update password
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
