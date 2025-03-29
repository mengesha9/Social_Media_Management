import React from "react"
import CardReactions from "./card-reactions"

const CardPost = ({
  author,
  message,
  likes,
  replies,
  retweets,
  children,
  isReply,
}: {
  author: string
  message: string
  isReply?: boolean
  likes?: number
  replies?: number
  retweets?: number
  children?: React.ReactNode
}) => {
  return (
    <div className="flex flex-col gap-2">
      <div
        className={`flex flex-col gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.1)] border border-gray-200 rounded-lg p-3 pb-4 flex-1 ${isReply ? "bg-blue-50" : ""}`}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-normal text-gray-600">{author}</span>
            <p className="text-sm font-normal text-gray-700 break-words whitespace-pre-wrap">
              {message}
            </p>
          </div>
          <CardReactions likes={likes} replies={replies} retweets={retweets} />
        </div>
        {children}
      </div>
    </div>
  )
}

export default CardPost
