import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { actionsTable, InferSelectModel, TwitterActionData, TwitterPostData, TwitterReplyData, TwitterQuoteData } from "@squib/db"
import {
  HeartIcon,
  MessageSquarePlusIcon,
  MessageSquareQuoteIcon,
  MessagesSquareIcon,
  RepeatIcon,
} from "lucide-react"
import FeedItemFooter from "./feed-item-footer"
import { FeedItemHeader, FeedItemRejected, FeedItemScheduled } from "./feed-item-parts"
import FeedItemContent from "./feed-item-content"
import FeedItemContentWithVariations from "./feed-item-content-with-variations"
import { motion } from "framer-motion"

const getContentText = (content: any): string =>
  typeof content === "string" ? content : content?.text || ""

const getApprovedContent = (action: InferSelectModel<typeof actionsTable> & { data: TwitterActionData }): string => {
  // Only posts, replies, and quotes have content that can have variations
  if (action.data.type !== "post" && action.data.type !== "reply" && action.data.type !== "quote") {
    return ""
  }
  
  const actionData = action.data as TwitterPostData | TwitterReplyData | TwitterQuoteData
  const originalContent = getContentText(actionData.content)
  
  // If action is approved and has a selected variation, use that variation's content
  if (action.status === "approved" && (actionData as any).selectedVariationIndex !== undefined) {
    const selectedIndex = (actionData as any).selectedVariationIndex
    if (selectedIndex !== -1 && actionData.variations && actionData.variations[selectedIndex]) {
      const variation = actionData.variations[selectedIndex]
      // Get the appropriate content based on action type
      const variationContent = 
        actionData.type === "post" ? variation.post :
        actionData.type === "reply" ? variation.reply :
        actionData.type === "quote" ? variation.quote :
        null
      
      if (variationContent) {
        return variationContent
      }
    }
  }
  
  return originalContent
}

export default function FeedItem({
  action,
}: {
  action: InferSelectModel<typeof actionsTable> & {
    data: TwitterActionData
    isNew?: boolean
  }
}) {
  const { agentData } = useAgentAnalytics()

  if (!action.data) {
    return null
  }

  return (
    <motion.div
      initial={action.isNew ? { opacity: 0, y: -20, scale: 0.95 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.6,
        ease: [0.34, 1.56, 0.64, 1],
      }}
      className="hover:bg-accent/50 group flex gap-2 p-4"
    >
      <div className="flex h-full flex-col items-center gap-2 pb-4">
        <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
          {action.data.type === "post" && <MessageSquarePlusIcon className="size-5" />}
          {action.data.type === "reply" && <MessagesSquareIcon className="size-5" />}
          {action.data.type === "repost" && <RepeatIcon className="size-5" />}
          {action.data.type === "like" && <HeartIcon className="size-5" />}
          {action.data.type === "quote" && <MessageSquareQuoteIcon className="size-5" />}
        </div>
        <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
      </div>
      <div className="flex flex-grow flex-col gap-2">
        {(action.data.type === "post" || action.data.type === "reply" || action.data.type === "quote") ? (
          <>
            <FeedItemContentWithVariations
              agentName={agentData.name}
              action={action}
              content={getApprovedContent(action)}
              variations={action.data.variations}
              originalVersion={action.data.originalVersion}
            />
            {action.status === "pending" && <FeedItemFooter action={action} />}
            {action.status === "rejected" && (
              <FeedItemRejected rejectionReason={action.rejectionReason} />
            )}
            {action.status === "scheduled" && <FeedItemScheduled action={action} />}
          </>
        ) : (
          <>
            <FeedItemHeader agentName={agentData.name} action={action} />
            <FeedItemContent action={action} />
            {action.status === "pending" && <FeedItemFooter action={action} />}
            {action.status === "rejected" && (
              <FeedItemRejected rejectionReason={action.rejectionReason} />
            )}
            {action.status === "scheduled" && <FeedItemScheduled action={action} />}
          </>
        )}
      </div>
    </motion.div>
  )
}
