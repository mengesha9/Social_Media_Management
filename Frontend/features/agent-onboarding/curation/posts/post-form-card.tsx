import React, { Dispatch, SetStateAction, useRef, useState } from "react"
import { GeneratedPosts } from "../curation-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/utils/toast"
import { UserIcon } from "lucide-react"

interface PostFormCardProps {
  type: "post" | "reply"
  post: {
    adjective: string
    topic: string
    replyingTo?: string
    style: {
      post: string[]
      all: string[]
    }
    post: string
    thought: string
    id: string
    approved: boolean | null
    feedback: string | null
  }
  setPostWithFeedback: Dispatch<
    SetStateAction<GeneratedPosts | "loading" | "error">
  >
}

export default function PostFormCard({
  type,
  post,
  setPostWithFeedback,
}: PostFormCardProps) {
  const [isRejecting, setIsRejecting] = useState(false)
  const feedbackInputRef = useRef<HTMLInputElement>(null)

  const handleReject = () => {
    const feedback = feedbackInputRef.current?.value || ""
    if (feedback.trim() === "") {
      toast({
        title: "Please enter feedback",
        description: "Please enter feedback to reject the post",
        variant: "destructive",
      })
      return
    }
    setIsRejecting(false)
    setPostWithFeedback((prev) => {
      if (prev === "loading" || prev === "error") return prev
      return {
        ...prev,
        [post.topic]: prev[post.topic].map((p) =>
          p.id === post.id ? { ...p, feedback, approved: false } : p
        ),
      }
    })
  }

  const handleApprove = () => {
    setPostWithFeedback((prev) => {
      if (prev === "loading" || prev === "error") return prev
      return {
        ...prev,
        [post.topic]: prev[post.topic].map((p) =>
          p.id === post.id ? { ...p, approved: true, feedback: null } : p
        ),
      }
    })
  }

  const handleResetFeedback = () => {
    setPostWithFeedback((prev) => {
      if (prev === "loading" || prev === "error") return prev
      return {
        ...prev,
        [post.topic]: prev[post.topic].map((p) =>
          p.id === post.id ? { ...p, approved: null, feedback: null } : p
        ),
      }
    })
  }

  return (
    <div className="bg-background-elevated flex flex-col justify-between gap-4 rounded-lg border p-2 shadow-xs">
      <div className="flex flex-col">
        <div className="flex flex-col gap-2">
          {type === "reply" && (
            <div className="bg-background text-muted-foreground flex flex-col gap-2 rounded-md border px-2 py-2 text-sm text-[15px] sm:px-3">
              <div className="flex items-center gap-2">
                <div className="bg-accent text-muted-foreground rounded-full p-1">
                  <UserIcon className="h-4 w-4" />
                </div>
                <p className="text-[15px] font-medium">Other user</p>
              </div>
              {post.replyingTo}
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
            {post.post}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {post.style.all.map((style) => (
            <span
              key={style}
              className="text-muted-foreground rounded border px-2 py-0.25 text-xs"
            >
              {style}
            </span>
          ))}
          {post.style.post.map((style) => (
            <span
              key={style}
              className="text-muted-foreground rounded border px-2 py-0.5 text-xs"
            >
              {style}
            </span>
          ))}
          <span className="text-muted-foreground rounded border px-2 py-0.5 text-xs">
            {post.adjective}
          </span>
        </div>
        <p className="text-muted-foreground mt-1 text-sm leading-tight">
          {post.thought}
        </p>
      </div>
      {post.approved === null && (
        <div className="flex flex-col gap-2">
          <Input
            ref={feedbackInputRef}
            maxLength={500}
            placeholder="Enter feedback"
            className={`w-full ${isRejecting ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-1.5 opacity-0"} transition-all duration-75`}
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (!isRejecting) {
                  feedbackInputRef.current?.focus()
                }
                setIsRejecting(!isRejecting)
              }}
            >
              {isRejecting ? "Cancel" : "Reject"}
            </Button>
            <Button
              variant={isRejecting ? "destructive-outline" : "outline-primary"}
              onClick={isRejecting ? handleReject : handleApprove}
            >
              {isRejecting ? "Reject" : "Approve"}
            </Button>
          </div>
        </div>
      )}
      {post.approved === false && (
        <div className="bg-destructive-background border-destructive-border flex items-center justify-between gap-2 rounded-sm border px-2 py-1">
          <div className="flex flex-col">
            <p className="text-destructive-foreground text-sm font-medium">
              This post was rejected
            </p>
            <p className="text-muted-foreground text-sm">{post.feedback}</p>
          </div>
          <Button variant="outline" size="sm" onClick={handleResetFeedback}>
            Cancel
          </Button>
        </div>
      )}
      {post.approved === true && (
        <div className="bg-success-background border-success-border flex items-center justify-between gap-2 rounded-sm border px-2 py-1">
          <p className="text-success-foreground text-sm font-medium">
            This post was approved
          </p>
          <Button variant="outline" size="sm" onClick={handleResetFeedback}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  )
}
