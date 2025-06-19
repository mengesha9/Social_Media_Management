"use client"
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
import { AGENT_API_VERIFY_URL } from "@/constants/api"
import { SectionCard } from "@/features/onboarding/content-steps/section-card"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { zodResolver } from "@hookform/resolvers/zod"
import { CheckCircleIcon } from "lucide-react"
import { SetStateAction, Dispatch } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

export default function AuthenticationForm({
  user,
  setCompletedSteps,
  completedSteps,
  onComplete,
}: {
  user: UserInfo
  completedSteps: {
    socialMedia: boolean
    businessGoals: boolean
    contentResearch: boolean
    demoRegistration: boolean
  }
  setCompletedSteps: Dispatch<
    SetStateAction<{
      socialMedia: boolean
      businessGoals: boolean
      contentResearch: boolean
      demoRegistration: boolean
    }>
  >
  onComplete: () => void
}) {
  const isAuthenticated = completedSteps.socialMedia
  const form = useForm<z.infer<typeof socialSchema>>({
    resolver: zodResolver(socialSchema),
    defaultValues: {
      username: user.onboardingProcess?.credentials.twitterUsername || "",
      password: "",
      email: user.onboardingProcess?.credentials.twitterEmail || "",
    },
  })

  const onSubmit = async (data: z.infer<typeof socialSchema>) => {
    const res = await fetchWithAuthClient(AGENT_API_VERIFY_URL, {
      method: "POST",
      body: JSON.stringify({
        username: data.username,
        password: data.password,
        email: data.email,
      }),
    })
    if (!res.ok) {
      toast({
        title: "Error",
        description: "Failed to authenticate account. Please try again.",
        variant: "destructive",
      })
      return
    }

    const verifyData = await res.json()
    if (verifyData.code === 1) {
      toast({
        title: "Failed to Authenticate",
        description: "Incorrect credentials. Please try again.",
        variant: "destructive",
      })
    } else if (verifyData.code === 0) {
      setCompletedSteps((prev) => ({
        ...prev,
        socialMedia: true,
      }))
      onComplete()
    } else {
      toast({
        title: "Error",
        description: "Failed to authenticate account. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleSkip = () => {
    // Mark social media step as completed even without authentication
    setCompletedSteps((prev) => ({
      ...prev,
      socialMedia: true,
    }))
    onComplete()
  }

  return (
    <div className="h-fit">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Social Media Integration</h3>
        <p className="text-muted-foreground text-sm">
          Connect your Twitter account to help us analyze your current social
          media presence and engagement patterns.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="mt-6 flex flex-1 flex-col gap-4">
          <SectionCard className="max-w-screen-md">
            <Form {...form}>
              <form
                id="target-form"
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-6"
              >
                <FormField
                  control={form.control}
                  name="username"
                  disabled={isAuthenticated}
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="SquibLabs" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  disabled={isAuthenticated}
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="contact@squiblabs.ai" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  disabled={isAuthenticated}
                  render={({ field }) => (
                    <FormItem className="space-y-2">
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <PasswordInput placeholder="" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    form="target-form"
                    variant="primary"
                    disabled={isAuthenticated}
                    loading={form.formState.isSubmitting}
                  >
                    Authenticate Account
                  </Button>
                  {!isAuthenticated && (
                    <Button
                      variant="outline"
                      onClick={handleSkip}
                    >
                      Skip this step
                    </Button>
                  )}
                  {isAuthenticated && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setCompletedSteps((prev) => ({
                          ...prev,
                          socialMedia: false,
                        }))
                        form.reset()
                      }}
                    >
                      Change Account
                    </Button>
                  )}
                </div>
                {isAuthenticated && (
                  <Alert className="animate-content-up-1" variant="success">
                    <CheckCircleIcon className="h-4 w-4" />
                    <AlertTitle className="text-foreground">
                      Account Authenticated Successfully
                    </AlertTitle>
                    <AlertDescription className="text-foreground">
                      You can change your account by clicking the button above.
                    </AlertDescription>
                  </Alert>
                )}
              </form>
            </Form>
          </SectionCard>
        </div>
      </div>
    </div>
  )
}
