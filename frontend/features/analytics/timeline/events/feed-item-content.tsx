import React from "react"

export default function FeedItemContent({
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
      className={`bg-background-elevated flex flex-col gap-2 rounded-md border p-3 ${disabled ? "cursor-default opacity-50" : ""}`}
    >
      {post.username && <p className="text-xs">{post.username}</p>}
      <p className="w-full text-sm break-words whitespace-pre-wrap">
        {post.content}
      </p>
    </div>
  )
}
