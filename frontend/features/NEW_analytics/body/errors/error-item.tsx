import { Button } from "@/components/ui/button"
import { AgentErrorInfo } from "@/types/agent"
import { AgentError } from "@squib/db"
import { HelpCircleIcon } from "lucide-react"
import React, { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import { deleteAgentLog } from "@/mutations/analytics/deleteAgentLog"

const getTitle = (type: AgentError["type"]) => {
  switch (type) {
    case "post":
      return "Failed to post"
    case "quote":
      return "Failed to quote"
    case "reply":
      return "Failed to reply"
    case "like":
      return "Failed to like"
    case "repost":
      return "Failed to repost"
    case "login":
      return "Invalid credentials"
    case "failed_start":
      return "Failed to start Persona"
    case "blocked":
      return "Account blocked"
    case "crash":
      return "Persona crashed"
    case "restart":
      return "Persona restarted"
  }
}

const getDescription = (type: AgentError["type"], optionalData?: any) => {
  switch (type) {
    case "post":
      return "We were unable to post this tweet. If this is a recurring issue, please contact support."
    case "quote":
      return "We were unable to quote this tweet. If this is a recurring issue, please contact support."
    case "reply":
      return "We were unable to reply to this tweet. If this is a recurring issue, please contact support."
    case "like":
      return "We were unable to like this tweet. If this is a recurring issue, please contact support."
    case "repost":
      return "We were unable to repost this tweet. If this is a recurring issue, please contact support."
    case "login":
      return "Your Persona was not able to start because it seems that your X credentials are invalid. Please update your credentials and try again."
    case "failed_start":
      return "Your Persona was unexpectedly unable to start. Please try again and if the issue persists, contact support."
    case "blocked":
      return "Your Persona has been blocked by X. Please login to your X account or contact support."
    case "crash":
      return "Your Persona has unexpectedly crashed. We will attempt to restart it automatically. If you are unable to start it, please contact support."
    case "restart":
      return "Your Persona has been restarted automatically. No action is required."
  }
}

export default function ErrorItem({ error }: { error: AgentErrorInfo }) {
  const { setErrors } = useAgentAnalytics()
  const [isDeleting, setIsDeleting] = useState(false)
  const handleMarkAsSeen = async (errorId: string) => {
    setIsDeleting(true)
    await deleteAgentLog(errorId)
    setErrors((prev) => prev.filter((error) => error.id !== errorId))
    setIsDeleting(false)
  }
  return (
    <div className="flex flex-col gap-2 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        {error.severity === "error" && (
          <div className="bg-destructive-background border-destructive-border size-5 rounded-full border" />
        )}
        {error.severity === "warning" && (
          <div className="bg-warning-background border-warning-border size-5 rounded-full border" />
        )}
        {error.severity === "info" && (
          <div className="bg-muted-background border-muted-border size-5 rounded-full border" />
        )}
        <span className="font-medium">{getTitle(error.data.type)}</span>
      </div>
      <p className="text-muted-foreground text-sm">
        {getDescription(error.data.type)}
      </p>
      {(error.data.type === "like" || error.data.type === "repost") && (
        <div className="bg-muted/50 border-border/75 rounded-md border p-2">
          <p className="text-muted-foreground text-sm">
            {error.data.originalContent}
          </p>
        </div>
      )}
      {error.data.type === "post" && (
        <div className="bg-muted/50 border-border/75 rounded-md border p-2">
          <p className="text-muted-foreground text-sm">{error.data.content}</p>
        </div>
      )}
      {error.data.type === "reply" && (
        <div className="flex flex-col">
          <span className="text-muted-foreground text-medium text-sm">
            Replying to..
          </span>
          <div className="bg-muted/50 border-border/75 rounded-md border p-2">
            <p className="text-muted-foreground text-sm">
              {error.data.originalContent}
            </p>
          </div>
          <span className="text-muted-foreground text-medium text-sm">
            With...
          </span>
          <div className="bg-muted/50 border-border/75 rounded-md border p-2">
            <p className="text-muted-foreground text-sm">
              {error.data.replyContent}
            </p>
          </div>
        </div>
      )}
      {error.data.type === "quote" && (
        <div className="flex flex-col">
          <span className="text-muted-foreground text-medium text-sm">
            Quoting..
          </span>
          <div className="bg-muted/50 border-border/75 rounded-md border p-2">
            <p className="text-muted-foreground text-sm">
              {error.data.originalContent}
            </p>
          </div>
          <span className="text-muted-foreground text-medium text-sm">
            Saying...
          </span>
          <div className="bg-muted/50 border-border/75 rounded-md border p-2">
            <p className="text-muted-foreground text-sm">
              {error.data.quoteContent}
            </p>
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-2">
        <a href="https://cal.com/team/squib/support" target="_blank">
          <Button variant={"ghost"}>
            <HelpCircleIcon />
            Contact support
          </Button>
        </a>
        <Button
          variant={"outline"}
          onClick={() => {
            handleMarkAsSeen(error.id)
          }}
          loading={isDeleting}
        >
          Clear {error.severity === "info" ? "message" : error.severity}
        </Button>
      </div>
    </div>
  )
}
