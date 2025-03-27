"use client"

import { motion, MotionValue, useScroll, useTransform } from "motion/react"
import { ComponentPropsWithoutRef, FC, ReactNode, useRef } from "react"

import { cn } from "@/lib/utils"

export interface TextRevealProps extends ComponentPropsWithoutRef<"div"> {
  children: string
}

export const TextReveal: FC<TextRevealProps> = ({ children, className }) => {
  const targetRef = useRef<HTMLDivElement | null>(null)
  const { scrollYProgress } = useScroll({
    target: targetRef,
  })

  if (typeof children !== "string") {
    throw new Error("TextReveal: children must be a string")
  }

  // Clean up the input text by trimming whitespace
  const cleanedText = children.replace(/\s+/g, " ").trim()

  // Split by newlines first, then by words
  const lines = cleanedText.split("\\n").map((line) => line.trim())
  const wordsByLine = lines.map((line) =>
    line.split(" ").filter((word) => word.length > 0)
  )

  return (
    <div ref={targetRef} className={cn("relative z-0 h-[200vh]", className)}>
      <div
        className={
          "sticky left-0 top-0 flex h-[50%] w-full justify-start items-center bg-transparent py-[5rem] pl-0 sm:pl-0"
        }
      >
        <div
          ref={targetRef}
          className={
            "flex flex-col text-3xl font-bold text-black/20 dark:text-white/20 md:text-3xl lg:text-4xl xl:text-5xl"
          }
        >
          {wordsByLine.map((lineWords, lineIndex) => (
            <div
              key={lineIndex}
              className="flex flex-wrap justify-start gap-y-4 pl-0"
              style={{
                marginBottom: lineIndex < wordsByLine.length - 1 ? "128px" : 0,
              }}
            >
              {lineWords.map((word, wordIndex) => {
                // Calculate the overall progress position based on total words
                const totalWords = wordsByLine.flat().length
                const wordsBeforeThisLine = wordsByLine
                  .slice(0, lineIndex)
                  .flat().length
                const wordPosition = wordsBeforeThisLine + wordIndex

                const start = wordPosition / totalWords
                const end = start + 1 / totalWords

                return (
                  <Word
                    key={`${lineIndex}-${wordIndex}`}
                    progress={scrollYProgress}
                    range={[start, end]}
                  >
                    {word}
                  </Word>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

interface WordProps {
  children: ReactNode
  progress: MotionValue<number>
  range: [number, number]
}

const Word: FC<WordProps> = ({ children, progress, range }) => {
  const opacity = useTransform(progress, range, [0, 1])
  const isHighlighted1 = children === "grind" || children === "grind."
  const isHighlighted2 =
    children === "authentically" || children === "authentically."
  return (
    <span className="relative mr-3 md:mr-3.5">
      <span className="absolute opacity-30">{children}</span>
      <motion.span
        style={{ opacity: opacity }}
        className={cn(
          "text-black dark:text-white",
          isHighlighted1 && "text-red-500 dark:text-red-500",
          isHighlighted2 && "text-[#9153c5] dark:text-[#9153c5]"
        )}
      >
        {children}
      </motion.span>
    </span>
  )
}
