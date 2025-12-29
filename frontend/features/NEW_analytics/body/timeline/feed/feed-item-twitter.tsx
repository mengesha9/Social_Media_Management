import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  actionsTable,
  InferSelectModel,
  PostVariation,
  TwitterActionData,
  TwitterPostData,
  TwitterQuoteData,
  TwitterReplyData,
} from "@squib/db"
import { motion } from "framer-motion"
import {
  HeartIcon,
  MailIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
} from "lucide-react"
import FeedItemContent from "./feed-item-content"
import FeedItemContentWithVariations from "./feed-item-content-with-variations"
import { FeedItemFailed } from "./feed-item-failed"
import FeedItemFooter from "./feed-item-footer"
import { FeedItemHeader, FeedItemRejected, FeedItemScheduled } from "./feed-item-parts"
import LikeApprovalFooter from "./like-approval-footer"
import QuoteApprovalFooter from "./quote-approval-footer"
import ReplyApprovalFooter from "./reply-approval-footer"
import RepostApprovalFooter from "./repost-approval-footer"

const getContentText = (content: any): string =>
  typeof content === "string" ? content : content?.text || ""

const getApprovedContent = (
  action: InferSelectModel<typeof actionsTable> & { data: TwitterActionData },
): string => {
  // Only posts, replies, quotes, and DMs have content that can have variations
  if (
    action.data.type !== "post" &&
    action.data.type !== "reply" &&
    action.data.type !== "quote" &&
    action.data.type !== "dm"
  ) {
    return ""
  }

  if (action.data.type === "dm") {
    const dmData = action.data as any
    const selectedIndex = dmData.selectedIndex ?? 0
    if (action.status === "approved" && dmData.variations && dmData.variations[selectedIndex]) {
      const variation = dmData.variations[selectedIndex] as PostVariation
      if (variation && variation.content) {
        return variation.content
      }
    }
    return dmData.message || ""
  }

  const actionData = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData
  const originalContent = getContentText(actionData.content)

  // If action is approved and has a selected variation, use that variation's content
  const selectedIndex = (actionData as any).selectedIndex ?? 0
  if (
    action.status === "approved" &&
    actionData.variations &&
    actionData.variations[selectedIndex]
  ) {
    const variation = actionData.variations[selectedIndex] as PostVariation
    if (variation && variation.content) {
      return variation.content
    }
  }

  return originalContent
}

export default function FeedItem({
  action,
  isFocused = false,
  registerRef,
  isApproveModalOpen = false,
  setIsApproveModalOpen,
  isRejecting = false,
  setIsRejecting,
}: {
  action: InferSelectModel<typeof actionsTable> & {
    data: TwitterActionData
    isNew?: boolean
  }
  isFocused?: boolean
  registerRef?: (actionId: string, element: HTMLDivElement | null) => void
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}) {
  const { agentData } = useAgentAnalytics()

  if (!action.data) {
    return null
  }

  return (
    <motion.div
      ref={(el) => registerRef?.(action.id, el)}
      tabIndex={-1}
      initial={action.isNew ? { opacity: 0, y: -20, scale: 0.95 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.6,
        ease: [0.34, 1.56, 0.64, 1],
      }}
      className={`hover:bg-accent/50 group flex flex-col gap-3 p-4 transition-all outline-none ${
        isFocused ? "ring-primary/50 bg-accent/30 ring-2" : ""
      }`}
    >
      <div className="flex gap-2">
        <div className="flex h-full flex-col items-center gap-2 pb-4">
          <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
            {action.data.type === "post" && <MessageSquarePlusIcon className="size-5" />}
            {action.data.type === "reply" && <MessagesSquareIcon className="size-5" />}
            {action.data.type === "repost" && <RepeatIcon className="size-5" />}
            {action.data.type === "like" && <HeartIcon className="size-5" />}
            {action.data.type === "quote" && <MessageSquareQuoteIcon className="size-5" />}
            {action.data.type === "dm" && <MailIcon className="size-5" />}
          </div>
          <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
        </div>
        <div className="flex min-w-0 flex-grow flex-col gap-2">
          {action.data.type === "post" ||
          action.data.type === "reply" ||
          action.data.type === "quote" ||
          action.data.type === "dm" ? (
            <>
              <FeedItemContentWithVariations
                editable={action.status !== "approved" && action.status !== "flagged"}
                agentName={agentData.name}
                action={action}
                content={getApprovedContent(action)}
              />
              {(action.status === "pending" || action.status === "flagged") && (
                <FeedItemFooter
                  action={action}
                  isApproveModalOpen={isApproveModalOpen}
                  setIsApproveModalOpen={setIsApproveModalOpen}
                  isRejecting={isRejecting}
                  setIsRejecting={setIsRejecting}
                />
              )}
              {action.status === "rejected" && (
                <FeedItemRejected rejectionReason={action.rejectionReason} />
              )}
              {action.status === "failed" && <FeedItemFailed action={action} />}
              {action.status === "scheduled" && <FeedItemScheduled action={action} />}
            </>
          ) : (
            <>
              <FeedItemHeader agentName={agentData.name} action={action} />
              <FeedItemContent action={action} />
              {(action.status === "pending" || action.status === "flagged") && (
                <>
                  {/* Use specialized footers per action type */}
                  {(action.data as any).type === "like" ? (
                    <LikeApprovalFooter action={action as any} />
                  ) : (action.data as any).type === "repost" ? (
                    <RepostApprovalFooter action={action as any} />
                  ) : (action.data as any).type === "reply" ? (
                    <ReplyApprovalFooter
                      action={action as any}
                      isApproveModalOpen={isApproveModalOpen}
                      setIsApproveModalOpen={setIsApproveModalOpen}
                      isRejecting={isRejecting}
                      setIsRejecting={setIsRejecting}
                    />
                  ) : (action.data as any).type === "quote" ? (
                    <QuoteApprovalFooter
                      action={action as any}
                      isApproveModalOpen={isApproveModalOpen}
                      setIsApproveModalOpen={setIsApproveModalOpen}
                      isRejecting={isRejecting}
                      setIsRejecting={setIsRejecting}
                    />
                  ) : (
                    <FeedItemFooter
                      action={action}
                      isApproveModalOpen={isApproveModalOpen}
                      setIsApproveModalOpen={setIsApproveModalOpen}
                      isRejecting={isRejecting}
                      setIsRejecting={setIsRejecting}
                    />
                  )}
                </>
              )}
              {action.status === "rejected" && (
                <FeedItemRejected rejectionReason={action.rejectionReason} />
              )}
              {action.status === "failed" && <FeedItemFailed action={action} />}
              {action.status === "scheduled" && <FeedItemScheduled action={action} />}
            </>
          )}
        </div>
      </div>
    </motion.div>
  )
}
