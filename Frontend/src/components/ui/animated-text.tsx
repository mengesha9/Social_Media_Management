import React, { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"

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
      className={`relative h-[clamp(1.2rem,min(9vw,calc(95vw/6)),6rem)] overflow-hidden flex items-center w-full ${className}`}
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
          className="absolute w-full text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] font-regular whitespace-nowrap text-left sm:text-center"
        >
          {texts[currentIndex]}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

export default AnimatedText
