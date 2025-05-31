import { PasswordInput } from "@/components/custom/password-input"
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
import { useOnboarding } from "@/context/onboarding/onboarding-provider"
import { createCharacter } from "@/mutations/agent/createCharacter"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { Check } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { SectionCard } from "./section-card"

export function SocialMediaForm() {
  const [isLoading, setIsLoading] = useState(false)
  const {
    authenticated,
    setAuthenticated,
    setActiveStepSlug,
    displayBusinessInterest,
  } = useOnboarding()

  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: "",
      password: "",
      email: "",
    },
  })

  const handleAuthenticate = async () => {
    setIsLoading(true)
    
    try {
      // Get form values
      const formValues = form.getValues()
      
      console.log('🔐 Sending authentication request...')
      
      const response = await fetch("http://localhost:8081/users/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username: formValues.username,
          email: formValues.email,
          password: formValues.password, // Send plain text password
        }),
      })

      const data = await response.json()
      
      console.log('📊 Authentication response:', { code: data.code, valid: data.valid })
      
      if (data.code === 0 && data.valid === true) {
        setAuthenticated(true)
        toast({
          title: "Success",
          description: "Twitter account authenticated successfully!",
          variant: "default",
        })
      } else if (data.code === 1) {
        toast({
          title: "Authentication Failed",
          description: data.message || "Invalid credentials. Please check your username, email, and password.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Error",
          description: data.message || "Failed to authenticate account. Please try again.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error('❌ Authentication request failed:', error)
      toast({
        title: "Connection Error",
        description: "Unable to connect to authentication service. Please check if the service is running.",
        variant: "destructive",
      })
    }
    
    setIsLoading(false)
  }

  const onSubmit = async (data: z.infer<typeof socialSchema>) => {
    setIsLoading(true)

    const { data: character, error } = await createCharacter(data)

    if (error || !character) {
      toast({
        title: "Error",
        description: "Failed to authenticate account. Please try again.",
        variant: "destructive",
      })
      setIsLoading(false)
      return
    }

    setIsLoading(false)
    setAuthenticated(true)
  }

  const handleReset = () => {
    setAuthenticated(false)
    form.reset()
  }

  const handleNext = () => {
    if (displayBusinessInterest) {
      setActiveStepSlug("business-goals")
    } else {
      setActiveStepSlug("public-inspiration")
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionCard>
        <Form {...form}>
          <form
            id="formOne"
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6"
          >
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={authenticated} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput {...field} disabled={authenticated} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem className="space-y-2">
                  <FormLabel>Username</FormLabel>
                  <FormControl>
                    <Input {...field} disabled={authenticated} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {authenticated && <AuthenticatedSuccess />}
            {!authenticated && (
              <div className="flex">
                <Button
                  type="submit"
                  form="formOne"
                  variant="outline-primary"
                  disabled={isLoading}
                  onClick={handleAuthenticate}
                >
                  {isLoading ? "Authenticating..." : "Authenticate Account"}
                </Button>
              </div>
            )}
          </form>
        </Form>
      </SectionCard>
      {authenticated && (
        <div className="flex justify-between">
          <Button variant="outline" onClick={handleReset}>
            Reset
          </Button>
          <Button onClick={handleNext}>Next</Button>
        </div>
      )}
    </div>
  )
}

function AuthenticatedSuccess() {
  return (
    <div className="flex w-fit items-center gap-4 rounded-lg border border-green-600/20 bg-green-50/80 px-6 py-4">
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 ring-4 ring-green-50">
        <Check className="h-5 w-5 text-green-600" />
      </div>
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold text-green-900">
          Successfully Authenticated
        </h3>
        <p className="text-sm text-green-700">
          Your Twitter account has been connected successfully. You&apos;re
          ready to start creating content.
        </p>
      </div>
    </div>
  )
}
