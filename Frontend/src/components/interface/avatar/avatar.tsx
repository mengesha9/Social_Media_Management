"use client"
import { useState } from "react"
import Image from "next/image"

interface AvatarProps {
  initials: string
  onlineStatus?: null | boolean
  src?: string
}

const Avatar = ({ initials, src, onlineStatus = true }: AvatarProps) => {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageError, setImageError] = useState(false)

  return (
    <div className="relative w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-sm">
      {src && !imageError && (
        <Image
          src={src}
          alt="Avatar"
          width={40}
          height={40}
          className={`w-full h-full rounded-full ${imageLoaded ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageError(true)}
        />
      )}
      {(!src || !imageLoaded || imageError) && initials}
      {onlineStatus && (
        <div className="absolute bottom-[0.1rem] right-[0.1rem] w-2 h-2 rounded-full bg-green-500"></div>
      )}
      {onlineStatus === false && (
        <div className="absolute bottom-[0.1rem] right-[0.1rem] w-2 h-2 rounded-full bg-gray-500"></div>
      )}
    </div>
  )
}

export default Avatar
