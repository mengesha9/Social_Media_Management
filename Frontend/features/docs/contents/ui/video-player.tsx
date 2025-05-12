"use client"

import dynamic from "next/dynamic"

// Dynamically import ReactPlayer to ensure it's only loaded on the client
const ReactPlayer = dynamic(() => import("react-player/lazy"), { ssr: false })

export default function VideoPlayer({
  url,
  autoPlay,
}: {
  url: string
  autoPlay: boolean
}) {
  return (
    <ReactPlayer
      url={url}
      width="100%"
      height="402px"
      muted={true}
      playing={autoPlay}
      loop={true}
    />
  )
}
