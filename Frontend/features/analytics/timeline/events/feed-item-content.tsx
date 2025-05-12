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
      className={`flex flex-col gap-2 rounded-md border border-gray-200 p-3 ${disabled ? "cursor-default opacity-50" : ""}`}
    >
      {post.username && <p className="text-xs">{post.username}</p>}
      <p className="w-full text-sm">{post.content}</p>
    </div>
  )
}
