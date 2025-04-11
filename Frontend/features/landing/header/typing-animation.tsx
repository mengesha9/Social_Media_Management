"use client"

import React, { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { cn } from "@/utils/ui/utils"
import { motion as motionFramer, MotionProps } from "framer-motion"
import { useRef } from "react"

interface TypingAnimationProps extends MotionProps {
  children: string
  className?: string
  delay?: number
  as?: React.ElementType
  startOnView?: boolean
  makeTypos?: boolean
}

export const TypingAnimation: React.FC<TypingAnimationProps> = ({
  children,
  className,
  delay = 0,
  as: Component = "div",
  startOnView = false,
  makeTypos = true,
  ...props
}) => {
  const MotionComponent = motionFramer.create(Component, {
    forwardMotionProps: true,
  })

  const [text, setText] = useState("")
  const [isTyping, setIsTyping] = useState(true)
  const elementRef = useRef<HTMLElement | null>(null)

  // Function to generate random two-letter mistake
  const getRandomMistake = () => {
    const letters = "abcdefghijklmnopqrstuvwxyz"
    return (
      letters.charAt(Math.floor(Math.random() * letters.length)) +
      letters.charAt(Math.floor(Math.random() * letters.length))
    )
  }

  useEffect(() => {
    if (!startOnView) {
      const startTimeout = setTimeout(() => {
        setIsTyping(true)
      }, delay)
      return () => clearTimeout(startTimeout)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => {
            setIsTyping(true)
          }, delay)
          observer.disconnect()
        }
      },
      { threshold: 0.1 }
    )

    if (elementRef.current) {
      observer.observe(elementRef.current)
    }

    return () => observer.disconnect()
  }, [delay, startOnView])

  useEffect(() => {
    // Create typing sequence letter by letter
    const letters = children.split("")
    const sequence: { text: string; delay: number }[] = []
    let currentText = ""

    // Add typing sequence for each letter
    letters.forEach((letter, index) => {
      currentText += letter

      // Add a mistake after random letters only if makeTypos is true
      if (makeTypos && Math.random() < 0.03 && index < letters.length - 1) {
        const mistakeLetters = getRandomMistake().split("")
        let mistakeText = currentText

        // Type out mistake letter by letter
        mistakeLetters.forEach((mistakeLetter) => {
          mistakeText += mistakeLetter
          sequence.push({ text: mistakeText, delay: 100 })
        })

        // Pause before starting to delete
        sequence.push({ text: mistakeText, delay: 600 })

        // Delete mistake letter by letter
        mistakeLetters.forEach(() => {
          mistakeText = mistakeText.slice(0, -1)
          sequence.push({ text: mistakeText, delay: 100 })
        })

        // Small pause after correction before continuing
        sequence.push({ text: currentText, delay: 150 })
      } else {
        sequence.push({ text: currentText, delay: 50 })
      }
    })

    let currentIndex = 0
    let timeoutId: NodeJS.Timeout

    const typeSequence = () => {
      if (currentIndex < sequence.length) {
        const { text, delay } = sequence[currentIndex]
        setText(text)
        currentIndex++
        timeoutId = setTimeout(typeSequence, delay)
      } else {
        setIsTyping(false)
      }
    }

    typeSequence()

    return () => {
      clearTimeout(timeoutId)
    }
  }, [children, makeTypos])

  return (
    <MotionComponent
      ref={elementRef}
      className={cn(
        "text-4xl leading-[5rem] font-bold tracking-[-0.02em] text-black",
        className
      )}
      {...props}
    >
      {text}
      {isTyping && (
        <motion.span
          className="text-black"
          style={{ color: "#000000" }}
          animate={{ opacity: [0, 1] }}
          transition={{ duration: 0.5, repeat: Infinity }}
        >
          |
        </motion.span>
      )}
    </MotionComponent>
  )
}
