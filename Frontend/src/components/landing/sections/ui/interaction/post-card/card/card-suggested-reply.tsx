"use client"

import React, { useEffect, useRef } from "react"
import Typewriter from "typewriter-effect/dist/core"

// Sample texts to cycle through
const sampleTexts = [
  "Heard of Squib? Why not automate your brand growth with a network of agents?",
  "Be an early adopter and automate your brand's growth. Sending a DM now...",
  "Put your brand on autopilot. Automate posting, replying and more. Check out my profile",
]
// eslint-disable-next-line @typescript-eslint/no-unused-vars
let currentDisplayedText = ""
let currentTextIndex = 0
// eslint-disable-next-line @typescript-eslint/no-unused-vars
let isTypingComplete = false

// Global variable to store the typewriter instance
let globalTypewriterInstance: Typewriter | null = null

// Expose a function to get the current text
export function getCurrentTypewriterText(): string {
  // Always return the full text when requested (for accept button)
  return sampleTexts[currentTextIndex]
}

// Expose a function to get the typewriter instance
export function getTypewriterInstance(): Typewriter | null {
  return globalTypewriterInstance
}

// Expose a function to stop the typewriter
export function stopTypewriter(
  instance: Typewriter | null = globalTypewriterInstance
): void {
  if (instance) {
    instance.stop()

    // Get the wrapper and cursor elements
    const wrapper = document.querySelector(".typewriter-wrapper")
    const cursor = document.querySelector(".typewriter-cursor")

    // Update the wrapper with the current text (use the full text if in progress)
    if (wrapper) {
      wrapper.innerHTML = getCurrentTypewriterText()
    }

    // Hide the cursor
    if (cursor instanceof HTMLElement) {
      cursor.style.display = "none"
    }
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const CardSuggestedReply = ({ message }: { message: string }) => {
  const typewriterRef = useRef<HTMLDivElement>(null)
  const typewriterInstanceRef = useRef<Typewriter | null>(null)

  useEffect(() => {
    if (!typewriterRef.current) return

    // Initialize typewriter
    const typewriter = new Typewriter(typewriterRef.current, {
      loop: true,
      delay: 30,
      wrapperClassName: "typewriter-wrapper",
      cursorClassName: "typewriter-cursor",
    })

    // Store the instance for later use (when stopping)
    typewriterInstanceRef.current = typewriter
    globalTypewriterInstance = typewriter

    // Set up the typing sequence
    sampleTexts.forEach((text, index) => {
      // Update index at the start of typing
      typewriter.callFunction(() => {
        currentTextIndex = index
        isTypingComplete = false
        // Reset the current displayed text to empty since typing is about to start
        currentDisplayedText = ""
      })

      // Type the text (character by character)
      for (let i = 1; i <= text.length; i++) {
        const partialText = text.substring(0, i)
        typewriter.typeString(partialText.charAt(i - 1))
        typewriter.callFunction(() => {
          currentDisplayedText = partialText
        })
      }

      // Mark as complete when a text is fully typed
      typewriter.callFunction(() => {
        isTypingComplete = true
      })

      // Pause at the end of typing
      typewriter.pauseFor(3500)

      // Reset before deletion
      typewriter.callFunction(() => {
        isTypingComplete = false
      })

      // Delete the text (using faster delete speed)
      typewriter.deleteAll(10)

      // Small pause between texts
      typewriter.pauseFor(0)
    })

    // Start the typewriter
    typewriter.start()

    // Cleanup function
    return () => {
      if (typewriterInstanceRef.current) {
        typewriterInstanceRef.current.stop()
        typewriterInstanceRef.current = null
        globalTypewriterInstance = null
      }
    }
  }, [])

  return (
    <div className="bg-gray-100 border border-gray-200 rounded-xl rounded-tl-none p-3 mt-1">
      <div
        ref={typewriterRef}
        className="text-sm font-normal text-gray-700 min-h-[2.5rem]"
      ></div>
      <style jsx global>{`
        .typewriter-wrapper {
          display: inline;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .typewriter-cursor {
          display: inline;
          color: #6b7280;
          font-weight: 400;
          margin-left: 2px;
          animation: blink 0.7s infinite;
        }

        @keyframes blink {
          0% {
            opacity: 1;
          }
          50% {
            opacity: 0;
          }
          100% {
            opacity: 1;
          }
        }
      `}</style>
    </div>
  )
}

export default CardSuggestedReply
