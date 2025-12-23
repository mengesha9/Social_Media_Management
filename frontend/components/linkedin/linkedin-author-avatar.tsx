"use client"

import { getLinkedInAuthorById } from "@/fetches/linkedin/getLinkedInAuthorById"
import { getLinkedInAuthorByUrl } from "@/fetches/linkedin/getLinkedInAuthorByUrl"
import { useEffect, useState } from "react"

interface LinkedInAuthorAvatarProps {
  authorId?: string
  authorName: string
  authorUrl?: string
  size?: "sm" | "md" | "lg"
  className?: string
}

const sizeClasses = {
  sm: "h-6 w-6 text-xs",
  md: "h-8 w-8 text-sm",
  lg: "h-12 w-12 text-base",
}

export function LinkedInAuthorAvatar({
  authorId,
  authorName,
  authorUrl,
  size = "md",
  className = "",
}: LinkedInAuthorAvatarProps) {
  const [avatar, setAvatar] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (authorId && authorId.trim() !== "") {
      getLinkedInAuthorById(authorId)
        .then((result) => {
          const author = result.data as { avatar?: string | null } | null
          if (author?.avatar) {
            setAvatar(author.avatar)
          }
          setLoading(false)
        })
        .catch(() => {
          setLoading(false)
        })
    } else if (authorUrl) {
      getLinkedInAuthorByUrl(authorUrl)
        .then((result) => {
          const author = result.data as { avatar?: string | null } | null
          if (author?.avatar) {
            setAvatar(author.avatar)
          }
          setLoading(false)
        })
        .catch(() => {
          setLoading(false)
        })
    } else {
      setLoading(false)
    }
  }, [authorId, authorUrl, authorName])

  const sizeClass = sizeClasses[size]
  const displayName = authorName || "Unknown"
  const initial = displayName.charAt(0).toUpperCase()

  const avatarContent = (
    <>
      {!loading && avatar ? (
        <img
          src={avatar}
          alt={displayName}
          className={`${sizeClass} rounded-full object-cover`}
          onError={(e) => {
            const target = e.currentTarget as HTMLImageElement
            target.style.display = "none"
            const fallback = target.nextElementSibling as HTMLElement
            if (fallback) fallback.style.display = "flex"
          }}
        />
      ) : null}
      <div
        className={`${sizeClass} items-center justify-center ${avatar && !loading ? "hidden" : "flex"}`}
      >
        {loading ? <div className="bg-muted-foreground/20 animate-pulse rounded-full" /> : initial}
      </div>
    </>
  )

  const avatarElement = (
    <div
      className={`bg-muted text-muted-foreground flex items-center justify-center overflow-hidden rounded-full ${sizeClass} ${className}`}
    >
      {avatarContent}
    </div>
  )

  if (authorUrl) {
    return (
      <a
        href={authorUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="transition-opacity hover:opacity-80"
      >
        {avatarElement}
      </a>
    )
  }

  return avatarElement
}
