import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { InferSelectModel, actionsTable, TwitterQuoteData } from "@squib/db"
import { validateQuote, getEngagementLevel, ValidationError } from "./validation/quote-validators"
import { AlertCircle, MessageSquareQuoteIcon, InfoIcon, TrendingUpIcon, HeartIcon, RepeatIcon } from "lucide-react"
import FeedItemFooter from "./feed-item-footer"

interface QuoteApprovalFooterProps {
  action: InferSelectModel<typeof actionsTable> & { data: TwitterQuoteData }
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}

export default function QuoteApprovalFooter({
  action,
  isApproveModalOpen,
  setIsApproveModalOpen,
  isRejecting,
  setIsRejecting,
}: QuoteApprovalFooterProps) {
  // Get the content
  const content = typeof action.data.content === "string" 
    ? action.data.content 
    : (action.data.content as any)?.text || ""

  // Get quoted tweet
  const quotedTweet = (action.data as any).quotedTweet

  // Run validation
  const validation = validateQuote(action, content)
  const errors = validation.errors.filter(e => e.severity === "error")
  const warnings = validation.errors.filter(e => e.severity === "warning")

  // Get engagement level
  const engagement = quotedTweet 
    ? getEngagementLevel(quotedTweet.likes || 0, quotedTweet.retweets || 0)
    : null

  // Format numbers
  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M"
    if (num >= 1000) return (num / 1000).toFixed(1) + "K"
    return num.toString()
  }

  return (
    <div className="space-y-3">
      {/* Quote-Specific Context Section with Thread Visual */}
      <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <MessageSquareQuoteIcon className="size-4" />
          Quote Context
        </div>

        {/* Quoted Tweet Info */}
        {quotedTweet && (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Quoting:</span>
              <span className="font-medium">@{quotedTweet.username}</span>
            </div>

            {/* Engagement Metrics */}
            {engagement && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Engagement:</span>
                  <Badge variant="outline" className={engagement.color}>
                    <TrendingUpIcon className="size-3 mr-1" />
                    {engagement.level}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <HeartIcon className="size-3 text-red-500" fill="currentColor" />
                    {formatNumber(quotedTweet.likes || 0)}
                  </div>
                  <div className="flex items-center gap-1">
                    <RepeatIcon className="size-3 text-green-500" />
                    {formatNumber(quotedTweet.retweets || 0)}
                  </div>
                </div>
              </>
            )}

            {/* Relevance Indicator */}
            {quotedTweet.timestamp && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Tweet age:</span>
                <span className="text-xs">
                  {(() => {
                    const daysOld = Math.floor(
                      (Date.now() - new Date(quotedTweet.timestamp).getTime()) / (1000 * 60 * 60 * 24)
                    )
                    if (daysOld === 0) return "Today"
                    if (daysOld === 1) return "Yesterday"
                    if (daysOld < 7) return `${daysOld} days ago`
                    if (daysOld < 30) return `${Math.floor(daysOld / 7)} weeks ago`
                    return `${Math.floor(daysOld / 30)} months ago`
                  })()}
                </span>
              </div>
            )}

            {/* Commentary Length */}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Your commentary:</span>
              <span className="text-xs">
                {content.length} chars
                {content.length < 20 && (
                  <span className="text-orange-600 dark:text-orange-400 ml-1">(too short)</span>
                )}
              </span>
            </div>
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

