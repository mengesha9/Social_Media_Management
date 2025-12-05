import { Button } from "@/components/ui/button"
import { deleteAgentLog } from "@/mutations/analytics/deleteAgentLog"
import { AgentErrorInfo } from "@/types/agent"
import { AgentUserLog, ErrorCode } from "@squib/db"
import { LifeBuoy } from "lucide-react"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"

const getTitle = (code: ErrorCode, data?: AgentUserLog["data"]) => {
  // Check if data has a type field for specific error types
  if (data?.type) {
    switch (data.type) {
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
      case "passkey":
        return "Passkey authentication required"
    }
  }

  // Fallback to error code based titles
  switch (code) {
    case 401:
      return "Failed to post"
    case 402:
      return "Failed to reply"
    case 403:
      return "Failed to quote"
    case 404:
      return "Failed to like"
    case 405:
      return "Failed to repost"
    case 406:
      return "Failed to delete"
    case 407:
      return "Failed to edit"
    case 408:
      return "Failed to retweet"
    case 409:
      return "Failed to approve action"
    case 410:
      return "Failed to complete scheduled action"
    case 429:
      return "Rate limit exceeded"
    case 501:
      return "Failed to start"
    case 502:
      return "Failed to stop"
    case 503:
      return "Failed to restart"
    case 504:
      return "Invalid settings configuration"
    case 505:
      return "Invalid credentials"
    case 506:
      return "Invalid character configuration"
    case 999:
      return "Unexpected error"
    default:
      return "Unknown error"
  }
}

const getDescription = (message: string, code: ErrorCode, data?: AgentUserLog["data"]) => {
  // Use the message from the log if available
  if (message) {
    return message
  }

  // Check if data has a type field for specific error descriptions
  if (data?.type) {
    switch (data.type) {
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
      case "passkey":
        return "Your Persona was unable to start because your X account requires 2-factor authentication with a passkey. Please temporarily disable your passkey and try again."
    }
  }

  // Fallback to generic descriptions based on error code
  switch (code) {
    case 429:
      return "Your Persona has exceeded the rate limit. Please wait before trying again."
    case 505:
      return "Your credentials are invalid. Please update them and try again."
    default:
      return "An error occurred. If this issue persists, please contact support."
  }
}

export default function ErrorItem({ error }: { error: AgentErrorInfo }) {
  const { setErrors } = useAgentAnalytics()
  const [isDeleting, setIsDeleting] = useState(false)

  // Extract the AgentUserLog data
  const logData = error.data as AgentUserLog
  const errorType = logData.data?.type

  const handleMarkAsSeen = async (errorId: string) => {
    setIsDeleting(true)
    await deleteAgentLog(errorId)
    setErrors((prev) => prev.filter((error) => error.id !== errorId))
    setIsDeleting(false)
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3 sm:pt-4 sm:pr-2 sm:pb-2 sm:pl-4">
      <div className="flex items-center gap-2">
        {error.level === "error" && (
          <div className="bg-destructive-background border-destructive-border size-5 rounded-full border" />
        )}
        {error.level === "warn" && (
          <div className="bg-warning-background border-warning-border size-5 rounded-full border" />
        )}
        {error.level === "info" && (
          <div className="bg-muted-background border-muted-border size-5 rounded-full border" />
        )}
        <span className="text-sm font-medium sm:text-base">
          {getTitle(logData.code, logData.data)}
        </span>
      </div>
      <p className="text-muted-foreground text-xs sm:text-sm">
        {getDescription(logData.message, logData.code, logData.data)}
      </p>

      {/* Display additional content based on error type */}
      {errorType === "like" || errorType === "repost" ? (
        <div className="bg-muted/50 border-border/75 rounded-md border p-2">
          <p className="text-muted-foreground text-xs break-words sm:text-sm">
            {logData.data?.originalContent || "No content available"}
          </p>
        </div>
      ) : null}

      {errorType === "post" && logData.data?.content ? (
        <div className="bg-muted/50 border-border/75 rounded-md border p-2">
          <p className="text-muted-foreground text-xs break-words sm:text-sm">
            {logData.data.content}
          </p>
        </div>
      ) : null}

      {errorType === "reply" ? (
        <div className="flex flex-col gap-2">
          {logData.data?.originalContent && (
            <>
              <span className="text-muted-foreground text-medium text-xs sm:text-sm">
                Replying to..
              </span>
              <div className="bg-muted/50 border-border/75 rounded-md border p-2">
                <p className="text-muted-foreground text-xs break-words sm:text-sm">
                  {logData.data.originalContent}
                </p>
              </div>
            </>
          )}
          {logData.data?.replyContent && (
            <>
              <span className="text-muted-foreground text-medium text-xs sm:text-sm">With...</span>
              <div className="bg-muted/50 border-border/75 rounded-md border p-2">
                <p className="text-muted-foreground text-xs break-words sm:text-sm">
                  {logData.data.replyContent}
                </p>
              </div>
            </>
          )}
        </div>
      ) : null}

      {errorType === "quote" ? (
        <div className="flex flex-col gap-2">
          {logData.data?.originalContent && (
            <>
              <span className="text-muted-foreground text-medium text-xs sm:text-sm">
                Quoting..
              </span>
              <div className="bg-muted/50 border-border/75 rounded-md border p-2">
                <p className="text-muted-foreground text-xs break-words sm:text-sm">
                  {logData.data.originalContent}
                </p>
              </div>
            </>
          )}
          {logData.data?.quoteContent && (
            <>
              <span className="text-muted-foreground text-medium text-xs sm:text-sm">
                Saying...
              </span>
              <div className="bg-muted/50 border-border/75 rounded-md border p-2">
                <p className="text-muted-foreground text-xs break-words sm:text-sm">
                  {logData.data.quoteContent}
                </p>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* Display any additional data that might be in the error */}
      {logData.data &&
        !["post", "reply", "quote", "like", "repost"].includes(errorType) &&
        Object.keys(logData.data).length > 0 && (
          <div className="bg-muted/50 border-border/75 rounded-md border p-2">
            <pre className="text-muted-foreground overflow-x-auto text-xs whitespace-pre-wrap sm:text-sm">
              {JSON.stringify(logData.data, null, 2)}
            </pre>
          </div>
        )}
      <div className="flex flex-col items-stretch justify-end gap-2 sm:flex-row sm:items-center">
        <a href="https://cal.com/team/squib/support" target="_blank" className="w-full sm:w-auto">
          <Button variant={"ghost"} className="w-full sm:w-auto">
            <LifeBuoy className="h-4 w-4" />
            <span className="ml-2">Support</span>
          </Button>
        </a>
        <Button
          variant={"outline"}
          onClick={() => {
            handleMarkAsSeen(error.id)
          }}
          loading={isDeleting}
          className="w-full sm:w-auto"
        >
          Clear {error.level === "info" ? "message" : error.level}
        </Button>
      </div>
    </div>
  )
}
