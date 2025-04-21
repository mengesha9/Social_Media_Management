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
}: {
  interaction: Interaction
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center gap-4 pt-1">
        <TwitterIcon className="h-7 w-7" />
        <div className="h-full w-px rounded-full bg-gray-200" />
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <FeedInteractionHeader interaction={interaction} />
        <FeedInteractionContent
          type="post"
          username="TechInnovate"
          content="As we grow, I've been reflecting on what truly defines our company culture. Is it our commitment to innovation, our dedication to customer success, or perhaps our focus on employee well-being? I believe the strongest companies build their foundation on values that balance all three. What values do you think are non-negotiable for modern businesses?"
          likes={87}
          comments={42}
          retweets={35}
        />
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

function FeedInteractionHeader({ interaction }: { interaction: Interaction }) {
  const interactionText = {
    like: "wants to like",
    retweet: "wants to retweet",
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1 text-xs">
        <p className="text-gray-500">2hrs ago</p>
      </div>
      <div className="flex items-center gap-1 text-sm">
        <p className="font-medium">Agent Name</p>
        <span className="text-gray-500">{interactionText[interaction]}</span>
      </div>
    </div>
  )
}

function FeedInteractionContent({
  type = "post",
  username,
  content,
  likes,
  comments,
  retweets,
}: PostContent) {
  return (
    <div className="flex flex-1 flex-col gap-2 rounded-md border border-gray-200 p-3">
      {type === "post" && username && <p className="text-xs">{username}</p>}
      {type === "post" && <p className="w-full text-sm">{content}</p>}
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
