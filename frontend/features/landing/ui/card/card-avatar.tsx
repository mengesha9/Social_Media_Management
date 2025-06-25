import Image from "next/image"
import React from "react"

const CardAvatar = () => {
  return (
    <div className="flex flex-col gap-2 items-center">
      <div className="w-8 h-8 rounded-md overflow-hidden">
        <Image
          src="/branding/internal/logo.png"
          alt="Preview Interaction"
          width={32}
          height={32}
          className="object-cover"
        />
      </div>
      <div className="flex-1 w-px bg-gray-200 rounded-full" />
    </div>
  )
}

export default CardAvatar
