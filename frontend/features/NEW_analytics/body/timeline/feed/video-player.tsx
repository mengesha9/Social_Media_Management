"use client"
import { cn } from "@/utils/ui/utils"
import { useEffect, useRef, useState } from "react"

interface VideoPlayerProps {
  src: string
  className?: string
  autoplay?: boolean
}

export default function VideoPlayer({ src, className, autoplay = false }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isInView, setIsInView] = useState(false)
  const [hasInteracted, setHasInteracted] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsInView(entry.isIntersecting)

          // Pause video when out of view
          if (!entry.isIntersecting && videoRef.current) {
            videoRef.current.pause()
          }
        })
      },
      {
        threshold: 0.5, // Video needs to be 50% visible
        rootMargin: "100px", // Start loading 100px before entering viewport
      },
    )

    if (videoRef.current) {
      observer.observe(videoRef.current)
    }

    return () => {
      if (videoRef.current) {
        observer.unobserve(videoRef.current)
      }
    }
  }, [])

  // Handle user interaction for autoplay
  const handleInteraction = () => {
    setHasInteracted(true)
  }

  return (
    <video
      ref={videoRef}
      src={src}
      className={cn("h-auto w-full max-w-full object-contain", className)}
      controls
      playsInline
      muted={autoplay && !hasInteracted}
      preload={isInView ? "metadata" : "none"}
      onPlay={handleInteraction}
      loop={false}
    >
      Your browser does not support the video tag.
    </video>
  )
}
