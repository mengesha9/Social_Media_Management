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
import { useState, useEffect } from "react"
// import VideoTutorial from "@/features/branding/components/video-tutorial"
import { Button } from "@/components/ui/button"
import AlertMessage from "@/components/interface/alert/alert-message"
import Card from "@/components/interface/card/card"

type AuthenticateFieldError = {
  username: string | null
  password: string | null
  email: string | null
}

export default function Step1AuthForm() {
  const {
    form,
    setBuildStep,
    setIsLoadingPosts,
    setLoadingProgress,
    setLoadingStatus,
  } = useAgentBuildForm()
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
  const [jobId, setJobId] = useState<string | null>(null)
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(
    null
  )

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
      }
    }
  }, [pollingInterval])

  const pollJobStatus = async (id: string) => {
    try {
      const response = await fetch(
        `http://localhost:8080/twitter-scraper/jobs/${id}`
      )

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()
      console.log("Job status response:", data)

      if (!data?.data) {
        throw new Error("Invalid response format: missing data field")
      }

      const { state, progress, result } = data.data
      console.log("Current state:", state, "Progress:", progress)
      setLoadingProgress(progress || 0)

      // Stop polling immediately if job is complete or failed
      if (state === "completed" || state === "failed") {
        console.log("Job finished with state:", state)
        console.log("Clearing interval:", pollingInterval)
        clearInterval(pollingInterval!)
        setPollingInterval(null)
        setIsLoadingPosts(false)

        // Handle failed state
        if (state === "failed") {
          console.log("Job failed:", data.data.failedReason)
          setAuthenticateFieldError({
            username:
              "Job failed: " + (data.data.failedReason || "Unknown error"),
            password: null,
            email: null,
          })
          return
        }

        // Handle completed state
        if (state === "completed") {
          console.log("Processing completed job result:", result)
          try {
            if (!result?.data?.character) {
              console.log("Missing character data in result:", result)
              throw new Error("Invalid response format: missing character data")
            }

            const character = result.data.character
            console.log("Character data:", character)

            // Update form with the scraped data
            form.setValue(
              "adjectives",
              Array.isArray(character.adjectives) ? character.adjectives : []
            )
            form.setValue(
              "bio",
              Array.isArray(character.bio) ? character.bio : []
            )
            form.setValue(
              "lore",
              Array.isArray(character.lore) ? character.lore : []
            )
            form.setValue("name", character.name || "")
            form.setValue(
              "people",
              Array.isArray(character.people) ? character.people : []
            )
            form.setValue(
              "postExamples",
              Array.isArray(character.postExamples)
                ? character.postExamples
                : []
            )
            form.setValue("system", character.system || "")
            form.setValue(
              "knowledge",
              Array.isArray(character.knowledge) ? character.knowledge : []
            )
            form.setValue(
              "topics",
              Array.isArray(character.topics) ? character.topics : []
            )
            form.setValue(
              "style",
              Array.isArray(character.style?.all) ? character.style.all : []
            )

            console.log("Form values updated successfully")

            // Set authentication state
            form.setValue("isAuthenticated", true)
            form.clearErrors("isAuthenticated")
            setIsAuthenticated(true)

            // Move to next step
            setBuildStep(2)
          } catch (error) {
            console.error("Error processing character data:", error)
            setAuthenticateFieldError({
              username:
                error instanceof Error
                  ? error.message
                  : "Error processing character data",
              password: null,
              email: null,
            })
          }
          return // Add return here to ensure we exit after processing
        }
      }
    } catch (error) {
      console.error("Error polling job status:", error)
      if (pollingInterval) {
        clearInterval(pollingInterval)
        setPollingInterval(null)
      }
      setIsLoadingPosts(false)
      setAuthenticateFieldError({
        username:
          error instanceof Error ? error.message : "Unknown error occurred",
        password: null,
        email: null,
      })
    }
  }

  const handleAuthenticateAccount = async () => {
    const username = form.getValues("username")
    if (!username) {
      setAuthenticateFieldError({
        username: "Username is required",
        password: null,
        email: null,
      })
      return
    }

    setAuthenticateFieldError({
      username: null,
      password: null,
      email: null,
    })
    setIsAuthenticateLoading(true)

    try {
      // Submit scraping job with only username
      const response = await fetch(
        "http://localhost:8080/twitter-scraper/jobs",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username,
            websites: [], // Add empty websites array
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      if (data.jobId) {
        setJobId(data.jobId)
        setIsLoadingPosts(true)
        setLoadingStatus("Cloning account data...")

        // Start polling
        const interval = setInterval(() => pollJobStatus(data.jobId), 2000)
        setPollingInterval(interval)

        form.setValue("isAuthenticated", true)
        form.clearErrors("isAuthenticated")
        setIsAuthenticated(true)
      } else {
        throw new Error("No job ID returned")
      }
    } catch (error) {
      console.error("Error submitting scraping job:", error)
      setAuthenticateFieldError({
        username:
          "Failed to start scraping job. Please check the username and try again.",
        password: null,
        email: null,
      })
    } finally {
      setIsAuthenticateLoading(false)
    }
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
              Clone Account
            </Button>
          )}
        </GridSection>
        {/* <GridSection columns={2} paddingTop="none" className="h-fit">
          <VideoTutorial
            header="Don't know how to get cache cookies?"
            subtitle="This short clip demonstrates step by step how to export and paste cache cookies from your X"
            size="md"
          />
        </GridSection> */}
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
