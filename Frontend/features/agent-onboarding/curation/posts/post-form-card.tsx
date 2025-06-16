import React, { Dispatch, SetStateAction, useRef, useState } from "react"
import { GeneratedPosts } from "../curation-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/utils/toast"
import { UserIcon } from "lucide-react"

interface PostFormCardProps {
  type: "post" | "reply"
  post: {
    id: string
    adjectiveExamples: string[]
    selectedAdjective: string
    topic: string
    replyingTo?: string
    post: string
    thought: string
    type: "post" | "reply"
    approved: boolean | null
    feedback: string | null
  }
  setPostWithFeedback: Dispatch<
    SetStateAction<GeneratedPosts[] | "loading" | "error">
  >
  currentViewIndex: number
}

export default function PostFormCard({
  type,
  post,
  setPostWithFeedback,
  currentViewIndex,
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
      return prev.map((p, index) =>
        index === currentViewIndex
          ? p.map((item) =>
              item.id === post.id
                ? { ...item, feedback, approved: false }
                : item
            )
          : p
      )
    })
  }

  const handleApprove = () => {
    setPostWithFeedback((prev) => {
      if (prev === "loading" || prev === "error") return prev
      return prev.map((p, index) =>
        index === currentViewIndex
          ? p.map((item) =>
              item.id === post.id
                ? { ...item, approved: true, feedback: null }
                : item
            )
          : p
      )
    })
  }

  const handleResetFeedback = () => {
    setPostWithFeedback((prev) => {
      if (prev === "loading" || prev === "error") return prev
      return prev.map((p, index) =>
        index === currentViewIndex
          ? p.map((item) =>
              item.id === post.id
                ? { ...item, approved: null, feedback: null }
                : item
            )
          : p
      )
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
              <p className="whitespace-pre-wrap">
                {post.replyingTo?.replace(/\\n/g, "\n")}
              </p>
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
            <p className="whitespace-pre-wrap">
              {post.post.replace(/\\n/g, "\n")}
            </p>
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
