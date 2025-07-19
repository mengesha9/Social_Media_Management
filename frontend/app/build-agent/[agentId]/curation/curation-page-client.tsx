"use client"

import { UserInfo, UserInfoWithOnboarding } from "@/types/user"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState, createContext, useContext, useCallback } from "react"
import GenerationCheckClient from "@/features/agent-onboarding/curation/generation-check-client"
import { fetchDisplayPosts } from "@/actions/onboarding/fetchGeneratedPosts"
import { InferSelectModel, onboardingTable, postFeedbackDisplayTable } from "@squib/db"
import {
  feedbackPostSchema,
  feedbackReplySchema,
  fullFeedbackSchema,
} from "@/schemas/onboarding/feedback-schemas"
import z from "zod"
import { Button } from "@/components/ui/button"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  UserIcon,
  CheckCircle2Icon,
  MessageSquare,
  MessagesSquare,
  Loader2Icon,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import SquibIcon from "@/components/interface/squib-icon"
import Link from "next/link"
import HoverArrow from "@/components/custom/hover-arrow"
import SignoutButton from "@/components/custom/sign-out-button"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import startFeedbackRefinement from "@/mutations/onboarding/startFeedbackRefinement"
import { toast } from "@/utils/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import FeedbackDialogContent from "@/features/agent-onboarding/feedback/feedback-dialog-content"

interface CurationPageClientProps {
  user: UserInfo
  onboarding: InferSelectModel<typeof onboardingTable>
}

// Custom feedback context for build-agent
const FeedbackContext = createContext<{
  fullFeedbackState: z.infer<typeof fullFeedbackSchema>
  setFullFeedbackState: (state: z.infer<typeof fullFeedbackSchema>) => void
  isRefining: boolean
  setIsRefining: (isRefining: boolean) => void
  didValuesLoad: boolean
  isAnimatingStepChange: boolean
  formStep: number | null
  handleSetFormStep: (step: number) => void
  handleItemStateChange: (
    approvalState: boolean | null,
    feedback: string | null,
    id: string,
  ) => void
  user: UserInfo
  refinementCount: number
  setRefinementCount: (count: number) => void
  onboarding: InferSelectModel<typeof onboardingTable>
  refreshPostsAndReplies: () => void
}>({
  fullFeedbackState: [],
  setFullFeedbackState: () => {},
  isRefining: false,
  setIsRefining: () => {},
  didValuesLoad: false,
  isAnimatingStepChange: false,
  formStep: null,
  handleSetFormStep: () => {},
  handleItemStateChange: () => {},
  user: {} as UserInfoWithOnboarding,
  refinementCount: 0,
  setRefinementCount: () => {},
  refreshPostsAndReplies: () => {},
  onboarding: {} as InferSelectModel<typeof onboardingTable>,
})

const stepMap = {
  posts: 0,
  replies: 1,
  review: 2,
}

function CurationFeedbackProvider({
  user,
  onboarding,
  postFeedbackDisplay,
  refreshPostsAndReplies,
  children,
}: {
  user: UserInfo
  onboarding: InferSelectModel<typeof onboardingTable>
  postFeedbackDisplay: InferSelectModel<typeof postFeedbackDisplayTable>[]
  refreshPostsAndReplies: () => void
  children: React.ReactNode
}) {
  const [fullFeedbackState, setFullFeedbackState] = useState<z.infer<typeof fullFeedbackSchema>>([])
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isAnimatingStepChange, setIsAnimatingStepChange] = useState(false)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isRefining, setIsRefining] = useState(onboarding?.generationStatus === "refining")
  const [refinementCount, setRefinementCount] = useState(onboarding?.refinementCount || 0)
  const params = useSearchParams()
  const router = useRouter()
  const step = params?.get("step")

  useEffect(() => {
    const loadValuesFromLocalStorage = () => {
      setDidValuesLoad(false)
      const storedData = localStorage.getItem(`feedback-form-data-${onboarding.agentId}`)
      if (storedData) {
        try {
          const parsedData = fullFeedbackSchema.safeParse(JSON.parse(storedData))
          if (parsedData.success) {
            // check if we have new values
            if (postFeedbackDisplay.length > 0) {
              // check if any of the ids have changed
              const newIds = postFeedbackDisplay.map((post) => post.id)
              const oldIds = parsedData.data.map((post) => post.id)
              const idsChanged = !newIds.every((id, index) => id === oldIds[index])
              if (idsChanged) {
                // remove the old values from localstorage
                localStorage.removeItem(`feedback-form-data-${onboarding.agentId}`)
                loadFromDb()
                return
              }
            }
            setFullFeedbackState(parsedData.data)
            setDidValuesLoad(true)
          }
        } catch (error) {
          console.error(error)
          localStorage.removeItem(`feedback-form-data-${onboarding.agentId}`)
          loadFromDb()
        }
      } else {
        loadFromDb()
      }
    }

    const loadFromDb = () => {
      setDidValuesLoad(false)
      const userPosts: z.infer<typeof feedbackPostSchema>[] = []
      const userReplies: z.infer<typeof feedbackReplySchema>[] = []
      postFeedbackDisplay.forEach((post) => {
        if (post.type === "post") {
          userPosts.push({
            id: post.id,
            type: "post",
            post: post.post,
            thought: post.thought,
            selectedAdjective: post.selectedAdjective,
            topic: post.topic,
            isRejected: null,
            feedback: null,
          })
        } else {
          userReplies.push({
            id: post.id,
            type: "reply",
            post: post.post,
            replyingTo: post.replyingTo!,
            thought: post.thought,
            selectedAdjective: post.selectedAdjective,
            topic: post.topic,
            isRejected: null,
            feedback: null,
          })
        }
      })
      setFullFeedbackState([...userPosts, ...userReplies])
      setDidValuesLoad(true)
    }

    loadValuesFromLocalStorage()
  }, [postFeedbackDisplay, onboarding.agentId])

  useEffect(() => {
    if (step) {
      const goToStep = stepMap[step as keyof typeof stepMap]

      if (goToStep !== undefined) {
        setFormStep(goToStep)
      } else {
        if (formStep === null) {
          setFormStep(0)
        }
      }
    } else {
      setFormStep(0)
    }
  }, [step, formStep])

  const handleSetFormStep = (step: number) => {
    setIsAnimatingStepChange(true)
    setTimeout(() => {
      setFormStep(step)
      setIsAnimatingStepChange(false)
      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step,
      )
      if (stepName) {
        router.push(`/build-agent/${onboarding.agentId}/curation?step=${stepName}`)
      }
    }, 50)
  }

  const handleItemStateChange = (
    approvalState: boolean | null,
    feedback: string | null,
    id: string,
  ) => {
    const newState = fullFeedbackState.map((item) => {
      if (item.id === id) {
        return { ...item, isRejected: approvalState, feedback: feedback }
      }
      return item
    })
    // Use platform-specific local storage for curation feedback
    try {
      localStorage.setItem(`feedback-form-data-${onboarding.agentId}`, JSON.stringify(newState))
    } catch (error) {
      console.error("Error saving feedback data:", error)
    }
    setFullFeedbackState(newState)
  }

  return (
    <FeedbackContext.Provider
      value={{
        fullFeedbackState,
        setFullFeedbackState,
        isRefining,
        setIsRefining,
        didValuesLoad,
        isAnimatingStepChange,
        formStep,
        handleSetFormStep,
        handleItemStateChange,
        user,
        refinementCount,
        setRefinementCount,
        refreshPostsAndReplies,
        onboarding,
      }}
    >
      {children}
    </FeedbackContext.Provider>
  )
}

// Custom hook for the build-agent feedback context
function useFeedback() {
  const context = useContext(FeedbackContext)
  if (!context) {
    throw new Error("useFeedback must be used within a CurationFeedbackProvider")
  }
  return context
}

export default function CurationPageClient({ user, onboarding }: CurationPageClientProps) {
  const [postFeedbackDisplay, setPostFeedbackDisplay] = useState<
    InferSelectModel<typeof postFeedbackDisplayTable>[] | null
  >(null)
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)

  // Function to load posts and replies
  const loadPostsAndReplies = useCallback(
    async (forceRefresh = false) => {
      console.log(`[Curation] loadPostsAndReplies called - forceRefresh: ${forceRefresh}, characterId: ${onboarding?.characterId}`)
      
      if (postFeedbackDisplay && !forceRefresh) {
        console.log('[Curation] Skipping load - already have posts and not forcing refresh')
        return
      }

      setIsLoadingPosts(true)
      try {
        // Only fetch replies for Twitter agents, not LinkedIn agents
        const isLinkedInAgent = onboarding?.platform === "linkedin"
        console.log(`[Curation] Loading posts for ${isLinkedInAgent ? 'LinkedIn' : 'Twitter'} agent`)
        
        const fetchPromises = [
          fetchDisplayPosts("post", onboarding?.characterId || undefined),
        ]
        
        if (!isLinkedInAgent) {
          fetchPromises.push(fetchDisplayPosts("reply", onboarding?.characterId || undefined))
        }

        const results = await Promise.all(fetchPromises)
        const postsResult = results[0]
        const repliesResult = results[1] || { data: {}, error: null }

        if (!postsResult.error && !repliesResult.error) {
          console.log(`[Curation] Raw posts data:`, postsResult.data)
          console.log(`[Curation] Raw replies data:`, repliesResult.data)
          
          // Transform the data structure to match postFeedbackDisplayTable format
          const transformedPosts = Object.values(postsResult.data || {})
            .flat()
            .map((item) => ({
              id: item.id,
              userId: user.id,
              characterId: onboarding?.characterId || "",
              type: "post" as const,
              replyingTo: null,
              post: item.post,
              thought: item.thought,
              selectedAdjective: item.adjective,
              topic: item.topic,
              createdAt: new Date(),
            }))

          const transformedReplies = isLinkedInAgent 
            ? [] 
            : Object.values(repliesResult.data || {})
                .flat()
                .map((item) => ({
                  id: item.id,
                  userId: user.id,
                  characterId: onboarding?.characterId || "",
                  type: "reply" as const,
                  replyingTo: item.replyingTo || "",
                  post: item.post,
                  thought: item.thought,
                  selectedAdjective: item.adjective,
                  topic: item.topic,
                  createdAt: new Date(),
                }))

          console.log(`[Curation] Transformed posts:`, transformedPosts)
          console.log(`[Curation] Transformed replies:`, transformedReplies)

          // Check if we have any posts at all
          if (transformedPosts.length === 0) {
            console.error("[Curation] No posts found in postFeedbackDisplayTable")
            setPostFeedbackDisplay([])
            return
          }

          // Combine posts and replies (replies array will be empty for LinkedIn)
          const allPosts = [...transformedPosts, ...transformedReplies]
          console.log(`[Curation] Setting ${allPosts.length} posts/replies to display`)
          setPostFeedbackDisplay(allPosts)
          
          if (isLinkedInAgent) {
            console.log(`[Curation] Loaded ${transformedPosts.length} posts for LinkedIn agent (replies skipped)`)
          } else {
            console.log(`[Curation] Loaded ${transformedPosts.length} posts and ${transformedReplies.length} replies for Twitter agent`)
          }
        } else {
          console.error("[Curation] Failed to load posts or replies", postsResult.error, repliesResult.error)
          setPostFeedbackDisplay([])
        }
      } catch (error) {
        console.error("Error loading posts and replies:", error)
        setPostFeedbackDisplay([])
      } finally {
        setIsLoadingPosts(false)
      }
    },
    [postFeedbackDisplay, onboarding?.characterId, onboarding?.platform, user.id],
  )

  // Refresh function that can be called from context
  const refreshPostsAndReplies = () => {
    console.log('[Curation] refreshPostsAndReplies called - clearing existing posts and forcing refresh')
    setPostFeedbackDisplay(null) // Clear existing posts to force reload
    loadPostsAndReplies(true)
  }

  // Move useEffect to top before any conditional logic
  useEffect(() => {
    // Only run if generation is completed
    if (onboarding?.generationStatus !== "completed") {
      return
    }

    loadPostsAndReplies()
  }, [onboarding?.generationStatus, user.id, onboarding?.characterId, loadPostsAndReplies])

  // If generation is not completed, show the generation check
  if (onboarding?.generationStatus !== "completed") {
    return <GenerationCheckClient user={user} onboarding={onboarding!} />
  }

  // Show loading state while posts are being fetched
  if (isLoadingPosts || postFeedbackDisplay === null) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900"></div>
          <p className="text-muted-foreground">Loading your content...</p>
        </div>
      </div>
    )
  }

  return (
    <CurationFeedbackProvider
      user={user}
      onboarding={onboarding}
      postFeedbackDisplay={postFeedbackDisplay}
      refreshPostsAndReplies={refreshPostsAndReplies}
    >
      <CurationFeedbackUI />
    </CurationFeedbackProvider>
  )
}

// Main UI Component
function CurationFeedbackUI() {
  const { didValuesLoad, isRefining } = useFeedback()

  if (!didValuesLoad) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-gray-900"></div>
          <p className="text-muted-foreground">Loading your content...</p>
        </div>
      </div>
    )
  }

  // Show refinement loading screen when refining
  if (isRefining) {
    return <CurationRefinementLoader />
  }

  return (
    <div className="bg-accent-background flex min-h-screen gap-4 px-4 py-6 lg:gap-8 lg:px-8 lg:py-8">
      <div className="group sticky top-6 flex max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col gap-2 lg:top-8 lg:w-72 lg:gap-4 xl:w-82">
        <Link
          href="/dashboard/overview"
          className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-26" />
        </Link>

        <CurationFeedbackMenu />
        <CurationFeedbackProgress />

        <div className="flex gap-2">
          <SignoutButton className="flex-grow" />
          <DarkModeToggle />
        </div>
      </div>
      <div className="bg-background flex-grow rounded-lg border px-4 py-3 lg:px-6 lg:py-5">
        <CurationFeedbackContent />
      </div>
    </div>
  )
}

// Refinement Loading Screen Component
function CurationRefinementLoader() {
  const { onboarding } = useFeedback()
  const [generationProgress, setGenerationProgress] = useState(0.15)

  useEffect(() => {
    let interval: NodeJS.Timeout

    const incrementProgress = () => {
      setGenerationProgress((currentProgress) => {
        // Stop incrementing if we've reached 88% or higher
        if (currentProgress >= 0.88) {
          return currentProgress
        }

        // Random increment between 3-8%
        const increment = (Math.random() * 5 + 3) / 100 // 3-8% as decimal
        const newProgress = Math.min(currentProgress + increment, 0.88)
        return newProgress
      })
    }

    // Set up interval with random timing between 1-10 seconds
    const setRandomInterval = () => {
      const randomDelay = Math.random() * 1000 + 6000 // 1-10 seconds in milliseconds
      interval = setTimeout(() => {
        incrementProgress()
        setRandomInterval() // Schedule next increment
      }, randomDelay)
    }

    setRandomInterval()

    return () => {
      if (interval) {
        clearTimeout(interval)
      }
    }
  }, [])

  return (
    <div className="bg-accent-background flex min-h-screen gap-4 px-4 py-6 lg:gap-8 lg:px-8 lg:py-8">
      <div className="group sticky top-6 flex max-h-[calc(100vh-4rem)] w-48 flex-shrink-0 flex-col gap-2 lg:top-8 lg:w-72 lg:gap-4 xl:w-82">
        <Link href="/" className="group/arrow -ml-6.5 flex w-fit items-center gap-2 px-2 py-2">
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-26" />
        </Link>

        <CurationFeedbackMenu />
        <CurationFeedbackProgress />

        <div className="flex gap-2">
          <SignoutButton className="flex-grow" />
          <DarkModeToggle />
        </div>
      </div>
      <div className="bg-background flex-grow rounded-lg border px-4 py-3 lg:px-6 lg:py-5">
        <div className="flex h-full flex-col items-center justify-center">
          <section className="text-center">
            <h1 className="mb-2 text-2xl font-medium">We are currently refining your Persona</h1>
            <p className="text-muted-foreground mb-8 text-sm">
              This should only take a couple minutes. Your new {onboarding.platform === "linkedin" ? "posts" : "posts and replies"} are being generated
              based on your feedback.
            </p>
            <div className="mx-auto flex max-w-lg flex-col gap-2">
              <RefinementItem
                progress={1}
                isRunning={false}
                isDone={true}
                text="Processing your feedback"
              />
              <RefinementItem
                progress={generationProgress}
                isRunning={true}
                isDone={false}
                text={onboarding.platform === "linkedin" ? "Generating new posts..." : "Generating new posts and replies..."}
              />
              <RefinementItem
                progress={0}
                isRunning={false}
                isDone={false}
                text="Updating your Persona"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

// Refinement Item Component
function RefinementItem({
  progress,
  isRunning,
  isDone,
  text,
}: {
  progress: number
  isRunning: boolean
  isDone: boolean
  text: string
}) {
  return (
    <div
      className={`flex w-full items-center justify-start gap-2 rounded-lg border p-1 ${isRunning ? "" : "opacity-75"}`}
    >
      {isDone && (
        <div className="bg-primary-background border-primary-border rounded-md border p-2">
          <CheckCircle2Icon className="text-primary-foreground size-5" />
        </div>
      )}
      {isRunning && (
        <div className="rounded-md border p-2">
          <Loader2Icon className="text-muted-foreground size-5 animate-spin" />
        </div>
      )}
      {!isDone && !isRunning && (
        <div className="rounded-md border p-2">
          <div className="size-5 rounded-full border" />
        </div>
      )}

      <p className={`${isRunning ? "font-medium" : ""} text-sm`}>{text}</p>
      <span className="text-muted-foreground bg-muted mr-2 ml-auto rounded-md border px-1.5 py-0.5 text-xs">
        {(progress * 100).toFixed(0)}%
      </span>
    </div>
  )
}

// Custom Menu Component
function CurationFeedbackMenu() {
  const { didValuesLoad, formStep, handleSetFormStep, isRefining, refinementCount, onboarding } =
    useFeedback()

  // Don't show replies step for LinkedIn agents
  const showRepliesStep = onboarding?.platform === "twitter"

  return (
    <nav className={`${isRefining ? "pointer-events-none opacity-50" : ""}`}>
      <ul
        className={`flex flex-col gap-2 transition-opacity duration-100 ${didValuesLoad ? "" : "pointer-events-none opacity-50"}`}
      >
        <FormMenuItem
          isActive={isRefining ? false : formStep === 0}
          onClick={() => handleSetFormStep(0)}
          label="Posts"
          description="Provide feedback on the posts generated by your character."
          icon={<MessageSquare className="size-5 lg:size-6" />}
        />
        {showRepliesStep && (
          <FormMenuItem
            isActive={isRefining ? false : formStep === 1}
            onClick={() => handleSetFormStep(1)}
            label="Replies"
            description="Provide feedback on the replies generated by your character."
            icon={<MessagesSquare className="size-5 lg:size-6" />}
          />
        )}
        <FormMenuItem
          isActive={isRefining ? false : formStep === (showRepliesStep ? 2 : 1)}
          onClick={() => handleSetFormStep(showRepliesStep ? 2 : 1)}
          label="Review"
          description="Review the feedback you have provided and apply it to your character."
          icon={<CheckCircle2Icon className="size-5 lg:size-6" />}
        />
        {refinementCount > 0 && (
          <Dialog>
            <DialogTrigger asChild>
              <li
                className={`hover:bg-accent flex cursor-pointer items-start gap-1.5 rounded-md border p-2 transition-colors duration-100 max-lg:px-3 lg:gap-2`}
              >
                <div
                  className={`text-primary/85 rounded-md border p-2 transition-colors duration-100 max-lg:hidden`}
                >
                  <CheckCircle2Icon className="size-5 lg:size-6" />
                </div>

                <div className="flex flex-col">
                  <h4 className={`text-foreground/85 font-medium transition-colors duration-100`}>
                    Complete Refinement
                  </h4>
                  <p className={`text-muted-foreground/85 text-sm transition-colors duration-100`}>
                    Complete the refinement process and move to the final step.
                  </p>
                </div>
              </li>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <FeedbackDialogContent agentId={onboarding.agentId!} />
            </DialogContent>
          </Dialog>
        )}
      </ul>
    </nav>
  )
}

const FormMenuItem = ({
  onClick,
  label,
  description,
  icon,
  isActive,
}: {
  onClick: () => void
  label: string
  description: string
  icon: React.ReactNode
  isActive: boolean
}) => {
  return (
    <li
      onClick={isActive ? undefined : onClick}
      className={`${isActive ? "bg-accent shadow-sm" : "hover:bg-accent cursor-pointer"} flex items-start gap-1.5 rounded-md border p-2 transition-colors duration-100 max-lg:px-3 lg:gap-2`}
    >
      <div
        className={`${isActive ? "bg-muted text-primary" : "text-foreground/85"} rounded-md border p-2 transition-colors duration-100 max-lg:hidden`}
      >
        {icon}
      </div>

      <div className="flex flex-col">
        <h4
          className={`${isActive ? "text-foreground" : "text-foreground/85"} font-medium transition-colors duration-100`}
        >
          {label}
        </h4>
        <p
          className={`${isActive ? "text-muted-foreground" : "text-muted-foreground/85"} text-sm transition-colors duration-100`}
        >
          {description}
        </p>
      </div>
    </li>
  )
}

// Custom Progress Component
function CurationFeedbackProgress() {
  const { fullFeedbackState, isRefining } = useFeedback()
  const completedStepCount = fullFeedbackState.reduce((acc, curr) => {
    if (curr.isRejected !== null) {
      return acc + 1
    }
    return acc
  }, 0)
  const progressPercentage = isRefining ? 0 : (completedStepCount / fullFeedbackState.length) * 100
  return (
    <div className={`${isRefining ? "opacity-50" : ""} mt-auto flex flex-col gap-2`}>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1">
          <h3 className="text-sm font-medium">Completion</h3>
        </span>
        <span className="text-muted-foreground text-xs">{progressPercentage.toFixed(0)}%</span>
      </div>
      <Progress value={progressPercentage} />
    </div>
  )
}

// Custom Content Component
function CurationFeedbackContent() {
  const { formStep, onboarding } = useFeedback()

  // Don't show replies step for LinkedIn agents
  const showRepliesStep = onboarding?.platform === "twitter"

  return (
    <>
      {formStep === 0 && <CurationFeedbackForm type="post" />}
      {showRepliesStep && formStep === 1 && <CurationFeedbackForm type="reply" />}
      {formStep === (showRepliesStep ? 2 : 1) && <CurationFeedbackReview />}
    </>
  )
}

// Custom Form Component
function CurationFeedbackForm({ type }: { type: "post" | "reply" }) {
  const { handleSetFormStep, fullFeedbackState } = useFeedback()

  const data = fullFeedbackState.filter((item) => item.type === type)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">{type === "post" ? "Post" : "Reply"} feedback</h2>
          <p className="text-muted-foreground text-sm">
            Please provide feedback for the
            {type === "post" ? " posts " : " replies "}generated by your persona. The more specific
            feedback you give the better your Persona will be.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {type === "reply" && (
            <Button variant="outline" onClick={() => handleSetFormStep(0)}>
              <ChevronLeftIcon className="size-4" />
              Back
            </Button>
          )}
          <Button onClick={() => handleSetFormStep(type === "post" ? 1 : 2)}>
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />
      <div className="grid gap-2 rounded-lg md:grid-cols-1 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3">
        {data.map((item) => (
          <CurationFeedbackItem key={item.id} post={item} />
        ))}
      </div>
    </div>
  )
}

const CurationFeedbackItem = ({
  post,
}: {
  post: z.infer<typeof feedbackPostSchema> | z.infer<typeof feedbackReplySchema>
}) => {
  const { handleItemStateChange } = useFeedback()
  const [isRejecting, setIsRejecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedbackValue, setFeedbackValue] = useState("")

  const handleApprove = () => {
    setError(null)
    handleItemStateChange(false, null, post.id)
  }

  const handleSubmitRejection = () => {
    if (feedbackValue.trim().length === 0) {
      setError("Please provide feedback")
      return
    }
    setError(null)
    setIsRejecting(false)
    handleItemStateChange(true, feedbackValue, post.id)
  }

  const handleResetRejectionState = () => {
    setIsRejecting(false)
    setError(null)
    setFeedbackValue("")
    handleItemStateChange(null, null, post.id)
  }

  return (
    <div
      className={`flex flex-col justify-between rounded-lg border p-2 shadow-xs transition-colors duration-100 ${
        post.isRejected === null ? "bg-background-elevated" : "bg-background"
      }`}
    >
      <div className="mb-4 flex flex-col">
        <div className="flex flex-col gap-2">
          {post.type === "reply" && (
            <div className="bg-background text-muted-foreground flex flex-col gap-2 rounded-md border px-2 py-2 text-sm text-[15px] sm:px-3">
              <div className="flex items-center gap-2">
                <div className="bg-accent text-muted-foreground rounded-full p-1">
                  <UserIcon className="h-4 w-4" />
                </div>
                <p className="text-[15px] font-medium">Other user</p>
              </div>
              <p className="whitespace-pre-wrap">{post.replyingTo?.replace(/\\n/g, "\n")}</p>
            </div>
          )}
          <div
            className={`bg-background flex flex-col gap-2 rounded-md border px-2 py-2 text-sm text-[15px] sm:px-3`}
          >
            <div className="flex items-center gap-2">
              <div className="bg-accent text-muted-foreground rounded-full p-1">
                <UserIcon className="h-4 w-4" />
              </div>
              <p className="text-[15px] font-medium">You</p>
            </div>
            <p className="whitespace-pre-wrap">{post.post.replace(/\\n/g, "\n")}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground rounded border px-2 py-0.5 text-xs">
            {post.selectedAdjective}
          </span>
        </div>
        <p className="text-muted-foreground mt-1 text-sm leading-tight whitespace-pre-wrap">
          {post.thought}
        </p>
      </div>
      {post.isRejected === null && (
        <div className="flex flex-col gap-2">
          <Input
            value={feedbackValue}
            onChange={(e) => setFeedbackValue(e.target.value)}
            maxLength={500}
            placeholder="Enter feedback"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                handleSubmitRejection()
              }
            }}
            className={`w-full ${isRejecting ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1.5 opacity-0"} transition-all duration-75`}
          />
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setError(null)
                setIsRejecting(!isRejecting)
              }}
            >
              {isRejecting ? "Cancel" : "Reject"}
            </Button>
            <Button
              variant={isRejecting ? "destructive-outline" : "outline-primary"}
              onClick={isRejecting ? handleSubmitRejection : handleApprove}
            >
              {isRejecting ? "Reject" : "Approve"}
            </Button>
          </div>
        </div>
      )}
      {post.isRejected === true && (
        <div className="bg-destructive-background border-destructive-border flex items-center justify-between gap-2 rounded-sm border px-2 py-1">
          <div className="flex flex-col">
            <p className="text-destructive-foreground text-sm font-medium">
              This post was rejected
            </p>
            <p className="text-muted-foreground text-sm">{post.feedback}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleResetRejectionState}>
            Cancel
          </Button>
        </div>
      )}
      {post.isRejected === false && (
        <div className="bg-success-background border-success-border flex items-center justify-between gap-2 rounded-sm border px-2 py-1">
          <div className="flex flex-col">
            <p className="text-success-foreground text-sm font-medium">This post was approved</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleResetRejectionState}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}

// Custom Review Component
function CurationFeedbackReview() {
  const [isRefiningLoading, setIsRefiningLoading] = useState(false)
  const {
    fullFeedbackState,
    setIsRefining,
    handleSetFormStep,
    refinementCount,
    refreshPostsAndReplies,
    onboarding,
  } = useFeedback()

  const handleBeginRefining = async () => {
    setIsRefiningLoading(true)

    const validateFullFeedbackState = fullFeedbackSchema.safeParse(fullFeedbackState)
    if (!validateFullFeedbackState.success) {
      toast({
        title: "Error",
        description: "Invalid feedback state",
      })
      setIsRefiningLoading(false)
      return
    }

    // Set refining state immediately to show loading screen
    setIsRefining(true)
    setIsRefiningLoading(false)

    const { error } = await startFeedbackRefinement(
      validateFullFeedbackState.data,
      onboarding.agentId!,
    )
    if (error) {
      toast({
        title: "Error",
        description: "Failed to start feedback refinement",
        variant: "destructive",
      })
      // Reset refining state on error
      setIsRefining(false)
    } else {
      // Wait a moment for the backend to complete the generation and storage
              setTimeout(() => {
          console.log('[Curation] Refreshing posts after refinement...')
          // Clear localStorage to ensure new posts are displayed
          localStorage.removeItem(`feedback-form-data-${onboarding.agentId}`)
          refreshPostsAndReplies()
          setIsRefining(false)
          toast({
            title: "Success",
            description: onboarding.platform === "linkedin" 
              ? "Feedback refinement completed! New posts have been generated."
              : "Feedback refinement completed! New posts and replies have been generated.",
            variant: "success",
          })
        }, 15000) // Wait 15 seconds for the backend to finish completely
    }
  }

  const itemsAccepted = fullFeedbackState.filter((item) => item.isRejected === false)
  const itemsRejected = fullFeedbackState.filter((item) => item.isRejected === true)
  const itemsPending = fullFeedbackState.filter((item) => item.isRejected === null)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Review</h2>
          <p className="text-muted-foreground text-sm">
            Please review the feedback you have provided.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => handleSetFormStep(onboarding?.platform === "twitter" ? 1 : 0)}
          >
            <ChevronLeftIcon className="size-4" />
            Back
          </Button>
          {itemsPending.length === 0 ? (
            itemsRejected.length === 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button disabled>Refine Persona</Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>You must reject a post or reply to refine the persona.</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Button onClick={handleBeginRefining} loading={isRefiningLoading}>
                Refine Persona
              </Button>
            )
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <div>
                  <Button disabled>Refine Persona</Button>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>You must give feedback to all items before you can continue.</p>
              </TooltipContent>
            </Tooltip>
          )}
          {(refinementCount > 4 || (itemsPending.length === 0 && itemsRejected.length <= 4)) && (
            <Dialog>
              <DialogTrigger asChild>
                <Button>Complete Refinement</Button>
              </DialogTrigger>
              <DialogContent>
                <FeedbackDialogContent agentId={onboarding.agentId!} />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
      <Separator className="my-4" />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsAccepted.length}</p>
              <div className="flex items-center gap-2">
                <CheckCircle2Icon className="size-4" />
                <p className="text-muted-foreground text-sm">Accepted</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsAccepted.map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsRejected.length}</p>
              <div className="flex items-center gap-2">
                <CheckCircle2Icon className="size-4" />
                <p className="text-muted-foreground text-sm">Rejected</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsRejected.map((item) => (
                <div key={item.id} className="flex flex-col gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                  {item.feedback && <p className="text-foreground text-[13px]">{item.feedback}</p>}
                </div>
              ))}
            </div>
          </div>
          <div className="h-fit rounded-lg border p-2">
            <div className="flex flex-col gap-3 rounded-md border p-3">
              <p className="text-2xl font-bold">{itemsPending.length}</p>
              <div className="flex items-center gap-2">
                <CheckCircle2Icon className="size-4" />
                <p className="text-muted-foreground text-sm">Pending</p>
              </div>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {itemsPending.map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-md border p-2">
                  <p className="text-muted-foreground text-[13px]">{item.post}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
