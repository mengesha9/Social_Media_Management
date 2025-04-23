import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { useAgentAnalytics } from "@/context/analytics-provider"
import { FeedAction } from "../analytics-page"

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
          pending={action.status === "pending"}
          agentName={agentData.name}
          timestamp={action.createdAt}
        />
        {type === "post" && (
          <FeedItemContent
            post={{
              content: action.data.postContent ?? "",
            }}
          />
        )}
        {type === "reply" && (
          <>
            <FeedItemContent
              post={{
                username: `@${action.data.tweet.username}`,
                content: action.data.tweet.text ?? "",
              }}
            />
            <p className="text-sm text-gray-500">with</p>
            <FeedItemContent
              post={{
                content: action.data.replyContent ?? "",
              }}
            />
          </>
        )}
        {(type === "like" || type === "repost") && (
          <FeedItemContent
            post={{
              username: `@${action.data.tweet.username}`,
              content: action.data.tweet.text ?? "",
            }}
          />
        )}
        {pending && <FeedItemFooter />}
      </div>
    </div>
  )
}

function FeedItemFooter() {
  return (
    <div className="mt-1 flex gap-2">
      <Button className="shadow-none" size="sm">
        <p className="text-xs">Approve</p>
      </Button>
      <Button variant="outline" className="shadow-none" size="sm">
        <p className="text-xs">Reject</p>
      </Button>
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
  pending?: boolean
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
      return `${diffWeeks} ${diffWeeks === 1 ? 'week' : 'weeks'} ago`
    } else if (diffDays > 0) {
      return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`
    } else if (diffHours > 0) {
      return `${diffHours}hrs ago`
    } else if (diffMins > 0) {
      return `${diffMins}m ago`
    } else {
      return 'just now'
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
          {pending ? "wants to" : "has"}{" "}
          {pending ? actionMessage.pending : actionMessage.approved}
        </span>
      </div>
    </div>
  )
}

function FeedItemContent({
  post,
}: {
  post: {
    username?: string
    content: string
  }
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-3">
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
