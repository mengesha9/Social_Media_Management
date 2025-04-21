import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import { Button } from "@/components/ui/button"
import {
  ArrowPathRoundedSquareIcon,
  ChatBubbleBottomCenterTextIcon,
  HeartIcon,
} from "@heroicons/react/24/outline"
import { PostContent } from "../analytics-content"

export type Interaction = "like" | "retweet"

export default function FeedInteraction({
  interaction,
  post,
  pending,
}: {
  interaction: Interaction
  post: PostContent
  pending: boolean
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center gap-4 pt-1 w-fit">
        <TwitterIcon className="h-7 w-7" />
        <div className="h-full w-px rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedInteractionHeader interaction={interaction} pending={pending} />
        <FeedInteractionContent type="post" post={post} />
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

function FeedInteractionHeader({
  interaction,
  pending,
}: {
  interaction: Interaction
  pending: boolean
}) {
  const actionMessage = {
    like: {
      pending: "wants to like",
      approved: "liked",
    },
    retweet: {
      pending: "wants to retweet",
      approved: "retweeted",
    },
  }[interaction]

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500">2hrs ago</p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">Agent Name</p>
        <span className="text-gray-500">
          {pending ? actionMessage.pending : actionMessage.approved}
        </span>
      </div>
    </div>
  )
}

function FeedInteractionContent({
  type = "post",
  post,
}: {
  type: "post" | "comment"
  post: PostContent
}) {
  return (
    <div className="flex flex-1 flex-col gap-2 rounded-md border border-gray-200 p-3">
      {type === "post" && post.username && (
        <p className="text-xs">{post.username}</p>
      )}
      {type === "post" && <p className="w-full text-sm">{post.content}</p>}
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
