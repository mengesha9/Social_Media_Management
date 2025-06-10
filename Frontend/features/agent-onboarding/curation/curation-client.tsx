"use client"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import Logo from "@/components/interface/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import SignOutPendingAccess from "@/features/accounts/pending-access/sign-out-pending-access"
import { DemoRegistrationForm } from "@/features/onboarding/content-steps/demo-registration-form"
import { UserInfo } from "@/types/user"
import { generateExamplePosts } from "@/utils/character/generateExamplePosts"
import { charactersTable } from "@squib/db"
import {
  CalendarIcon,
  CheckIcon,
  MessageCircleIcon,
  PencilIcon,
  RefreshCcw,
  XIcon,
} from "lucide-react"
import React, { Dispatch, SetStateAction, useRef, useState } from "react"

type Character = typeof charactersTable.$inferSelect

export default function CurationClient({
  user,
  character,
}: {
  user: UserInfo
  character: Character | null
}) {
  const [currentView, setCurrentView] = useState<
    "posts" | "replies" | "schedule"
  >("posts")
  const [isAnimatingOut, setIsAnimatingOut] = useState(false)
  const [completedSteps, setCompletedSteps] = useState({
    posts: false,
    replies: false,
    schedule: false,
  })

  const handleViewChange = (view: "posts" | "replies" | "schedule") => {
    setIsAnimatingOut(true)
    setTimeout(() => {
      setCurrentView(view)
      setIsAnimatingOut(false)
    }, 50)
  }

  // Generate posts from character data
  const posts = generateExamplePosts(character)

  return (
    <div className="bg-accent-background flex h-fit flex-col">
      <div className="flex h-fit min-h-screen px-4 py-6 lg:px-8">
        <div className="w-72 flex-shrink-0 pr-4 lg:w-96 lg:pr-6">
          <div className="sticky top-6 h-fit">
            <div className="flex flex-1 flex-col gap-6">
              <div className="flex flex-col gap-6 lg:gap-12">
                <Logo href="/" />
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-medium">Curation</h2>
                  <p className="text-muted-foreground text-sm">
                    Let&apos;s create your first curation.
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
        <div className="bg-background flex flex-grow flex-col rounded-md border p-4 lg:p-6">
          {currentView === "posts" && (
            <div
              className={`${isAnimatingOut ? "animate-fade-out" : "animate-fade-in"}`}
            >
              <PostsCuration
                user={user}
                setCompletedSteps={setCompletedSteps}
                completedSteps={completedSteps}
                posts={posts}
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
        className={`${currentView === "replies" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer"} animate-content-up-1 flex items-start gap-2 rounded-md border p-2 transition-all duration-50 lg:gap-4 lg:p-3`}
        onClick={() => {
          if (currentView === "replies") {
            return
          }
          setCurrentView("replies")
        }}
      >
        <div
          className={`bg-background flex flex-shrink-0 items-center justify-center rounded-md border p-2 lg:p-2.5 ${currentView === "replies" ? "shadow-xs" : "shadow-none"} `}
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
        className={`${currentView === "schedule" ? "bg-accent cursor-default shadow-xs" : "hover:bg-accent cursor-pointer disabled:pointer-events-none"} animate-content-up-2 group rounded-md border p-2 transition-all duration-50 lg:p-3`}
        onClick={() => {
          if (currentView === "schedule") {
            return
          }
          setCurrentView("schedule")
        }}
      >
        <div className="flex items-start gap-4 group-disabled:opacity-50">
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
        </div>
      </button>
    </div>
  )
}

interface PostsCurationProps {
  user: UserInfo
  setCompletedSteps: Dispatch<
    SetStateAction<{
      posts: boolean
      replies: boolean
      schedule: boolean
    }>
  >
  completedSteps: {
    posts: boolean
    replies: boolean
    schedule: boolean
  }
  posts: ReturnType<typeof generateExamplePosts>
}

const PostsCuration = ({
  user,
  setCompletedSteps,
  posts,
}: PostsCurationProps) => {
  const [feedback, setFeedback] = useState(
    posts.map((post) => {
      return {
        ...post,
        approved: null as boolean | null,
        feedback: null as string | null,
      }
    })
  )

  const handleReset = () => {
    setFeedback(
      posts.map((post) => {
        return { ...post, approved: null, feedback: null }
      })
    )
  }

  const handleSave = () => {
    console.log(feedback)
    setCompletedSteps((prev) => ({
      ...prev,
      posts: true,
    }))
  }

  const canSave = feedback.every((post) => post.approved !== null)

  return (
    <div className="h-fit">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-medium">Review Generated Posts</h3>
        <p className="text-muted-foreground text-sm">
          Review and approve the posts generated by your agent. You can approve,
          reject, or provide feedback for each post.
        </p>
      </div>
      {posts.some((p) => "isPlaceholder" in p && p.isPlaceholder) && (
        <div className="bg-accent/50 mt-4 flex items-center gap-2 rounded-lg border p-3">
          <div className="bg-primary h-2 w-2 animate-pulse rounded-full" />
          <p className="text-sm">
            Your agent is being created. This may take a few minutes.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => window.location.reload()}
          >
            <RefreshCcw className="h-3 w-3" /> Refresh
          </Button>
        </div>
      )}
      <div className="mt-6 grid grid-cols-2 gap-6">
        {feedback.map((post) => {
          return (
            <PostCurationCard
              key={post.id}
              post={post}
              setFeedback={setFeedback}
            />
          )
        })}
      </div>
      <div className="mt-6 flex items-center justify-end gap-2">
        <Button variant="outline" onClick={handleReset}>
          <RefreshCcw className="h-4 w-4" /> Reset
        </Button>
        {canSave ? (
          <Button onClick={handleSave}>
            <CheckIcon className="h-4 w-4" /> Save
          </Button>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="relative">
                <Button disabled={true}>
                  <CheckIcon className="h-4 w-4" /> Save
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>You must approve or reject all posts before saving.</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}

const PostCurationCard = ({
  post,
  setFeedback,
}: {
  post: ReturnType<typeof generateExamplePosts>[0] & {
    approved: boolean | null
    feedback: string | null
  }
  setFeedback: Dispatch<
    SetStateAction<
      (ReturnType<typeof generateExamplePosts>[0] & {
        approved: boolean | null
        feedback: string | null
      })[]
    >
  >
}) => {
  const [isRejecting, setIsRejecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const feedbackRef = useRef<HTMLInputElement>(null)

  const handleSaveRejection = () => {
    setFeedback((prev) => {
      if (!feedbackRef.current || feedbackRef.current.value.trim() === "") {
        setError("Please enter a reason for rejection")
        return prev
      }

      return prev.map((p) => {
        if (p.id === post.id) {
          return {
            ...p,
            approved: false,
            feedback: feedbackRef.current!.value,
          }
        }
        return p
      })
    })
    if (!error) {
      setIsRejecting(false)
    }
  }

  const handleApprove = () => {
    setFeedback((prev) => {
      return prev.map((p) => {
        if (p.id === post.id) {
          return { ...p, approved: true }
        }
        return p
      })
    })
    setError(null)
  }
  const handleRemoveApprove = () => {
    setFeedback((prev) => {
      return prev.map((p) => {
        if (p.id === post.id) {
          return { ...p, approved: null }
        }
        return p
      })
    })
    setError(null)
  }

  // Handle placeholder posts differently
  const isPlaceholder = "isPlaceholder" in post && post.isPlaceholder

  return (
    <div
      className={`bg-background rounded-md border p-4 shadow-xs ${isPlaceholder ? "opacity-60" : ""}`}
    >
      <p className="mb-4">{post.content}</p>
      {isPlaceholder ? (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <div className="bg-muted h-2 w-2 animate-pulse rounded-full" />
          <span>Character creation in progress...</span>
        </div>
      ) : isRejecting ? (
        <div className="flex flex-col gap-2">
          <Input
            maxLength={500}
            placeholder="Reason for rejection"
            ref={feedbackRef}
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsRejecting(false)
                setError(null)
              }}
              size="sm"
            >
              Cancel
            </Button>
            <Button
              variant="destructive-outline"
              size="sm"
              onClick={handleSaveRejection}
            >
              <CheckIcon className="h-4 w-4" /> Reject post
            </Button>
          </div>
        </div>
      ) : post.approved === true ? (
        <div className="flex items-center gap-2 rounded-md border p-1.5">
          <div className="bg-success-background border-success-border rounded-full border p-1">
            <CheckIcon className="text-success h-3 w-3" />
          </div>
          <p className="text-muted-foreground text-sm">
            This post has been approved.
          </p>
          <Button
            className="ml-auto"
            variant="outline"
            size="sm"
            onClick={handleRemoveApprove}
          >
            Cancel
          </Button>
        </div>
      ) : post.approved === false ? (
        <div className="flex items-center gap-2 rounded-md border p-1.5">
          <div className="bg-destructive-background border-destructive-border rounded-full border p-1">
            <XIcon className="text-destructive h-3 w-3" />
          </div>
          <div className="flex flex-col">
            <p className="text-sm">This post has been rejected.</p>
            <p className="text-muted-foreground text-sm">{post.feedback}</p>
          </div>
          <Button
            className="ml-auto"
            variant="outline"
            size="sm"
            onClick={handleRemoveApprove}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handleApprove}>
            <CheckIcon className="h-4 w-4" /> Approve
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsRejecting(true)}
          >
            <XIcon className="h-4 w-4" /> Reject
          </Button>
        </div>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  )
}
