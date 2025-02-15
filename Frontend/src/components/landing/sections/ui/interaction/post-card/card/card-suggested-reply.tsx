"use client"

import React from "react"
import { TypingAnimation } from "@/components/ui/typing-animation"

const CardSuggestedReply = ({ message }: { message: string }) => {
  return (
    <div className="bg-gray-100 border border-gray-200 rounded-xl rounded-tl-none p-3 mt-1">
      <TypingAnimation
        duration={60}
        className="text-sm font-normal text-gray-700"
        startOnView
      >
        {message}
      </TypingAnimation>
    </div>
  )
}

export default CardSuggestedReply
