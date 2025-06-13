"use client"
import Logo from "@/components/interface/logo"
import {
  AGENT_API_GENERATE_POSTS_URL,
  AGENT_API_GENERATE_REPLIES_URL,
} from "@/constants/api"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
import DarkModeToggle from "@/features/navigation/dark-mode-toggle"
import {
  CalendarIcon,
  CheckIcon,
  MessageCircleIcon,
  PencilIcon,
  MenuIcon,
} from "lucide-react"
import React, { SetStateAction, useEffect, useState } from "react"
import { z } from "zod"
import PostForm from "./posts/post-form"
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

const generatedPostSchema = z.record(
  z.string(),
  z.array(
    z.object({
      adjective: z.string(),
      topic: z.string(),
      style: z.object({
        post: z.array(z.string()),
        all: z.array(z.string()),
      }),
      post: z.string(),
      thought: z.string(),
      id: z.string(),
      approved: z.boolean().nullable(),
      feedback: z.string().nullable(),
    })
  )
)

const generatedReplySchema = z.record(
  z.string(),
  z.array(
    z.object({
      adjective: z.string(),
      topic: z.string(),
      style: z.object({
        post: z.array(z.string()),
        all: z.array(z.string()),
      }),
      replyingTo: z.string(),
      post: z.string(),
      thought: z.string(),
      id: z.string(),
      approved: z.boolean().nullable(),
      feedback: z.string().nullable(),
    })
  )
)

export type GeneratedPosts = {
  [key: string]: {
    adjective: string
    topic: string
    style: {
      post: string[]
      all: string[]
    }
    post: string
    thought: string
    id: string
    approved: boolean | null
    feedback: string | null
  }[]
}

export type GeneratedReplies = {
  [key: string]: {
    adjective: string
    topic: string
    style: {
      post: string[]
      all: string[]
    }
    replyingTo: string
    post: string
    thought: string
    id: string
    approved: boolean | null
    feedback: string | null
  }[]
}

export default function CurationClient() {
  const [currentView, setCurrentView] = useState<
    "posts" | "replies" | "schedule"
  >("posts")
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  // const [completedSteps, setCompletedSteps] = useState({
  //   posts: false,
  //   replies: false,
  //   schedule: false,
  // })

  const [completedSteps, setCompletedSteps] = useState({
    posts: true,
    replies: true,
    schedule: true,
  })
  const [postWithFeedback, setPostWithFeedback] = useState<
    GeneratedPosts | "loading" | "error"
  >("loading")
  const [replyWithFeedback, setReplyWithFeedback] = useState<
    GeneratedReplies | "loading" | "error"
  >("loading")

  useEffect(() => {
    const tryPostsWithLocalStorage = async () => {
      const posts = localStorage.getItem("generated-posts")
      if (!posts) {
        await getPosts()
        return
      }
      try {
        const storageParsed = JSON.parse(posts) as GeneratedPosts
        const parsedPosts = generatedPostSchema.safeParse(storageParsed)
        if (parsedPosts.success) {
          const isCompleted = Object.values(parsedPosts.data).every((post) =>
            post.every((p) => p.approved !== null)
          )
          setCompletedSteps((prev) => ({
            ...prev,
            posts: isCompleted,
          }))
          setPostWithFeedback(parsedPosts.data as GeneratedPosts)
        } else {
          console.error(parsedPosts.error)
          await getPosts()
        }
      } catch (error) {
        console.error(error)
        await getPosts()
      }
    }
    const getPosts = async () => {
      try {
        const response = await fetchWithAuthClient(
          AGENT_API_GENERATE_POSTS_URL,
          {
            method: "POST",
          }
        )
        if (!response.ok) {
          console.error(response)
          setPostWithFeedback("error")
          return
        }
        const data = await response.json()
        localStorage.setItem("generated-posts", JSON.stringify(data.posts))
        setPostWithFeedback(data.posts as GeneratedPosts)
        console.log(data.posts)
      } catch (error) {
        console.error(error)
        setPostWithFeedback("error")
      }
    }
    const tryRepliesWithLocalStorage = async () => {
      const replies = localStorage.getItem("generated-replies")
      if (!replies) {
        await getReplies()
        return
      }
      try {
        const storageParsed = JSON.parse(replies) as GeneratedReplies
        const parsedReplies = generatedReplySchema.safeParse(storageParsed)
        if (parsedReplies.success) {
          const isCompleted = Object.values(parsedReplies.data).every((reply) =>
            reply.every((r) => r.approved !== null)
          )
          setCompletedSteps((prev) => ({
            ...prev,
            replies: isCompleted,
          }))
          setReplyWithFeedback(parsedReplies.data as GeneratedReplies)
        } else {
          console.error(parsedReplies.error)
          await getReplies()
        }
      } catch (error) {
        console.error(error)
        await getPosts()
      }
    }
    const getReplies = async () => {
      try {
        const response = await fetchWithAuthClient(
          AGENT_API_GENERATE_REPLIES_URL,
          {
            method: "POST",
          }
        )
        if (!response.ok) {
          console.error(response)
          setReplyWithFeedback("error")
          return
        }
        const data = await response.json()
        localStorage.setItem("generated-replies", JSON.stringify(data.replies))
        setReplyWithFeedback(data.replies as GeneratedReplies)
        console.log(data.replies)
      } catch (error) {
        console.error(error)
        setReplyWithFeedback("error")
      }
    }
    tryPostsWithLocalStorage()
    tryRepliesWithLocalStorage()
  }, [])

  const handleViewChange = (view: "posts" | "replies" | "schedule") => {
    setIsAnimatingOut(true)
    setTimeout(() => {
      setCurrentView(view)
      setIsAnimatingOut(false)
    }, 50)
  }

  const handleChangePostFeedback = (
    postFeedback: SetStateAction<GeneratedPosts | "loading" | "error">
  ) => {
    const newValue =
      typeof postFeedback === "function"
        ? postFeedback(postWithFeedback)
        : postFeedback
    setPostWithFeedback(newValue)
    if (newValue !== "loading" && newValue !== "error") {
      localStorage.setItem("generated-posts", JSON.stringify(newValue))
    }
  }

  const handleChangeReplyFeedback = (
    replyFeedback: SetStateAction<GeneratedReplies | "loading" | "error">
  ) => {
    const newValue =
      typeof replyFeedback === "function"
        ? replyFeedback(replyWithFeedback)
        : replyFeedback
    setReplyWithFeedback(newValue)
    if (newValue !== "loading" && newValue !== "error") {
      localStorage.setItem("generated-replies", JSON.stringify(newValue))
    }
  }

  return (
    <div className="bg-accent-background min-h-screen">
      {/* Header */}
      <div className="bg-background border-b px-4 py-3 lg:hidden">
        <div className="flex items-center justify-between">
          <Logo href="/" />
          <div className="flex items-center gap-3">
            <Drawer>
              <DrawerTrigger asChild>
                <button className="flex items-center justify-center rounded-md border p-2">
                  <MenuIcon className="h-5 w-5" />
                </button>
              </DrawerTrigger>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>Navigation</DrawerTitle>
                </DrawerHeader>
                <div className="p-4">
                  <CurationMenuItems
                    completedSteps={completedSteps}
                    currentView={currentView}
                    setCurrentView={handleViewChange}
                  />
                </div>
                <div className="flex flex-row gap-4 p-4">
                  <DarkModeToggle />
                  <SignOutPendingAccess />
                </div>
              </DrawerContent>
            </Drawer>
          </div>
        </div>
      </div>

      {/* Mobile Progress Indicator */}
      <div className="bg-background border-b px-4 py-3 lg:hidden">
        <div className="mb-3">
          <h2 className="text-lg font-medium">Curation</h2>
          <p className="text-muted-foreground text-sm">
            Review and fine tune the way your agent will post and reply to
            content.
          </p>
        </div>
        <HorizontalProgressIndicator
          completedSteps={completedSteps}
          currentView={currentView}
          setCurrentView={handleViewChange}
        />
      </div>

      {/* Main Layout */}
      <div className="flex h-fit min-h-screen flex-col px-4 py-6 lg:flex-row lg:px-8">
        {/* Desktop Sidebar */}
        <div className="hidden w-72 flex-shrink-0 pr-4 lg:block lg:w-96 lg:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-6 lg:gap-12">
                <Logo href="/" />
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-medium">Curation</h2>
                  <p className="text-muted-foreground text-sm">
                    Review and fine tune the way your agent will post and reply
                    to content.
                  </p>
                </div>
              </div>
              <CurationMenuItems
                completedSteps={completedSteps}
                currentView={currentView}
                setCurrentView={handleViewChange}
              />
              <SignOutPendingAccess />
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="bg-background flex flex-grow flex-col rounded-md border p-4 lg:p-6">
          {currentView === "posts" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <PostForm
                type="post"
                setCompletedSteps={setCompletedSteps}
                postWithFeedback={postWithFeedback}
                setPostWithFeedback={handleChangePostFeedback}
                isPostCompleted={completedSteps.posts}
              />
            </div>
          )}
          {currentView === "replies" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <PostForm
                type="reply"
                setCompletedSteps={setCompletedSteps}
                postWithFeedback={replyWithFeedback}
                // @ts-ignore -- theres def some ts magic we could do here, but im not gonna - bruh @Dom
                setPostWithFeedback={handleChangeReplyFeedback}
                isPostCompleted={completedSteps.replies}
              />
            </div>
          )}
          {currentView === "schedule" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <DemoRegistrationForm link={"team/squib/curation2"} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

interface CurationMenuItemsProps {
  currentView: "posts" | "replies" | "schedule"
  setCurrentView: (view: "posts" | "replies" | "schedule") => void
  completedSteps: {
    posts: boolean
    replies: boolean
    schedule: boolean
  }
}

const CurationMenuItems = ({
  currentView,
  setCurrentView,
  completedSteps,
}: CurationMenuItemsProps) => {
  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        className={`${currentView === "posts" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer"} animate-content-up-1 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "posts") {
            return
          }
          setCurrentView("posts")
        }}
      >
        <div
          className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "posts" ? "shadow-xs" : "shadow-none"} `}
        >
          <PencilIcon className="h-4 w-4 lg:h-5 lg:w-5" />
        </div>
        <div className="flex flex-col text-left">
          <h3 className="font-medium">Posts</h3>
          <p className="text-muted-foreground text-sm">
            Fine tune the way your agent posts.
          </p>
        </div>
        <div
          className={`${completedSteps.posts ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.posts}
        className={`${currentView === "replies" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none disabled:opacity-50"} group animate-content-up-2 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "replies") {
            return
          }
          setCurrentView("replies")
        }}
      >
        <div
          className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "replies" ? "shadow-xs" : "shadow-none"}`}
        >
          <MessageCircleIcon className="h-4 w-4 lg:h-5 lg:w-5" />
        </div>
        <div className="flex flex-col text-left">
          <h3 className="font-medium">Replies</h3>
          <p className="text-muted-foreground text-sm">
            Fine tune the way your agent replies.
          </p>
        </div>
        <div
          className={`${completedSteps.replies ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
          </div>
        </div>
      </button>
      <button
        type="button"
        disabled={!completedSteps.replies || !completedSteps.posts}
        className={`${currentView === "schedule" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none disabled:opacity-50"} group animate-content-up-3 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "schedule") {
            return
          }
          setCurrentView("schedule")
        }}
      >
        <div
          className={`bg-background flex items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "schedule" ? "shadow-xs" : "shadow-none"} `}
        >
          <CalendarIcon className="h-4 w-4 lg:h-5 lg:w-5" />
        </div>
        <div className="flex flex-col text-left">
          <h3 className="font-medium">Schedule</h3>
          <p className="text-muted-foreground text-sm">
            Schedule your second curation.
          </p>
        </div>
        <div
          className={`${completedSteps.schedule ? "opacity-100" : "opacity-0"} ml-auto flex flex-shrink-0 items-center justify-center transition-opacity duration-150`}
        >
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-3 w-3 lg:h-4 lg:w-4" />
          </div>
        </div>
      </button>
    </div>
  )
}

const HorizontalProgressIndicator = ({
  currentView,
  setCurrentView,
  completedSteps,
}: CurationMenuItemsProps) => {
  const steps = [
    {
      key: "posts" as const,
      icon: PencilIcon,
      title: "Posts",
    },
    {
      key: "replies" as const,
      icon: MessageCircleIcon,
      title: "Replies",
    },
    {
      key: "schedule" as const,
      icon: CalendarIcon,
      title: "Schedule",
    },
  ]

  return (
    <div className="xs:gap-2 flex items-center justify-between gap-1">
      {steps.map((step, index) => {
        const Icon = step.icon
        const isActive = currentView === step.key
        const isCompleted = completedSteps[step.key]
        const isDisabled =
          (step.key === "replies" && !completedSteps.posts) ||
          (step.key === "schedule" &&
            (!completedSteps.posts || !completedSteps.replies))

        return (
          <React.Fragment key={step.key}>
            <button
              type="button"
              disabled={isDisabled}
              className={`${
                isActive
                  ? "bg-accent shadow-xs"
                  : "hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
              } xs:gap-2 xs:p-3 flex flex-1 items-center justify-center gap-1 rounded-md border p-2 transition-all duration-50`}
              onClick={() => {
                if (isActive || isDisabled) return
                setCurrentView(step.key)
              }}
            >
              <div
                className={`${
                  isActive ? "shadow-xs" : "shadow-none"
                } bg-background xs:p-2 flex items-center justify-center rounded-md border p-1.5`}
              >
                <Icon className="xs:h-4 xs:w-4 h-3.5 w-3.5" />
              </div>
              <span className="xs:text-sm hidden text-xs font-medium sm:block">
                {step.title}
              </span>
              {isCompleted && (
                <div className="bg-success-background border-success-border rounded-full border p-0.5">
                  <CheckIcon className="text-success xs:h-3 xs:w-3 h-2.5 w-2.5" />
                </div>
              )}
            </button>
            {index < steps.length - 1 && (
              <div className="bg-border xs:w-4 h-px w-2 flex-shrink-0" />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}
