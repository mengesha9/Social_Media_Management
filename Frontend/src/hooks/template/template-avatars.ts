"use client"

import getPublicUrl from "@/lib/getPublicUrl"
import { useEffect } from "react"

import { useState } from "react"

const avatarImages: string[] = [
  `${getPublicUrl()}/branding/external/avatars/avatar-1.jpg`,
  `${getPublicUrl()}/branding/external/avatars/avatar-2.jpg`,
  `${getPublicUrl()}/branding/external/avatars/avatar-3.jpg`,
  `${getPublicUrl()}/branding/external/avatars/avatar-4.jpg`,
  `${getPublicUrl()}/branding/external/avatars/avatar-5.jpg`,
  `${getPublicUrl()}/branding/external/avatars/avatar-6.jpg`,
]

const useTemplateAvatars = () => {
  const [randomAvatars, setRandomAvatars] = useState<string[]>([])

  useEffect(() => {
    setRandomAvatars(avatarImages.sort(() => 0.5 - Math.random()).slice(0, 3))
  }, [])

  return { randomAvatars }
}

export default useTemplateAvatars
