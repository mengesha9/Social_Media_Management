import { ArrowPathRoundedSquareIcon } from "@heroicons/react/24/outline"
import { ChatBubbleLeftIcon, HeartIcon } from "@heroicons/react/24/outline"
import React from "react"

const CardReactions = ({
  likes = 0,
  replies = 0,
  retweets = 0,
}: {
  likes?: number
  replies?: number
  retweets?: number
}) => {
  return (
    <div className="flex flex-row items-center gap-2">
      <div className="flex flex-row items-center gap-1">
        <HeartIcon className="text-muted-foreground h-4 w-4" />
        <p className="text-muted-foreground flex flex-row items-center gap-1 text-xs font-normal">
          <span className="text-foreground text-xs font-medium">{likes}</span>{" "}
          likes
        </p>
      </div>
      <div className="flex flex-row items-center gap-1">
        <ChatBubbleLeftIcon className="text-muted-foreground h-4 w-4" />
        <p className="text-muted-foreground flex flex-row items-center gap-1 text-xs font-normal">
          <span className="text-foreground text-xs font-medium">{replies}</span>{" "}
          replies
        </p>
      </div>
      <div className="flex flex-row items-center gap-1">
        <ArrowPathRoundedSquareIcon className="text-muted-foreground h-4 w-4" />
        <p className="text-muted-foreground flex flex-row items-center gap-1 text-xs font-normal">
          <span className="text-foreground text-xs font-medium">
            {retweets}
          </span>{" "}
          retweets
        </p>
      </div>
    </div>
  )
}

export default CardReactions
