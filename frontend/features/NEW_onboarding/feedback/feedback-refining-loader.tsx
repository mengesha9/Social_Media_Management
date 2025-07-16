import { UserInfoWithOnboarding } from "@/types/user"
import useFeedback from "./feedback-provider"
import { useEffect, useRef, useState } from "react"
import { RefinementProgressObject } from "@squib/db"
import { toast } from "@/utils/toast"
import { AlertTriangleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import LogoSquare from "@/components/interface/logo/logo-square"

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
  const { setIsRefining, handleSetFormStep } = useFeedback()
  const [generationData, setGenerationData] = useState<RefinementData | null>(
    null
  )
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
      
      // Check if data has the old generation structure (with fineTuning property)
      // This means refinement hasn't started yet or data structure hasn't updated
      if ("fineTuning" in data.data) {
        // If status is still "completed", refinement hasn't started
        if (data.status === "completed") {
          // Show a loading state while waiting for refinement to start
          setGenerationData({
            status: "pending",
            data: notStartedObject,
          })
          handleRetry()
          return
        }
        // If status is "refining" but data structure is old, wait for it to update
        if (data.status === "refining") {
          setGenerationData({
            status: "refining",
            data: notStartedObject,
          })
          handleRetry()
          return
        }
      }
      
      // Data has the correct refinement structure
      retryRef.current = 0
      if (data.status === "completed") {
        setGenerationData({
          status: "completed",
          data: completedObject,
        })
        return
      }
      setGenerationData(data)
      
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
        This should only take a couple minutes. Feel free to leave this page and
        come back later.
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
          queued="Regenerate posts and replies"
          running="Regenerating posts and replies..."
          finished="Regenerated posts and replies"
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
              We were not able to refine your Persona, if this problem persists,
              contact support.
            </span>
            <div className="mt-2 ml-auto flex items-center gap-1">
              <Button variant="ghost" size="sm">
                Contact support
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsRefining(false)}
                size="sm"
              >
                Try again
              </Button>
            </div>
          </div>
        )}
        {generationData.status === "completed" && !error && (
          <div className="border-primary-border bg-primary-background flex items-center gap-2 rounded-lg border p-2">
            <LogoSquare className="size-9 flex-shrink-0 shadow-md" />
            <p className="text-foreground text-sm font-medium">
              Your Persona has been refined!
            </p>
            <Button
              variant="outline"
              size="sm"
              className="ml-auto"
              hoverArrow
              onClick={() => {
                localStorage.removeItem("feedback-form-data")
                // Navigate to the posts step to show the new refined posts
                window.location.href = "/onboarding/curation/feedback?step=posts"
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
