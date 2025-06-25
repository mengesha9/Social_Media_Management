import React, { useState, useEffect } from "react"
import { motion, AnimatePresence } from "motion/react"

interface AnimatedTextProps {
  texts: string[]
  className?: string
}

const AnimatedText: React.FC<AnimatedTextProps> = ({
  texts,
  className = "",
}) => {
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % texts.length)
    }, 1500) // Timing

    return () => clearInterval(interval)
  }, [texts.length])

  return (
    <div
      className={`relative flex h-[clamp(2rem,min(14vw,calc(95vw/4)),8rem)] w-full items-center overflow-hidden ${className}`}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={currentIndex}
          initial={{ y: "-100%" }}
          animate={{ y: "0%" }}
          exit={{ y: "100%" }}
          transition={{
            duration: 0.5,
            ease: "easeInOut",
          }}
          className="font-regular absolute w-full text-left text-[clamp(1.5rem,min(12vw,calc(95vw/6)),5rem)] whitespace-nowrap sm:text-center"
        >
          {texts[currentIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export default AnimatedText
