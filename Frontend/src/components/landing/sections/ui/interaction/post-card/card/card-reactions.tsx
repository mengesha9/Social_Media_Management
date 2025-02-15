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
    <div className="flex flex-row gap-2 items-center">
      <div className="flex flex-row gap-1 items-center">
        <HeartIcon className="w-4 h-4 text-gray-600" />
        <p className="flex flex-row gap-1 items-center text-xs font-normal text-gray-600">
          <span className="font-medium text-xs text-gray-950">{likes}</span>{" "}
          likes
        </p>
      </div>
      <div className="flex flex-row gap-1 items-center">
        <ChatBubbleLeftIcon className="w-4 h-4 text-gray-600" />
        <p className="flex flex-row gap-1 items-center text-xs font-normal text-gray-600">
          <span className="font-medium text-xs text-gray-950">{replies}</span>{" "}
          replies
        </p>
      </div>
      <div className="flex flex-row gap-1 items-center">
        <ArrowPathRoundedSquareIcon className="w-4 h-4 text-gray-600" />
        <p className="flex flex-row gap-1 items-center text-xs font-normal text-gray-600">
          <span className="font-medium text-xs text-gray-950">{retweets}</span>{" "}
          retweets
        </p>
      </div>
    </div>
  )
}

export default CardReactions
