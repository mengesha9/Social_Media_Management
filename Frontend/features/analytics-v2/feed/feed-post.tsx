import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import { PostContent } from "@/features/analytics-v2/analytics-content"
import {
    ArrowPathRoundedSquareIcon,
    ChatBubbleBottomCenterTextIcon,
    HeartIcon,
} from "@heroicons/react/24/outline"
import { useState } from "react"

export default function FeedPost({
  post,
  comment,
}: {
  post: PostContent
  comment?: PostContent
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center gap-4 pt-1">
        <TwitterIcon className="h-7 w-7" />
        <div className="h-full w-px rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedPostHeader />
        <FeedPostContent
          type="post"
          username={post.username}
          content={post.content}
          likes={post.likes}
          comments={post.comments}
          retweets={post.retweets}
        />
        {comment && (
          <>
            <span className="text-sm text-gray-500">with</span>
            <FeedPostContent
              type="comment"
              username={comment.username}
              content={comment.content}
            />
          </>
        )}
        <FeedInteractionFooter />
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

function FeedPostHeader() {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500">2hrs ago</p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">Agent Name</p>
        <span className="text-gray-500">wants to reply to</span>
      </div>
    </div>
  )
}

function FeedPostContent({
  type,
  username,
  content,
  likes,
  comments,
  retweets,
}: PostContent & { type: "post" | "comment" }) {
  const [commentValue, setCommentValue] = useState(content)

  return (
    <div className="flex flex-col gap-2 rounded-md border border-gray-200 p-3">
      {type === "post" && username && <p className="text-xs">{username}</p>}
      {type === "post" && <p className="w-full text-sm">{content}</p>}
      {type === "comment" && (
        <div className="flex w-full flex-col gap-2">
          <p className="text-xs text-gray-800">
            <span className="font-medium">Note:</span> Feel free to adjust the
            comment to your liking
          </p>
          <textarea
            value={commentValue}
            onChange={(e) => setCommentValue(e.target.value)}
            className="h-fit w-full resize-none text-sm focus:outline-none"
            rows={4}
          />
        </div>
      )}
      {type === "post" && likes && comments && retweets && (
        <div className="mt-1 flex items-center gap-2">
          <div className="flex items-center gap-1">
            <HeartIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{likes}</span> likes
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ChatBubbleBottomCenterTextIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{comments}</span> comments
            </p>
          </div>
          <div className="flex items-center gap-1">
            <ArrowPathRoundedSquareIcon className="h-4 w-4" />
            <p className="text-xs">
              <span className="font-medium">{retweets}</span> retweets
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
