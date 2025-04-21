import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { PostContent } from "@/features/analytics-v2/analytics-content"
import {
  ArrowPathRoundedSquareIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { useEffect, useRef, useState } from "react"

export default function FeedPost({
  post,
  comment,
  pending,
  type,
}: {
  post: PostContent
  comment?: PostContent
  pending?: boolean
  type: "post" | "comment"
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center gap-4 pt-1 w-fit">
        <TwitterIcon className="h-7 w-7" />
        <div className="h-full w-px rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedPostHeader pending={pending} type={type} />
        <FeedPostContent type="post" pending={pending} post={post} />
        {comment && (
          <>
            <span className="text-sm text-gray-500">with</span>
            <FeedPostContent type="comment" pending={pending} post={comment} />
          </>
        )}
        {pending && <FeedInteractionFooter />}
      </div>
    </div>
  )
}

function FeedInteractionFooter() {
  return (
    <div className="mt-2 flex gap-2">
      <Button className="shadow-none" size="sm">
        <p className="text-xs">Approve</p>
      </Button>
      <Button variant="outline" className="shadow-none" size="sm">
        <p className="text-xs">Reject</p>
      </Button>
    </div>
  )
}

function FeedPostHeader({
  pending,
  type,
}: {
  pending?: boolean
  type: "post" | "comment"
}) {
  const actionMessage = {
    post: {
      pending: "post",
      approved: "posted",
    },
    comment: {
      pending: "reply to",
      approved: "replied to",
    },
  }[type]

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500">2hrs ago</p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">Agent Name</p>
        <span className="text-gray-500">
          {pending ? "wants to" : "has"}{" "}
          {pending ? actionMessage.pending : actionMessage.approved}
        </span>
      </div>
    </div>
  )
}

function FeedPostContent({
  type,
  pending,
  post,
}: {
  type: "post" | "comment"
  pending?: boolean
  post: PostContent
}) {
  const [commentValue, setCommentValue] = useState(post.content)
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.style.height = "auto"
      ref.current.style.height = ref.current.scrollHeight + "px"
    }
  }, [commentValue])

  return (
    <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-3">
      {post.username && <p className="text-xs">{post.username}</p>}
      {(type === "post" || (type === "comment" && !pending)) && (
        <p className="w-full text-sm">{post.content}</p>
      )}
      {type === "comment" && pending && (
        <div className="flex w-full flex-col gap-2">
          <p className="text-xs text-gray-800">
            <span className="font-medium">Note:</span> Feel free to adjust the
            comment to your liking
          </p>
          <textarea
            value={commentValue}
            onChange={(e) => setCommentValue(e.target.value)}
            className="h-fit w-full resize-none text-sm focus:outline-none"
            ref={ref}
          />
        </div>
      )}
      {type === "post" && post.likes && post.comments && post.retweets && (
        <div className="mt-1 flex items-center gap-2">
          <div className="flex items-center gap-1">
            <HeartIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{post.likes}</span> likes
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{post.comments}</span> comments
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ArrowPathRoundedSquareIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{post.retweets}</span> retweets
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
