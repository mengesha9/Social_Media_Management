import { UserInfoWithOnboarding } from "@/types/user"
import useFeedback from "./feedback-provider"
import { useEffect, useRef, useState } from "react"
import { RefinementProgressObject } from "@squib/db"
import { toast } from "@/utils/toast"
import { AlertTriangleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import LogoSquare from "@/components/interface/logo/logo-square"
import { clearAllOnboardingData } from "@/utils/local-storage"
import { useRouter } from "next/navigation"

type RefinementData = {
  status: "running" | "completed" | "failed" | "pending" | "refining"
  data: RefinementProgressObject
}

const completedObject: RefinementProgressObject = {
  postsFeedback: {
    totalProgress: 1,
    errors: [],
  },
  repliesFeedback: {
    totalProgress: 1,
    errors: [],
  },
  optimization: {
    totalProgress: 1,
    errors: [],
  },
}
const notStartedObject: RefinementProgressObject = {
  postsFeedback: {
    totalProgress: 0,
    errors: [],
  },
  repliesFeedback: {
    totalProgress: 0,
    errors: [],
  },
  optimization: {
    totalProgress: 0,
    errors: [],
  },
}

const FeedbackRefiningLoader = ({ user }: { user: UserInfoWithOnboarding }) => {
  const { setIsRefining, agentPlatform, onboarding } = useFeedback()
  const router = useRouter()
  const [generationData, setGenerationData] = useState<RefinementData | null>(null)
  const [error, setError] = useState<boolean>(false)
  const retryRef = useRef(0)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const checkRefinement = async () => {
      const response = await fetch(`/api/feedback/status`, {
        method: "GET",
      })
      if (!response.ok) {
        toast({
          title: "Error",
          description: "Failed to fetch generation data",
          variant: "destructive",
        })
        handleRetry()
        return
      }
      const data = await response.json()
      if ("fineTuning" in data.data) {
        setGenerationData({
          status: "completed",
          data: {
            ...notStartedObject,
          },
        })
        // db hasn't caught up yet, so give it more time and put in fake data
        handleRetry()
        return
      } else {
        retryRef.current = 0
        if (data.status === "completed") {
          setGenerationData({
            status: "completed",
            data: completedObject,
          })
          return
        }
        setGenerationData(data)
      }
      timeoutRef.current = setTimeout(checkRefinement, 5000)
    }

    const handleRetry = () => {
      // retry up to 5 times before giving up
      if (retryRef.current >= 5) {
        setError(true)
        return
      }
      retryRef.current++
      // wait longer each time
      timeoutRef.current = setTimeout(checkRefinement, 5000 * retryRef.current)
    }

    checkRefinement()

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  if (!generationData) {
    return (
      <div className="mt-8 flex h-full w-full items-center justify-center">
        <Loader2Icon className="text-muted-foreground/50 size-14 animate-spin" />
      </div>
    )
  }

  return (
    <section className="mt-6 sm:mt-24">
      <h1 className="mb-2 text-center text-2xl font-medium">
        We are currently refining your Persona
      </h1>
      <p className="text-muted-foreground text-center text-sm">
        This should only take a couple minutes. Feel free to leave this page and come back later.
      </p>
      <div className="mx-auto mt-6 flex max-w-lg flex-col gap-2 sm:mt-12">
        <RefinementItem
          progress={
            generationData.status === "refining"
              ? 1
              : generationData.status === "completed"
                ? 1
                : error
                  ? 0
                  : 0.22
          }
          errors={[]}
          queued="Get everything ready"
          running="Getting everything ready..."
          finished="Got everything ready"
        />
        <RefinementItem
          progress={generationData.data.postsFeedback.totalProgress}
          errors={generationData.data.postsFeedback.errors}
          queued="Process feedback"
          running="Processing feedback..."
          finished="Processed feedback"
        />
        <RefinementItem
          progress={generationData.data.repliesFeedback.totalProgress}
          errors={generationData.data.repliesFeedback.errors}
          queued={agentPlatform === "twitter" ? "Regenerate posts and replies" : "Regenerate posts"}
          running={agentPlatform === "twitter" ? "Regenerating posts and replies..." : "Regenerating posts..."}
          finished={agentPlatform === "twitter" ? "Regenerated posts and replies" : "Regenerated posts"}
        />
        <RefinementItem
          progress={generationData.data.optimization.totalProgress}
          errors={generationData.data.optimization.errors}
          queued="Clean up"
          running="Cleaning up..."
          finished="Cleaned up"
        />
        {error && (
          <div
            className={`border-destructive-border text-destructive bg-destructive-background mt-2 flex flex-col items-start gap-2 rounded-lg border p-3`}
          >
            <div className="flex items-center gap-2">
              <div className="text-destructive bg-destructive-background rounded-md border border-transparent">
                <AlertTriangleIcon className="size-5" />
              </div>
              <p className={`text-foreground text-sm font-medium`}>
                Failed to refine your Persona.
              </p>
            </div>
            <span className="text-muted-foreground text-sm">
              We were not able to refine your Persona, if this problem persists, contact support.
            </span>
            <div className="mt-2 ml-auto flex items-center gap-1">
              <Button variant="ghost" size="sm">
                Contact support
              </Button>
              <Button variant="outline" onClick={() => setIsRefining(false)} size="sm">
                Try again
              </Button>
            </div>
          </div>
        )}
        {generationData.status === "completed" && !error && (
          <div className="border-primary-border bg-primary-background flex items-center gap-2 rounded-lg border p-2">
            <LogoSquare className="size-9 flex-shrink-0 shadow-md" />
            <p className="text-foreground text-sm font-medium">Your Persona has been refined!</p>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              hoverArrow
              onClick={() => {
                // Clear all onboarding data when refinement is complete
                clearAllOnboardingData()
                // Navigate directly to the posts feedback section using router
                console.log('Platform:', onboarding?.platform, 'AgentId:', onboarding?.agentId)
                const targetUrl = `/build-agent/${onboarding?.agentId}/curation?step=posts`
                console.log('Navigating to:', targetUrl)
                router.push(targetUrl)
              }}
            >
              See new posts
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}

export default FeedbackRefiningLoader

const RefinementItem = ({
  progress,
  errors,
  queued,
  running,
  finished,
}: {
  progress: number
  errors: string[]
  queued: string
  running: string
  finished: string
}) => {
  const isDone = progress === 1
  const isRunning = progress !== 1 && progress !== 0
  const isPending = progress === 0
  const hasErrors = errors.length !== 0

  return (
    <div
      className={`flex w-full items-center justify-start gap-2 rounded-lg border p-1 ${isRunning ? "" : "opacity-75"}`}
    >
      {isDone && hasErrors && (
        <div className="border-destructive-border text-destructive bg-destructive-background rounded-md border p-2">
          <AlertTriangleIcon className="size-5" />
        </div>
      )}
      {isDone && !hasErrors && (
        <div className="border-primary-border text-primary bg-primary-background rounded-md border p-2">
          <CheckCircle2Icon className="size-5" />
        </div>
      )}
      {isRunning && (
        <div className="rounded-md border p-2">
          <Loader2Icon className="text-muted-foreground size-5 animate-spin" />
        </div>
      )}
      {isPending && (
        <div className="rounded-md border p-2">
          <div className="size-5 rounded-full border" />
        </div>
      )}

      <p className={`${isRunning ? "font-medium" : ""} text-sm`}>
        {progress === 1 && finished}
        {progress === 0 && queued}
        {progress !== 1 && progress !== 0 && running}
      </p>
      <span className="text-muted-foreground bg-muted mr-2 ml-auto rounded-md border px-1.5 py-0.5 text-xs">
        {(progress * 100).toFixed(0)}%
      </span>
    </div>
  )
}
