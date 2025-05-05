import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { ActionInfo } from "@/types/agent"
import React from "react"
import FeedItemHeader from "./feed-item-header"
import FeedItemContent from "./feed-item-content"
import { XCircle } from "lucide-react"
import FeedItemFooter from "./feed-item-footer"
import { format } from "date-fns"

export default function FeedItem({ action }: { action: ActionInfo }) {
  const { agentData } = useAgentAnalytics()

  return (
    <div className="flex gap-4">
      <div className="flex w-fit flex-col items-center gap-4 pt-1">
        <div className="flex h-6 w-6 items-center justify-center">
          <TwitterIcon className="h-6 w-6" />
        </div>
        <div className="min-h-2 w-px flex-1 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedItemHeader action={action} agentName={agentData.name} />
        {action.type === "post" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              content: action.data.postContent ?? "",
            }}
          />
        )}
        {action.type === "reply" && (
          <>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                username: `@${action.data.tweet.username}`,
                content: action.data.tweet.text ?? "",
              }}
            />
            <p className="text-sm text-gray-500">with</p>
            <FeedItemContent
              disabled={action.status === "rejected"}
              post={{
                content: action.data.replyContent ?? "",
              }}
            />
          </>
        )}
        {(action.type === "like" || action.type === "repost") && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              username: `@${action.data.tweet.username}`,
              content: action.data.tweet.text ?? "",
            }}
          />
        )}
        {action.status === "pending" && !action.rejectionReason && (
          <FeedItemFooter actionId={action.id} />
        )}
        {action.status === "rejected" && action.rejectionReason && (
          <FeedItemRejected rejectionReason={action.rejectionReason} />
        )}
        {action.status === "scheduled" && <FeedItemScheduled action={action} />}
      </div>
    </div>
  )
}

function FeedItemRejected({ rejectionReason }: { rejectionReason: string }) {
  return (
    <div className="mt-2 rounded-md border border-amber-100 bg-amber-50 p-3">
      <div className="flex items-center gap-2">
        <XCircle className="h-4 w-4 text-amber-500" />
        <p className="text-xs text-amber-600">
          <span className="font-medium">Rejection Reason:</span>{" "}
          {rejectionReason}
        </p>
      </div>
    </div>
  )
}

function FeedItemScheduled({ action }: { action: ActionInfo }) {
  return (
    <div className="mt-2 rounded-md border border-amber-100 bg-amber-50 p-3">
      <div className="flex items-center gap-2">
        <XCircle className="h-4 w-4 text-amber-500" />
        <p className="text-xs text-amber-600">
          <span className="font-medium">Scheduled for:</span>{" "}
          {action.postAt ? format(action.postAt, "MM/dd/yyyy hh:mm a") : "N/A"}
        </p>
      </div>
    </div>
  )
}
