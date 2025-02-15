"use client"

import React, { useState, useEffect } from "react"
import PostCard from "./post-card/post-card"

export type InteractionContent = {
  id: number
  type: "reply-request" | "like-reaction" | "reply-reaction"
  agentName: string
  mediaName: string
  timestamp: string
  post: {
    author: string
    message: string
    likes: number
    replies: number
    retweets: number
  }
  suggestedReply?: string
  reply?: {
    author: string
    message: string
    likes: number
    replies: number
    retweets: number
  }
}

const initialContent: InteractionContent[] = [
  {
    id: 1,
    type: "reply-request",
    agentName: "AI Agent",
    mediaName: "@shoecompany",
    timestamp: new Date(Date.now() - 300000).toISOString(),
    post: {
      author: "@djnash",
      message:
        "The bottom of my Example shoe started peeling off after just two hours of owning them. Very disappointed with the quality!",
      likes: 100,
      replies: 25,
      retweets: 80,
    },
    suggestedReply:
      "We're sorry to hear about your experience, @djnash. We strive to provide the best quality and your feedback is important to us. Please message us privately, and we'll be happy to offer you a full refund.",
  },
  {
    id: 2,
    type: "like-reaction",
    agentName: "AI Agent",
    mediaName: "@shoecompany",
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    post: {
      author: "@alecs",
      message:
        "I absolutely love my Example shoes! They are incredibly comfortable and stylish. I've received so many compliments on them!",
      likes: 100,
      replies: 25,
      retweets: 80,
    },
  },
]

const PreviewInteraction = () => {
  const [interactionContent, setInteractionContent] = useState<
    InteractionContent[]
  >([])

  useEffect(() => {
    setInteractionContent(initialContent)
  }, [])

  const handleAccept = (id: number) => {
    setInteractionContent((prevContent) =>
      prevContent.map((item) =>
        item.id === id && item.type === "reply-request"
          ? {
              ...item,
              type: "reply-reaction",
              reply: {
                author: item.mediaName,
                message: item.suggestedReply || "No suggested reply available.",
                likes: 0,
                replies: 0,
                retweets: 0,
              },
              suggestedReply: undefined,
            }
          : item
      )
    )
  }

  const handleReject = (id: number) => {
    setInteractionContent((prevContent) =>
      prevContent.filter((item) => item.id !== id)
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row gap-2 items-center">
        <span className="text-base font-normal text-gray-950">Today</span>
        <div className="h-px bg-gray-100 w-full" />
      </div>
      {interactionContent.map((item, index) => (
        <PostCard
          key={index}
          {...item}
          onAccept={() => handleAccept(item.id)}
          onReject={() => handleReject(item.id)}
        />
      ))}
    </div>
  )
}

export default PreviewInteraction
