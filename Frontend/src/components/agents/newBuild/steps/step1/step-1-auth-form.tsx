import {
  FormItem,
  FormLabel,
  FormControl,
  FormField,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import GridSection from "@/components/layout/grid/grid-section"
import { PasswordInput } from "@/components/ui/password-input"
import GridLayout from "@/components/layout/grid/grid-layout"
import { authSchema, useAgentBuildForm } from "@/context/agent-build-provider"
import { useState } from "react"
import VideoTutorial from "@/features/branding/components/video-tutorial"
import { Button } from "@/components/ui/button"
import AlertMessage from "@/components/interface/alert/alert-message"
import Card from "@/components/interface/card/card"

type AuthenticateFieldError = {
  username: string | null
  password: string | null
  email: string | null
}

export default function Step1AuthForm() {
  const { form } = useAgentBuildForm()
  const [isAuthenticated, setIsAuthenticated] = useState(
    form.getValues("isAuthenticated")
  )
  const [isAuthenticateLoading, setIsAuthenticateLoading] = useState(false)
  const [authenticateFieldError, setAuthenticateFieldError] =
    useState<AuthenticateFieldError>({
      username: null,
      password: null,
      email: null,
    })

  const handleAuthenticateAccount = async () => {
    console.log("Authenticating account")
    const values = form.getValues(["username", "password", "email"])
    const result = authSchema.safeParse({
      username: values[0],
      password: values[1],
      email: values[2],
    })
    if (!result.success) {
      console.log("Error authenticating account", result)
      setAuthenticateFieldError({
        username:
          result.error.issues.find((issue) => issue.path[0] === "username")
            ?.message || null,
        password:
          result.error.issues.find((issue) => issue.path[0] === "password")
            ?.message || null,
        email:
          result.error.issues.find((issue) => issue.path[0] === "email")
            ?.message || null,
      })
      return
    }
    setAuthenticateFieldError({
      username: null,
      password: null,
      email: null,
    })
    setIsAuthenticateLoading(true)
    await new Promise((resolve) => setTimeout(resolve, 1000))
    form.setValue("isAuthenticated", true)
    form.clearErrors("isAuthenticated")
    setIsAuthenticateLoading(false)
    setIsAuthenticated(true)
  }

  return (
    <Card>
      <GridLayout columns={5} gap="md">
        <GridSection columns={3} paddingTop="none" gap="sm">
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input
                    disabled={isAuthenticateLoading || isAuthenticated}
                    placeholder="Enter your username"
                    {...field}
                  />
                </FormControl>
                {authenticateFieldError.username ? (
                  <FormMessage>{authenticateFieldError.username}</FormMessage>
                ) : (
                  <FormMessage />
                )}
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <PasswordInput
                    disabled={isAuthenticateLoading || isAuthenticated}
                    placeholder="Enter your password"
                    {...field}
                  />
                </FormControl>
                {authenticateFieldError.password ? (
                  <FormMessage>{authenticateFieldError.password}</FormMessage>
                ) : (
                  <FormMessage />
                )}
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="space-y-1">
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    disabled={isAuthenticateLoading || isAuthenticated}
                    placeholder="Enter your email"
                    {...field}
                  />
                </FormControl>
                {authenticateFieldError.email ? (
                  <FormMessage>{authenticateFieldError.email}</FormMessage>
                ) : (
                  <FormMessage />
                )}
              </FormItem>
            )}
          />
          {form.formState.errors.isAuthenticated && (
            <FormMessage>
              {form.formState.errors.isAuthenticated.message}
            </FormMessage>
          )}
          {!isAuthenticated && (
            <Button
              size="sm"
              variant="outline-primary"
              type="button"
              className="w-fit"
              onClick={handleAuthenticateAccount}
              loading={isAuthenticateLoading}
            >
              Authenticate Account
            </Button>
          )}
        </GridSection>
        <GridSection columns={2} paddingTop="none" className="h-fit">
          <VideoTutorial
            header="Don't know how to get cache cookies?"
            subtitle="This short clip demonstrates step by step how to export and paste cache cookies from your X"
            size="md"
          />
        </GridSection>
      </GridLayout>
      {isAuthenticated && (
        <AlertMessage
          header="Authentication successful"
          subheading="We'll analyze data from your account to understand how you interact with content. This helps us personalize your AI agent to reflect your unique preferences."
          variant="success"
          horizontalPadding="none"
          buttonText="Learn more"
          buttonOnClick={() => {}}
        />
      )}
    </Card>
  )
}
