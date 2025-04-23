import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { cn } from "@/utils/ui/utils"
import { XCircle } from "lucide-react"
import { useState } from "react"
import { FeedAction } from "../analytics-page"
import RejectDialog from "./reject-dialog"

export default function FeedItem({
  type,
  action,
}: {
  type: "post" | "reply" | "like" | "repost"
  action: FeedAction
}) {
  const { agentData } = useAgentAnalytics()
  const pending = action.status === "pending"

  return (
    <div className="flex gap-4">
      <div className="flex w-fit flex-col items-center gap-4 pt-1">
        <div className="flex h-6 w-6 items-center justify-center">
          <TwitterIcon className="h-6 w-6" />
        </div>
        <div className="min-h-2 w-px flex-1 rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedItemHeader
          type={type}
          pending={action.status}
          agentName={agentData.name}
          timestamp={action.createdAt}
        />
        {type === "post" && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              content: action.data.postContent ?? "",
            }}
          />
        )}
        {type === "reply" && (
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
        {(type === "like" || type === "repost") && (
          <FeedItemContent
            disabled={action.status === "rejected"}
            post={{
              username: `@${action.data.tweet.username}`,
              content: action.data.tweet.text ?? "",
            }}
          />
        )}
        {pending && !action.rejectionReason && (
          <FeedItemFooter actionId={action.id} />
        )}
        {action.rejectionReason && (
          <FeedItemRejected rejectionReason={action.rejectionReason} />
        )}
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

function FeedItemFooter({ actionId }: { actionId: string }) {
  const [isPending, setIsPending] = useState<"approve" | "reject" | null>(null)
  const { handleApproveItem, handleRejectItem } = useAgentAnalytics()

  const handleApprove = async () => {
    setIsPending("approve")
    await handleApproveItem(actionId)
    setIsPending(null)
  }

  const handleReject = async ({ reason }: { reason: string }) => {
    setIsPending("reject")
    await handleRejectItem(actionId, reason || "")
    setIsPending(null)
  }

  return (
    <div className="mt-1 flex gap-2">
      <Button
        onClick={handleApprove}
        disabled={isPending === "approve"}
        className="shadow-none"
        size="sm"
        loading={isPending === "approve"}
      >
        Approve
      </Button>
      <RejectDialog handleReject={handleReject}>
        <Button
          disabled={isPending === "reject"}
          variant="outline"
          className="shadow-none"
          size="sm"
          loading={isPending === "reject"}
        >
          Reject
        </Button>
      </RejectDialog>
    </div>
  )
}

function FeedItemHeader({
  agentName,
  pending,
  type,
  timestamp,
}: {
  agentName: string
  pending?: "pending" | "rejected" | "approved"
  type: "post" | "reply" | "like" | "repost"
  timestamp: Date
}) {
  const actionMessage = {
    post: {
      pending: "post",
      approved: "posted",
    },
    reply: {
      pending: "reply to",
      approved: "replied to",
    },
    like: {
      pending: "like",
      approved: "liked",
    },
    repost: {
      pending: "repost",
      approved: "reposted",
    },
  }[type]

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffSecs = Math.floor(diffMs / 1000)
    const diffMins = Math.floor(diffSecs / 60)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)
    const diffWeeks = Math.floor(diffDays / 7)

    if (diffWeeks > 0) {
      return `${diffWeeks} ${diffWeeks === 1 ? "week" : "weeks"} ago`
    } else if (diffDays > 0) {
      return `${diffDays} ${diffDays === 1 ? "day" : "days"} ago`
    } else if (diffHours > 0) {
      return `${diffHours}hrs ago`
    } else if (diffMins > 0) {
      return `${diffMins}m ago`
    } else {
      return "just now"
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500">{formatTimeAgo(timestamp)}</p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">{agentName}</p>
        <span className="text-gray-500">
          {pending === "approved"
            ? `has ${actionMessage.approved}`
            : `wants to ${actionMessage.pending}`}
        </span>
      </div>
    </div>
  )
}

function FeedItemContent({
  post,
  disabled = false,
}: {
  post: {
    username?: string
    content: string
  }
  disabled?: boolean
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-md border border-gray-200 p-3",
        disabled && "cursor-default opacity-50"
      )}
    >
      {post.username && <p className="text-xs">{post.username}</p>}
      <p className="w-full text-sm">{post.content}</p>
    </div>
  )
}

// const [replyValue, setReplyValue] = useState(reply)
// const ref = useRef<HTMLTextAreaElement>(null)

// useEffect(() => {
//   if (ref.current) {
//     ref.current.style.height = "auto"
//     ref.current.style.height = ref.current.scrollHeight + "px"
//   }
// }, [replyValue])

// {
//   type === "reply" && pending && (
//     <div className="flex w-full flex-col gap-2">
//       <p className="text-xs text-gray-800">
//         <span className="font-medium">Note:</span> Feel free to adjust the
//         comment to your liking
//       </p>
//       <textarea
//         value={replyValue?.content}
//         onChange={(e) => setReplyValue(e.target.value)}
//         className="h-fit w-full resize-none text-sm focus:outline-none"
//         ref={ref}
//       />
//     </div>
//   )
// }
