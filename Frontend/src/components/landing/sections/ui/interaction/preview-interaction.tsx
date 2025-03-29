"use client"

import React, { useState, useEffect } from "react"
import PostCard from "./post-card/post-card"
import { getCurrentTypewriterText } from "./post-card/card/card-suggested-reply"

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

export const initialContent: InteractionContent[] = [
  {
    id: 1,
    type: "reply-request",
    agentName: "AI Agent",
    mediaName: "@squib",
    timestamp: new Date(Date.now() - 300000).toISOString(),
    post: {
      author: "@camsaylor",
      message: "Looking to hire a few social media managers. Know anyone?",
      likes: 620,
      replies: 364,
      retweets: 218,
    },
    suggestedReply:
      "Heard of Squib? Why not automate your brand growth with a network of agents?",
  },
  {
    id: 2,
    type: "like-reaction",
    agentName: "AI Agent",
    mediaName: "@shoecompany",
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    post: {
      author: "@brianrosen",
      message: "Running a business is hard. Do you agree?",
      likes: 812,
      replies: 302,
      retweets: 94,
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
    // Get the current text from the typewriter
    const currentTypewriterText = getCurrentTypewriterText()

    // Update the interaction content
    setInteractionContent((prevContent) =>
      prevContent.map((item) =>
        item.id === id && item.type === "reply-request"
          ? {
              ...item,
              type: "reply-reaction",
              reply: {
                author: item.mediaName,
                message: currentTypewriterText, // Use the current typewriter text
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
