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
import { useState, useEffect, useRef } from "react"
// import VideoTutorial from "@/features/branding/components/video-tutorial"
import { Button } from "@/components/ui/button"
import AlertMessage from "@/components/interface/alert/alert-message"
import Card from "@/components/interface/card/card"
import { apiService } from "@/lib/api"
import { toast } from "@/hooks/use-toast"
import { logApiCall } from "@/lib/api/utils"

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
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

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
      logApiCall("GET", `/api/proxy/twitter-scraper/${id}`, { jobId: id })

      const data = await apiService.twitterScraper.getJob(id)
      console.log("Job status response:", data)

      if (!data?.data) {
        console.warn("Invalid response format: missing data field", data)
        // Continue polling but show a warning
        setLoadingStatus("Processing... (Warning: Unexpected response format)")
        setLoadingProgress(50) // Default to 50% progress
        logApiCall(
          "GET",
          `/api/proxy/twitter-scraper/${id}`,
          { jobId: id },
          "warn"
        )
        return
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
          const errorMessage = data.data.error || "Unknown error"
          console.error("Job failed with error:", errorMessage)
          logApiCall(
            "GET",
            `/api/proxy/twitter-scraper/${id}`,
            { state, error: errorMessage },
            "error"
          )
          toast({
            title: "Scraping Failed",
            description: errorMessage,
            variant: "destructive",
          })
          return
        }

        // Handle completed state
        if (result && result.data && result.data.character) {
          const character = result.data.character
          console.log("Character data:", character)
          logApiCall(
            "GET",
            `/api/proxy/twitter-scraper/${id}`,
            { state: "completed" },
            "info"
          )

          // Update form values with scraped data
          form.setValue("name", character.name || "")
          form.setValue("bio", character.bio || [])
          form.setValue("system", character.system || "")
          form.setValue("lore", character.lore || [])
          form.setValue("postExamples", character.postExamples || [])
          form.setValue("adjectives", character.adjectives || [])
          form.setValue("knowledge", character.knowledge || [])
          form.setValue("topics", character.topics || [])
          form.setValue("style", character.style?.all || [])

          // Set authenticated state
          form.setValue("isAuthenticated", true)
          form.clearErrors("isAuthenticated")
          setIsAuthenticated(true)

          // Show success toast
          toast({
            title: "Scraping Completed",
            description: "Successfully scraped Twitter account",
          })
        } else {
          console.error("Invalid result structure:", result)
          logApiCall(
            "GET",
            `/api/proxy/twitter-scraper/${id}`,
            { state, error: "Invalid result structure" },
            "error"
          )
          toast({
            title: "Scraping Failed",
            description: "Invalid response format from scraper service",
            variant: "destructive",
          })
        }
      } else {
        // Update loading status based on progress
        if (progress < 25) {
          setLoadingStatus("Initializing scraper...")
        } else if (progress < 50) {
          setLoadingStatus("Fetching Twitter data...")
        } else if (progress < 75) {
          setLoadingStatus("Analyzing account...")
        } else {
          setLoadingStatus("Generating character profile...")
        }
      }
    } catch (error) {
      console.error("Error polling job status:", error)
      logApiCall(
        "GET",
        `/api/proxy/twitter-scraper/${id}`,
        { error: String(error) },
        "error"
      )

      // Check if the error is related to the floating-point progress issue
      const errorMessage = String(error)
      if (
        errorMessage.includes("cannot unmarshal number") &&
        errorMessage.includes(
          "into Go struct field JobStatus.data.progress of type int"
        )
      ) {
        console.log(
          "Caught floating-point progress error in pollJobStatus, continuing with fallback progress"
        )

        // Extract the floating-point number from the error message if possible
        const progressMatch = errorMessage.match(/number\s+([\d.]+)\s+into/)
        const progressValue = progressMatch
          ? Math.round(parseFloat(progressMatch[1]))
          : 50

        setLoadingProgress(progressValue)
        setLoadingStatus("Processing... (Warning: Progress reporting issue)")
        return
      }

      // For other errors, show a toast and stop polling
      toast({
        title: "Scraping Failed",
        description: String(error),
        variant: "destructive",
      })

      if (pollingInterval) {
        clearInterval(pollingInterval)
        setPollingInterval(null)
      }

      setIsLoadingPosts(false)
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
      logApiCall("POST", "/api/proxy/twitter-scraper/jobs", { username })

      // Submit scraping job with only username
      const data = await apiService.twitterScraper.createJob(username, [])

      if (data.jobId) {
        // Store the job ID in state
        const newJobId = data.jobId
        setJobId(newJobId)
        setIsLoadingPosts(true)
        setLoadingStatus("Cloning account data...")
        setLoadingProgress(0)

        logApiCall(
          "POST",
          "/api/proxy/twitter-scraper/jobs",
          { username, jobId: newJobId },
          "info"
        )

        // Start polling for job status
        const interval = setInterval(() => {
          // Use the newJobId directly instead of relying on the state
          pollJobStatus(newJobId)
        }, 2000)

        setPollingInterval(interval)

        // Poll immediately for the first time
        pollJobStatus(newJobId)

        // Note: Form state (isAuthenticated) will be updated when the job completes successfully
      } else {
        console.error("No job ID returned from scraper API:", data)
        logApiCall(
          "POST",
          "/api/proxy/twitter-scraper/jobs",
          { username, error: "No job ID returned" },
          "error"
        )
        toast({
          title: "Scraping Failed",
          description: "Failed to start scraping job. No job ID returned.",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error submitting scraping job:", error)
      logApiCall(
        "POST",
        "/api/proxy/twitter-scraper/jobs",
        { username, error: String(error) },
        "error"
      )

      // Format the error message for better user experience
      let errorMessage = "Failed to start scraping job"
      if (error instanceof Error) {
        // Try to extract a more specific error message
        const message = error.message
        if (message.includes("Failed to submit scraping job:")) {
          // Extract the actual error from the API response if possible
          const match = message.match(/Failed to submit scraping job:\s*(.+)/)
          if (match && match[1]) {
            try {
              // Try to parse as JSON
              const jsonError = JSON.parse(match[1])
              errorMessage = jsonError.error || match[1]
            } catch (e) {
              // If not JSON, use the raw message
              errorMessage = match[1]
            }
          } else {
            errorMessage = message
          }
        } else {
          errorMessage = message
        }
      } else {
        errorMessage = String(error)
      }

      toast({
        title: "Scraping Failed",
        description: errorMessage,
        variant: "destructive",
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
