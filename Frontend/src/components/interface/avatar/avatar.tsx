import React from "react"

interface AvatarProps {
  initials: string
}

const Avatar = ({ initials }: AvatarProps) => {
  return (
    <div className="relative w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-sm">
      {initials}
      <div className="absolute bottom-[0.1rem] right-[0.1rem] w-2 h-2 rounded-full bg-green-500"></div>
    </div>
  )
}

export default Avatar
