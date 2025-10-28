import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { InferSelectModel, actionsTable, TwitterReplyData } from "@squib/db"
import { validateReply, getToneLabel, ValidationError } from "./validation/reply-validators"
import { AlertCircle, MessageSquareIcon, InfoIcon } from "lucide-react"
import FeedItemFooter from "./feed-item-footer"

interface ReplyApprovalFooterProps {
  action: InferSelectModel<typeof actionsTable> & { data: TwitterReplyData }
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}

export default function ReplyApprovalFooter({
  action,
  isApproveModalOpen,
  setIsApproveModalOpen,
  isRejecting,
  setIsRejecting,
}: ReplyApprovalFooterProps) {
  // Get the content
  const content = typeof action.data.content === "string" 
    ? action.data.content 
    : (action.data.content as any)?.text || ""

  // Get parent tweet
  const parentTweet = (action.data as any).replyingTo

  // Run validation
  const validation = validateReply(action, content)
  const errors = validation.errors.filter(e => e.severity === "error")
  const warnings = validation.errors.filter(e => e.severity === "warning")

  // Get tone information
  const parentTone = parentTweet ? getToneLabel(parentTweet.text || "") : null
  const replyTone = getToneLabel(content)

  return (
    <div className="space-y-3">
      {/* Reply-Specific Context Section */}
      <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <MessageSquareIcon className="size-4" />
          Reply Context
        </div>

        {/* Parent Tweet Info */}
        {parentTweet && (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Replying to:</span>
              <span className="font-medium">@{parentTweet.username}</span>
            </div>

            {/* Tone Matching */}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Parent tone:</span>
              <Badge variant="outline" className={parentTone?.color}>
                {parentTone?.label}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Your tone:</span>
              <Badge variant="outline" className={replyTone.color}>
                {replyTone.label}
              </Badge>
            </div>

            {/* Thread Activity */}
            {parentTweet.replies !== undefined && parentTweet.replies > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Thread activity:</span>
                <span className="text-xs">
                  {parentTweet.replies} {parentTweet.replies === 1 ? "reply" : "replies"}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Validation Errors */}
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              {errors.map((error, idx) => (
                <div key={idx} className="text-sm">
                  • {error.message}
                </div>
              ))}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Validation Warnings */}
      {warnings.length > 0 && (
        <Alert>
          <InfoIcon className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-1">
              {warnings.map((warning, idx) => (
                <div key={idx} className="text-sm">
                  • {warning.message}
                </div>
              ))}
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Standard Footer (includes approve/reject buttons and modal) */}
      <FeedItemFooter
        action={action}
        isApproveModalOpen={isApproveModalOpen}
        setIsApproveModalOpen={setIsApproveModalOpen}
        isRejecting={isRejecting}
        setIsRejecting={setIsRejecting}
      />
    </div>
  )
}

