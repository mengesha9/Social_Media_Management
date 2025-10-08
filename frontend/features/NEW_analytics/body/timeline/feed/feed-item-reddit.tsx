import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  actionsTable,
  InferSelectModel,
  type RedditActionData,
  PostVariation,
} from "@squib/db"
import { motion } from "framer-motion"
import FeedItemFooter from "./feed-item-footer"
import { FeedItemHeader, FeedItemRejected, FeedItemScheduled } from "./feed-item-parts"
import FeedItemContentWithVariationsReddit from "./feed-item-content-with-variations-reddit"
import { FeedItemRedditFailed } from "./feed-item-reddit-failed"


const getApprovedContent = (
  action: InferSelectModel<typeof actionsTable> & { data: RedditActionData },
): string => {
  // Only posts and comments have content that can have variations
  if (action.data.type !== "post" && action.data.type !== "comment") {
    return ""
  }

  const actionData = action.data as any
  
  // Extract content based on type and structure (support both old and new formats)
  let originalContent = ""
  if (actionData.type === "comment") {
    // New structure has content directly on the comment
    originalContent = actionData.content || ""
    // Old structure might have content elsewhere
    if (!originalContent && actionData.responseContent) {
      originalContent = actionData.responseContent
    }
  } else if (actionData.type === "post") {
    const raw = actionData.content
    originalContent = typeof raw === "string" ? raw : raw?.text || ""
  }

  // If action is approved and has a selected variation, use that variation's content
  const selectedIndex = actionData.selectedIndex ?? 0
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

  // Otherwise return the original content
  return originalContent
}


interface FeedItemRedditProps {
  action: InferSelectModel<typeof actionsTable> & { data: RedditActionData; isNew?: boolean }
  isFocused?: boolean
  registerRef?: (actionId: string, element: HTMLDivElement | null) => void
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (value: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (value: string | null) => void
}

export default function FeedItemReddit({
  action,
  isFocused,
  registerRef,
  isApproveModalOpen,
  setIsApproveModalOpen,
  isRejecting,
  setIsRejecting,
}: FeedItemRedditProps) {
  const { agentData } = useAgentAnalytics()

  if (action.status === "rejected")
    return (
      <FeedItemRejected
        rejectionReason={action.rejectionReason}
      />
    )
  if (action.status === "scheduled")
    return (
      <FeedItemScheduled
        action={action}
      />
    )
  if (action.status === "failed")
    return (
      <FeedItemRedditFailed
        action={action}
      />
    )

  // Extract content from various possible locations (support old and new structures)
  const extractContent = () => {
    const data = action.data as any
    
    // Always log Reddit action data to debug
    console.log('[Reddit] Action data:', {
      actionId: action.id,
      type: action.type,
      dataType: data?.type,
      client: action.client,
      status: action.status,
      hasData: !!data,
      dataKeys: data ? Object.keys(data) : [],
      fullData: data
    })
    
    if (data.type === "comment") {
      const raw = (data.content ?? data.responseContent) as any
      const content = typeof raw === "string" ? raw : raw?.text || ""
      console.log('[Reddit] Comment content:', {
        actionId: action.id,
        hasContent: !!data.content,
        hasResponseContent: !!data.responseContent,
        contentLength: content.length,
        extractedContent: content
      })
      return content
    } else if (data.type === "post") {
      const raw = data.content as any
      return typeof raw === "string" ? raw : raw?.text || ""
    }
    return ""
  }

  return (
    <motion.div
      layout
      ref={(el) => registerRef?.(action.id, el)}
      className={`relative flex flex-col gap-2 md:gap-4 ${isFocused ? "ring-2 ring-ring ring-offset-2" : ""}`}
    >
      <div className="flex items-start justify-between gap-2">
        <FeedItemHeader agentName={agentData.name} action={action} />
        <FeedItemContentWithVariationsReddit
          agentName={agentData.name}
          action={action}
          content={
            action.status === "approved"
              ? getApprovedContent(action as any)
              : extractContent()
          }
          renderVariationsOnly={true}
        />
      </div>
      <FeedItemContentWithVariationsReddit
        agentName={agentData.name}
        action={action}
        content={
          action.status === "approved"
            ? getApprovedContent(action as any)
            : extractContent()
        }
        renderContentOnly={true}
      />
      <FeedItemFooter
        action={action}
        isApproveModalOpen={isApproveModalOpen}
        setIsApproveModalOpen={setIsApproveModalOpen}
        isRejecting={isRejecting}
        setIsRejecting={setIsRejecting}
      />
    </motion.div>
  )
}