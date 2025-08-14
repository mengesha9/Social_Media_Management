import { actionsTable, InferSelectModel, LinkedInActionData } from "@squib/db"
import { MessageSquarePlusIcon } from "lucide-react"
import React from "react"
import { FeedItemHeader, FeedItemRejected, FeedItemScheduled } from "./feed-item-parts"
import FeedItemFooter from "./feed-item-footer"
import FeedItemContent from "./feed-item-content"
import FeedItemContentWithVariationsLinkedIn from "./feed-item-content-with-variations-linkedin"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"

const getContentText = (content: any): string => 
  typeof content === 'string' ? content : content?.text || ''

export default function FeedItemLinkedin({
  action,
  isFocused = false,
  registerRef,
  isApproveModalOpen = false,
  setIsApproveModalOpen,
  isRejecting = false,
  setIsRejecting,
}: {
  action: InferSelectModel<typeof actionsTable> & {
    data: LinkedInActionData
  }
  isFocused?: boolean
  registerRef?: (actionId: string, element: HTMLDivElement | null) => void
  isApproveModalOpen?: boolean
  setIsApproveModalOpen?: (id: string | null) => void
  isRejecting?: boolean
  setIsRejecting?: (id: string | null) => void
}) {
  const { agentData } = useAgentAnalytics()

  // Add comprehensive null/type checks for action.data
  if (!action.data || typeof action.data !== 'object') {
    console.error('[FeedItemLinkedin] Invalid action data:', {
      actionId: action.id,
      client: action.client,
      type: action.type,
      status: action.status,
      data: action.data,
      dataType: typeof action.data,
    })
    return null
  }

  // Ensure action.data has required LinkedIn structure
  const actionData = action.data as LinkedInActionData
  
  // Fallback for corrupted data - try to reconstruct minimal required structure
  if (!actionData.type) {
    console.error('[FeedItemLinkedin] Missing type in action data, attempting recovery:', {
      actionId: action.id,
      actionType: action.type,
      actionData: actionData,
      dataKeys: Object.keys(actionData || {}),
    })    
    // Create a minimal fallback structure based on action.type
    const fallbackData: LinkedInActionData & { client: "linkedin" } = {
      ...(actionData && typeof actionData === 'object' ? actionData : {}),
      client: "linkedin",
      type: action.type as "post",
      content: { 
        type: "text", 
        text: typeof actionData === 'string' ? actionData : 
              (actionData as any)?.content?.text || 
              (actionData as any)?.text || 
              "[Content unavailable]" 
      },
      selectedIndex: 0,
      variations: []
    }
    
    // Use the fallback data instead
    const recoveredData = fallbackData
    
    return (
      <div 
        ref={(el) => registerRef?.(action.id, el)}
        tabIndex={-1}
        className={`hover:bg-accent/50 group flex gap-2 p-4 outline-none transition-all ${
          isFocused ? "ring-2 ring-primary/50 bg-accent/30" : ""
        }`}>
        <div className="flex h-full flex-col items-center gap-2 pb-4">
          <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
            {recoveredData.type === "post" && <MessageSquarePlusIcon className="size-5" />}
          </div>
          <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
        </div>
        <div className="flex flex-grow flex-col gap-2">
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded p-2">
            <p className="text-yellow-800 dark:text-yellow-200 text-xs">
              ⚠️ This LinkedIn action has incomplete data. Some features may be limited.
            </p>
          </div>
          <FeedItemHeader agentName={agentData.name} action={action} />
          <FeedItemContent action={{...action, data: recoveredData}} />
          {action.status === "pending" && (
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
          {action.status === "scheduled" && <FeedItemScheduled action={action} />}
        </div>
      </div>
    )
  }

  return (
    <div 
      ref={(el) => registerRef?.(action.id, el)}
      tabIndex={-1}
      className={`hover:bg-accent/50 group flex gap-2 p-4 outline-none transition-all ${
        isFocused ? "ring-2 ring-primary/50 bg-accent/30" : ""
      }`}>
      <div className="flex h-full flex-col items-center gap-2 pb-4">
        <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
          {actionData.type === "post" && <MessageSquarePlusIcon className="size-5" />}
        </div>
        <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
      </div>
      <div className="flex flex-grow flex-col gap-2">
        {actionData.type === "post" && ('variations' in actionData && actionData.variations) ? (
          <>
            <FeedItemContentWithVariationsLinkedIn
              agentName={agentData.name}
              action={action}
              content={getContentText(actionData.content)}
            />
            {action.status === "pending" && (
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
            {action.status === "scheduled" && <FeedItemScheduled action={action} />}
          </>
        ) : (
          <>
            <FeedItemHeader agentName={agentData.name} action={action} />
            <FeedItemContent action={action} />
            {action.status === "pending" && (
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
            {action.status === "scheduled" && <FeedItemScheduled action={action} />}
          </>
        )}
      </div>
    </div>
  )
}
