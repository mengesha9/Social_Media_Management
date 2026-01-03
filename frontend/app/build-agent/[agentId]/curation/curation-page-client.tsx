/* eslint-disable */
"use client"

import AnimatedHamburger from "@/components/custom/animated-hamburger"
import HoverArrow from "@/components/custom/hover-arrow"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import SquibIcon from "@/components/interface/squib-icon"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import GenerationCheckClient from "@/features/agent-onboarding/curation/generation-check-client"
import FeedbackDialogContent from "@/features/agent-onboarding/feedback/feedback-dialog-content"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import GlobalHeaderUserClient from "@/features/navigation/global-header/global-header-user-client"
import { fetchOnboardingPostsAndOrReplies } from "@/fetches/agent/getOnboardingPostsAndOrReplies"
import { trackOnboardingStep } from "@/lib/posthog-product-events"
import { initializeRedditSettingsFromOnboarding } from "@/mutations/agent/settings/initializeRedditSettingsFromOnboarding"
import startFeedbackRefinement from "@/mutations/onboarding/startFeedbackRefinement"
import { feedbackPostSchema, fullFeedbackSchema } from "@/schemas/onboarding/feedback-schemas"
import { UserInfo, UserInfoWithOnboarding } from "@/types/user"
import { toast } from "@/utils/toast"
import {
  InferSelectModel,
  onboardingTable,
  postFeedbackDisplayTable,
  ProgressData,
} from "@squib/db"
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2Icon,
  MessageSquare,
  UserIcon,
} from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import z from "zod"

interface CurationPageClientProps {
  user: UserInfo<{ withAgents: true }>
  onboarding: InferSelectModel<typeof onboardingTable>
  children: React.ReactNode
  inviteToken?: string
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
  inviteToken?: string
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
  inviteToken: undefined,
})

const stepMap = {
  posts: 0,
  review: 1,
}

function CurationFeedbackProvider({
  user,
  onboarding,
  postFeedbackDisplay,
  refreshPostsAndReplies,
  children,
  inviteToken,
}: {
  user: UserInfo
  onboarding: InferSelectModel<typeof onboardingTable>
  postFeedbackDisplay: InferSelectModel<typeof postFeedbackDisplayTable>[]
  refreshPostsAndReplies: () => void
  children: React.ReactNode
  inviteToken?: string
}) {
  const [fullFeedbackState, setFullFeedbackState] = useState<z.infer<typeof fullFeedbackSchema>>([])
  const [didValuesLoad, setDidValuesLoad] = useState(false)
  const [isAnimatingStepChange] = useState(false)
  const [formStep, setFormStep] = useState<number | null>(null)
  const [isRefining, setIsRefining] = useState(onboarding?.generationStatus === "refining")
  const [refinementCount, setRefinementCount] = useState(onboarding?.refinementCount || 0)
  const params = useSearchParams()
  // const router = useRouter()
  const step = params?.get("step")

  useEffect(() => {
    const loadFromDb = () => {
      setDidValuesLoad(false)
      const userPosts: z.infer<typeof feedbackPostSchema>[] = []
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
        }
      })
      setFullFeedbackState(userPosts)
      setDidValuesLoad(true)
    }

    loadFromDb()
  }, [postFeedbackDisplay, onboarding.agentId])

  useEffect(() => {
    if (didValuesLoad && onboarding.agentId) {
      trackOnboardingStep("curation", "started", onboarding.agentId)
    }
  }, [didValuesLoad, onboarding.agentId])

  useEffect(() => {
    // Only set initial form step based on URL
    if (formStep === null) {
      if (step) {
        const goToStep = stepMap[step as keyof typeof stepMap]
        setFormStep(goToStep !== undefined ? goToStep : 0)
      } else {
        setFormStep(0)
      }
    }
  }, [step, formStep])

  const handleSetFormStep = useCallback(
    (step: number) => {
      // Only update if the step is actually changing
      if (formStep === step) return

      // Update local state immediately for instant UI feedback
      setFormStep(step)

      const stepName = Object.keys(stepMap).find(
        (key) => stepMap[key as keyof typeof stepMap] === step,
      )
      if (stepName) {
        // Update URL silently without triggering Next.js navigation
        const params = new URLSearchParams()
        params.set("step", stepName)
        if (inviteToken) {
          params.set("invite", inviteToken)
        }
        const newUrl = `/build-agent/${onboarding.agentId}/curation?${params.toString()}`
        window.history.replaceState({ ...window.history.state }, "", newUrl)
      }
    },
    [formStep, onboarding.agentId, inviteToken],
  )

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
        inviteToken,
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

export default function CurationPageClient({
  user,
  onboarding,
  children,
  inviteToken,
}: CurationPageClientProps) {
  const [postFeedbackDisplay, setPostFeedbackDisplay] = useState<
    InferSelectModel<typeof postFeedbackDisplayTable>[] | null
  >(null)
  const [isLoadingPosts, setIsLoadingPosts] = useState(false)

  // Function to load posts and replies
  const loadPostsAndReplies = useCallback(
    async (forceRefresh = false) => {
      if (postFeedbackDisplay && !forceRefresh) {
        return
      }

      // Validate required data
      if (!onboarding?.agentId) {
        setPostFeedbackDisplay([])
        setIsLoadingPosts(false)
        return
      }

      setIsLoadingPosts(true)
      try {
        const posts = await fetchOnboardingPostsAndOrReplies("post", onboarding.agentId)

        if (posts.error) {
          setPostFeedbackDisplay([])
          return
        }

        // For LinkedIn, the posts should already be in the correct format from the database
        setPostFeedbackDisplay(posts.data || [])
      } catch (error) {
        setPostFeedbackDisplay([])
      } finally {
        setIsLoadingPosts(false)
      }
    },
    [postFeedbackDisplay, onboarding?.agentId, onboarding?.platform, user.id],
  )

  // Refresh function that can be called from context
  const refreshPostsAndReplies = () => {
    setPostFeedbackDisplay(null)
    loadPostsAndReplies(true)
  }

  // Move useEffect to top before any conditional logic
  useEffect(() => {
    // Only run if generation is completed
    if (onboarding?.generationStatus !== "completed") {
      return
    }

    // Initialize Reddit settings from onboarding data if this is a Reddit agent
    const initializeSettings = async () => {
      if ((onboarding?.platform as string) === "reddit" && onboarding?.agentId) {
        await initializeRedditSettingsFromOnboarding(onboarding.agentId)
      }
    }

    // Add a small delay to ensure database has been committed
    const timer = setTimeout(() => {
      initializeSettings()
      loadPostsAndReplies()
    }, 1000)

    return () => clearTimeout(timer)
  }, [
    onboarding?.generationStatus,
    user.id,
    onboarding?.characterId,
    onboarding?.platform,
    onboarding?.agentId,
    loadPostsAndReplies,
  ])

  // If generation is not completed, show the generation check
  if (onboarding?.generationStatus !== "completed") {
    return (
      <GenerationCheckClient user={user} onboarding={onboarding!}>
        {children}
      </GenerationCheckClient>
    )
  }

  // Show loading state while posts are being fetched
  if (isLoadingPosts || postFeedbackDisplay === null) {
    return (
      <div className="bg-accent-background flex min-h-screen items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-8">
          <AnimatedLogoOutline className="h-32 w-32" strokeWidth="12px" />
          <div className="space-y-2 text-center">
            <h2 className="text-foreground text-xl font-semibold">Loading your content</h2>
            <p className="text-muted-foreground text-sm">
              We're preparing your{" "}
              {onboarding?.platform === "linkedin" ? "posts" : "posts and replies"} for review
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full" />
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full delay-150" />
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full delay-300" />
          </div>
        </div>
      </div>
    )
  }

  // Show message if no posts were found
  if (postFeedbackDisplay.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="max-w-md text-center">
          <h2 className="mb-2 text-xl font-semibold">No content found</h2>
          <p className="text-muted-foreground mb-4">
            We couldn't find any generated posts for your agent. This might be because the
            generation process is still completing.
          </p>
          <button
            onClick={() => loadPostsAndReplies(true)}
            className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-4 py-2"
          >
            Try again
          </button>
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
      inviteToken={inviteToken}
    >
      <CurationFeedbackUI />
    </CurationFeedbackProvider>
  )
}

// Main UI Component
function CurationFeedbackUI() {
  const { didValuesLoad, isRefining, user } = useFeedback()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  if (!didValuesLoad) {
    return (
      <div className="bg-accent-background flex min-h-screen items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-8">
          <AnimatedLogoOutline className="h-32 w-32" strokeWidth="12px" />
          <div className="space-y-2 text-center">
            <h2 className="text-foreground text-xl font-semibold">Preparing your feedback form</h2>
            <p className="text-muted-foreground text-sm">
              Setting up your content review interface
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full" />
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full delay-150" />
            <div className="bg-primary h-2 w-2 animate-pulse rounded-full delay-300" />
          </div>
        </div>
      </div>
    )
  }

  // Show refinement loading screen when refining
  if (isRefining) {
    return <CurationRefinementLoader />
  }

  const SidebarContent = () => (
    <div className="flex h-full flex-col gap-2 sm:-mt-6 md:-mt-16">
      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <Link
          href="/dashboard/overview"
          onClick={() => setIsDrawerOpen(false)}
          className="group/arrow flex w-fit items-center gap-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-25" />
        </Link>

        <CurationFeedbackMenu setIsDrawerOpen={setIsDrawerOpen} />
      </div>

      <div className="flex flex-shrink-0 flex-col gap-2">
        <CurationFeedbackProgress />
      </div>
    </div>
  )

  return (
    <div className="bg-accent-background flex min-h-screen flex-col">
      {/* Desktop Global Header - Fixed at top */}
      <div className="hidden lg:flex lg:items-center lg:justify-end lg:px-8 lg:py-4">
        <div className="flex items-center gap-2">
          <DarkModeToggle />
          <GlobalHeaderUserClient user={user} />
        </div>
      </div>

      {/* Mobile Header with Drawer - Outside of flex container */}
      <div className="lg:hidden">
        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <div className="bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-between gap-4 border-b px-4 py-2 shadow-lg">
            <DrawerTrigger asChild>
              <Button variant="outline" size="icon">
                <AnimatedHamburger
                  isOpen={isDrawerOpen}
                  className="text-foreground-secondary !h-5 !w-5"
                />
              </Button>
            </DrawerTrigger>
            <div className="flex items-center gap-2">
              <DarkModeToggle />
              <GlobalHeaderUserClient user={user} />
            </div>
          </div>
          <DrawerContent className="h-[90vh] max-h-[90vh] p-5 [&>div:first-child]:hidden">
            <DrawerTitle className="sr-only">Curation Navigation</DrawerTitle>
            <SidebarContent />
          </DrawerContent>
        </Drawer>
      </div>

      {/* Main content area */}
      <div className="flex flex-grow gap-4 px-4 pb-4 lg:gap-8 lg:px-8">
        {/* Desktop Sidebar */}
        <div className="group sticky top-4 hidden max-h-[calc(100vh-2rem)] w-48 flex-shrink-0 flex-col lg:flex lg:w-72 xl:w-82">
          <SidebarContent />
        </div>

        <div className="bg-background mt-16 w-full flex-grow rounded-lg border px-4 py-3 lg:mt-0 lg:px-6 lg:py-5">
          <CurationFeedbackContent />
        </div>
      </div>
    </div>
  )
}

// Refinement Loading Screen Component
function CurationRefinementLoader() {
  const { onboarding, user } = useFeedback()
  const [refinementProgress, setRefinementProgress] = useState<ProgressData>([])
  const [isCompleted, setIsCompleted] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    const checkRefinementProgress = async () => {
      try {
        const response = await fetch(`/api/refinement/status?agentId=${onboarding.agentId}`, {
          method: "GET",
        })

        if (!response.ok) {
          // Wait longer if it fails
          timeoutRef.current = setTimeout(checkRefinementProgress, 30000)
          return
        }

        const data = await response.json()

        if (data.data && Array.isArray(data.data)) {
          setRefinementProgress(data.data)

          // Check if all steps are completed
          const allCompleted = data.data.every((section: any) =>
            section.data.every((item: any) => item.progress === 1),
          )

          if (allCompleted || data.status !== "refining") {
            window.location.reload()
            return // Stop polling
          }
        }

        // Continue polling every 10 seconds
        timeoutRef.current = setTimeout(checkRefinementProgress, 10000)
      } catch (error) {
        timeoutRef.current = setTimeout(checkRefinementProgress, 30000)
      }
    }

    checkRefinementProgress()

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [onboarding.agentId])

  const SidebarContent = () => (
    <div className="flex h-full flex-col gap-2 sm:-mt-6 md:-mt-16">
      <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        <Link
          href="/dashboard/overview"
          onClick={() => setIsDrawerOpen(false)}
          className="group/arrow flex w-fit items-center gap-2 py-2"
        >
          <HoverArrow
            className="text-muted-foreground/50 group-hover/arrow:text-muted-foreground rotate-180"
            overrideGroupName
          />
          <SquibIcon className="w-25" />
        </Link>

        <CurationFeedbackMenu setIsDrawerOpen={setIsDrawerOpen} />
      </div>

      <div className="flex flex-shrink-0 flex-col gap-2">
        <CurationFeedbackProgress />
      </div>
    </div>
  )

  return (
    <div className="bg-accent-background flex min-h-screen flex-col">
      {/* Desktop Global Header - Fixed at top */}
      <div className="hidden lg:flex lg:items-center lg:justify-end lg:px-8 lg:py-4">
        <div className="flex items-center gap-2">
          <DarkModeToggle />
          <GlobalHeaderUserClient user={user} />
        </div>
      </div>

      {/* Mobile Header with Drawer - Outside of flex container */}
      <div className="lg:hidden">
        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <div className="bg-background fixed top-0 left-0 z-10 flex w-full items-center justify-between gap-4 border-b px-4 py-2 shadow-lg">
            <DrawerTrigger asChild>
              <Button variant="outline" size="icon">
                <AnimatedHamburger
                  isOpen={isDrawerOpen}
                  className="text-foreground-secondary !h-5 !w-5"
                />
              </Button>
            </DrawerTrigger>
            <div className="flex items-center gap-2">
              <DarkModeToggle />
              <GlobalHeaderUserClient user={user} />
            </div>
          </div>
          <DrawerContent className="h-[90vh] max-h-[90vh] p-5 [&>div:first-child]:hidden">
            <DrawerTitle className="sr-only">Curation Navigation</DrawerTitle>
            <SidebarContent />
          </DrawerContent>
        </Drawer>
      </div>

      {/* Main content area */}
      <div className="flex flex-grow gap-4 px-4 pb-4 lg:gap-8 lg:px-8">
        {/* Desktop Sidebar */}
        <div className="group sticky top-4 hidden max-h-[calc(100vh-2rem)] w-48 flex-shrink-0 flex-col lg:flex lg:w-72 xl:w-82">
          <SidebarContent />
        </div>

        <div className="bg-background mt-16 w-full flex-grow rounded-lg border px-4 py-3 lg:mt-0 lg:px-6 lg:py-5">
          <div className="flex h-full flex-col items-center justify-center">
            <section className="text-center">
              <h1 className="mb-2 text-2xl font-medium">We are currently refining your Persona</h1>
              <p className="text-muted-foreground mb-8 text-sm">
                This should only take a couple minutes. Your new posts are being generated based on
                your feedback.
              </p>
              <div className="mx-auto flex max-w-lg flex-col gap-2">
                {refinementProgress.length > 0 ? (
                  refinementProgress.map((section) => {
                    const sectionProgress =
                      section.data.reduce((acc, item) => acc + item.progress, 0) /
                      section.data.length
                    const isRunning = section.data.some(
                      (item) => item.progress > 0 && item.progress < 1,
                    )
                    const isDone = section.data.every((item) => item.progress === 1)

                    return (
                      <div key={section.name} className="flex flex-col gap-1">
                        <RefinementItem
                          progress={sectionProgress}
                          isRunning={isRunning}
                          isDone={isDone}
                          text={section.label}
                        />
                        {/* Show sub-items if section is active */}
                        {isRunning && (
                          <div className="ml-8 flex flex-col gap-1">
                            {section.data.map((item) => (
                              <div
                                key={item.name}
                                className="text-muted-foreground flex items-center gap-2 text-xs"
                              >
                                {item.progress === 1 ? (
                                  <CheckCircle2Icon className="text-primary-foreground size-3" />
                                ) : item.progress > 0 ? (
                                  <Loader2Icon className="size-3 animate-spin" />
                                ) : (
                                  <div className="border-muted-foreground/30 size-3 rounded-full border" />
                                )}
                                <span>{item.label}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })
                ) : (
                  // Fallback if no progress data yet
                  <>
                    <RefinementItem
                      progress={0.1}
                      isRunning={true}
                      isDone={false}
                      text="Processing your feedback"
                    />
                    <RefinementItem
                      progress={0}
                      isRunning={false}
                      isDone={false}
                      text="Updating your Persona"
                    />
                    <RefinementItem
                      progress={0}
                      isRunning={false}
                      isDone={false}
                      text="Generating new content"
                    />
                  </>
                )}
              </div>
            </section>
          </div>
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
function CurationFeedbackMenu({ setIsDrawerOpen }: { setIsDrawerOpen?: (open: boolean) => void }) {
  const {
    didValuesLoad,
    formStep,
    handleSetFormStep,
    isRefining,
    refinementCount,
    onboarding,
    inviteToken,
  } = useFeedback()

  return (
    <nav className={`${isRefining ? "pointer-events-none opacity-50" : ""}`}>
      <ul
        className={`flex flex-col gap-2 ${didValuesLoad ? "" : "pointer-events-none opacity-50"}`}
      >
        <FormMenuItem
          isActive={isRefining ? false : formStep === 0}
          onClick={() => {
            handleSetFormStep(0)
            setIsDrawerOpen?.(false)
          }}
          label="Posts"
          description="Provide feedback on the posts generated by your character."
          icon={<MessageSquare className="size-5 lg:size-6" />}
        />
        <FormMenuItem
          isActive={isRefining ? false : formStep === 1}
          onClick={() => {
            handleSetFormStep(1)
            setIsDrawerOpen?.(false)
          }}
          label="Review"
          description="Review the feedback you have provided and apply it to your character."
          icon={<CheckCircle2Icon className="size-5 lg:size-6" />}
        />
        {refinementCount >= 2 && (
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
              <FeedbackDialogContent agentId={onboarding.agentId!} inviteToken={inviteToken} />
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
      className={`${isActive ? "bg-accent shadow-sm" : "hover:bg-accent cursor-pointer"} flex items-start gap-1.5 rounded-md border p-2 max-lg:px-3 lg:gap-2`}
    >
      <div
        className={`${isActive ? "bg-muted text-primary" : "text-foreground/85"} hidden rounded-md border p-2 lg:block`}
      >
        {icon}
      </div>

      <div className="flex flex-col">
        <h4 className={`${isActive ? "text-foreground" : "text-foreground/85"} font-medium`}>
          {label}
        </h4>
        <p
          className={`${isActive ? "text-muted-foreground" : "text-muted-foreground/85"} hidden text-sm sm:block`}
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
  // Maintain progress during refining instead of resetting to 0
  const progressPercentage = (completedStepCount / fullFeedbackState.length) * 100
  return (
    <div className={`${isRefining ? "opacity-50" : ""} mt-auto flex flex-col gap-2`}>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1">
          <h3 className="text-sm font-medium">Completion</h3>
          {isRefining && <span className="text-xs">(Refining...)</span>}
        </span>
        <span className="text-muted-foreground text-xs">{progressPercentage.toFixed(0)}%</span>
      </div>
      <Progress value={progressPercentage} />
    </div>
  )
}

// Custom Content Component
function CurationFeedbackContent() {
  const { formStep } = useFeedback()

  return (
    <>
      {formStep === 0 && <CurationFeedbackForm type="post" />}
      {formStep === 1 && <CurationFeedbackReview />}
    </>
  )
}

// Custom Form Component
function CurationFeedbackForm({ type }: { type: "post" }) {
  const { handleSetFormStep, fullFeedbackState } = useFeedback()

  const data = fullFeedbackState.filter((item) => item.type === type)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Post feedback</h2>
          <p className="text-muted-foreground text-sm">
            Please provide feedback for the posts generated by your persona. The more specific
            feedback you give the better your Persona will be.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => handleSetFormStep(1)}>
            Save & Continue
            <ChevronRightIcon className="size-4" />
          </Button>
        </div>
      </div>
      <Separator className="my-4" />
      <div className="grid gap-2 rounded-lg sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {data.map((item) => (
          <CurationFeedbackItem key={item.id} post={item} />
        ))}
      </div>
      {/* Mobile Save & Continue button at bottom */}
      <div className="mt-6 flex justify-end">
        <Button onClick={() => handleSetFormStep(1)}>
          Save & Continue
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </div>
  )
}

const CurationFeedbackItem = ({ post }: { post: z.infer<typeof feedbackPostSchema> }) => {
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
      <div className="flex flex-col">
        <div className="flex flex-col gap-2">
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
        <div className="mt-1 mb-0.5 flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground rounded border px-2 py-0.5 text-xs">
            {post.selectedAdjective}
          </span>
        </div>
      </div>
      {post.isRejected === null && (
        <div className="flex flex-col gap-1">
          <div
            className={`flex items-center ${isRejecting ? "justify-between" : "justify-end"} gap-2`}
          >
            {isRejecting && (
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
                className="flex-1"
              />
            )}
            <div className="flex items-center gap-2">
              {isRejecting ? (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setError(null)
                      setIsRejecting(false)
                      setFeedbackValue("")
                    }}
                  >
                    Cancel
                  </Button>
                  <Button variant="destructive-outline" onClick={handleSubmitRejection}>
                    Reject
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setError(null)
                      setIsRejecting(true)
                    }}
                  >
                    Reject
                  </Button>
                  <Button variant="outline-primary" onClick={handleApprove}>
                    Approve
                  </Button>
                </>
              )}
            </div>
          </div>
          {error && <p className="text-destructive mt-1 text-sm">{error}</p>}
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
  const { fullFeedbackState, handleSetFormStep, refinementCount, onboarding, inviteToken } =
    useFeedback()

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
      setIsRefiningLoading(false)
      return
    }
    window.location.reload()
  }

  const itemsAccepted = fullFeedbackState.filter((item) => item.isRejected === false)
  const itemsRejected = fullFeedbackState.filter((item) => item.isRejected === true)
  const itemsPending = fullFeedbackState.filter((item) => item.isRejected === null)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-medium">Review</h2>
          <p className="text-muted-foreground text-sm">
            Please review the feedback you have provided.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => handleSetFormStep(0)}>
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
                  <p>You must reject a post to refine the persona.</p>
                </TooltipContent>
              </Tooltip>
            ) : refinementCount >= 2 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div>
                    <Button disabled>Refine Persona</Button>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    You have reached the maximum number of refinements (2). Please complete the
                    refinement process to finalize your persona.
                  </p>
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
                <p>You must give feedback to all content before you can continue.</p>
              </TooltipContent>
            </Tooltip>
          )}
          {(refinementCount >= 2 || (itemsPending.length === 0 && itemsRejected.length === 0)) && (
            <Dialog>
              <DialogTrigger asChild>
                <Button>Complete Refinement</Button>
              </DialogTrigger>
              <DialogContent>
                <FeedbackDialogContent agentId={onboarding.agentId!} inviteToken={inviteToken} />
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
      <Separator className="my-4" />
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
