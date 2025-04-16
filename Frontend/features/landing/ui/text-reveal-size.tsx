"use client"

import { motion, MotionValue, useTransform } from "motion/react"
import { ComponentPropsWithoutRef, FC, ReactNode } from "react"
import { cn } from "@/utils/ui/utils"

export interface TextRevealSizeProps extends ComponentPropsWithoutRef<"div"> {
  children: string
  scrollProgress: MotionValue<number>
}

export const TextRevealSize: FC<TextRevealSizeProps> = ({
  children,
  className,
  scrollProgress,
}) => {
  if (typeof children !== "string") {
    throw new Error("TextRevealSize: children must be a string")
  }

  const cleanedText = children.replace(/\s+/g, " ").trim()
  const lines = cleanedText.split("\\n").map((line) => line.trim())
  const wordsByLine = lines.map((line) =>
    line.split(" ").filter((word) => word.length > 0)
  )

  return (
    <div className={cn("relative z-0 w-full", className)}>
      <div className="flex w-full items-center justify-center pt-6 sm:pt-8">
        <div
          className={cn(
            "text-foreground/20 flex w-full max-w-4xl flex-col items-center text-lg leading-relaxed font-medium sm:text-xl md:text-2xl"
          )}
        >
          {wordsByLine.map((lineWords, lineIndex) => (
            <div
              key={lineIndex}
              className="flex flex-wrap justify-center gap-x-3 gap-y-4"
              style={{
                marginBottom: lineIndex < wordsByLine.length - 1 ? "64px" : 0,
              }}
            >
              {lineWords.map((word, wordIndex) => {
                const totalWords = wordsByLine.flat().length
                const wordsBeforeThisLine = wordsByLine
                  .slice(0, lineIndex)
                  .flat().length
                const wordPosition = wordsBeforeThisLine + wordIndex

                // Use more compressed ranges to make reveal more distinct
                // This makes each word reveal in a tighter window within the scrollProgress
                const wordFraction = 1 / totalWords
                const start = (wordPosition / totalWords) * 0.8
                const end = start + wordFraction * 1.5

                const opacity = useTransform(
                  scrollProgress,
                  [start, end],
                  [0, 1]
                )
                const scale = useTransform(
                  scrollProgress,
                  [start, end],
                  [0.9, 1.05]
                )

                const isHighlighted1 = word === "grind" || word === "grind."
                const isHighlighted2 =
                  word === "messaging" || word === "messaging."

                return (
                  <span key={wordIndex} className="relative mr-1 md:mr-2">
                    <span className="absolute opacity-30">{word}</span>
                    <motion.span
                      style={{ opacity, scale }}
                      className={cn(
                        "text-foreground inline-block",
                        isHighlighted1 && "text-red-500",
                        isHighlighted2 && "text-primary"
                      )}
                    >
                      {word}
                    </motion.span>
                  </span>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
