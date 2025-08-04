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
}: {
  action: InferSelectModel<typeof actionsTable> & {
    data: LinkedInActionData
  }
}) {
  const { agentData } = useAgentAnalytics()

  return (
    <div className="hover:bg-accent/50 group flex gap-2 p-4">
      <div className="flex h-full flex-col items-center gap-2 pb-4">
        <div className="bg-background-secondary text-muted-foreground group-hover:text-foreground rounded border p-1.5">
          {action.data.type === "post" && <MessageSquarePlusIcon className="size-5" />}
        </div>
        <div className="bg-muted-foreground/30 h-3/4 w-0.5 flex-grow rounded-full" />
      </div>
      <div className="flex flex-grow flex-col gap-2">
        {action.data.type === "post" && (('variations' in action.data && action.data.variations) || ('originalVersion' in action.data && action.data.originalVersion)) ? (
          <>
            <FeedItemContentWithVariationsLinkedIn
              agentName={agentData.name}
              action={action}
              content={getContentText(action.data.content)}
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
    </div>
  )
}
