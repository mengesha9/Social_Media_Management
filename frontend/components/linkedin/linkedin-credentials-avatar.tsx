"use client"

import { convertLinkedInUrnToUrl } from "@/lib/linkedin/convertLinkedInUrnToUrl"
import { resolveLinkedInProfilePicture } from "@/lib/linkedin/resolveLinkedInProfilePicture"
import { LinkedInCredentials } from "@squib/db"
import { UserIcon } from "lucide-react"
import { useEffect, useState } from "react"

interface LinkedInCredentialsAvatarProps {
  credentials: LinkedInCredentials
  credentialsId?: string
  size?: "sm" | "md" | "lg"
  className?: string
  showName?: boolean
  nameClassName?: string
  profileUrl?: string
  disableLink?: boolean
}

const sizeClasses = {
  sm: "h-6 w-6 text-xs",
  md: "h-8 w-8 text-sm",
  lg: "h-12 w-12 text-base",
}

function getLinkedInProfileUrl(
  credentials: LinkedInCredentials,
  profileUrl?: string,
): string | null {
  if (profileUrl) {
    return profileUrl
  }

  // Use vanityName for profile URL (the actual profile slug like "john-doe")
  // Do NOT use linkedinId as it's an internal ID that doesn't work in URLs
  if (credentials.vanityName) {
    return `https://www.linkedin.com/in/${credentials.vanityName}/`
  }

  return null
}

export function LinkedInCredentialsAvatar({
  credentials,
  credentialsId,
  size = "md",
  className = "",
  showName = false,
  nameClassName = "",
  profileUrl,
  disableLink = false,
}: LinkedInCredentialsAvatarProps) {
  const sizeClass = sizeClasses[size]
  const displayName = credentials.name || "Unknown"
  const initial = displayName.charAt(0).toUpperCase()
  const [resolvedPictureUrl, setResolvedPictureUrl] = useState<string | null>(null)
  const [isResolving, setIsResolving] = useState(false)

  const pictureUrl = convertLinkedInUrnToUrl(credentials.picture)
  const linkedInProfileUrl = getLinkedInProfileUrl(credentials, profileUrl)

  useEffect(() => {
    if (
      !pictureUrl &&
      credentials.picture &&
      credentials.picture.startsWith("urn:li:digitalmediaAsset:") &&
      credentialsId
    ) {
      setIsResolving(true)
      resolveLinkedInProfilePicture(credentialsId, credentials.picture)
        .then((url) => {
          if (url) {
            setResolvedPictureUrl(url)
          }
          setIsResolving(false)
        })
        .catch(() => {
          setIsResolving(false)
        })
    }
  }, [credentials.picture, pictureUrl, credentialsId])

  const finalPictureUrl = pictureUrl || resolvedPictureUrl

  const avatarElement = (
    <div
      className={`bg-muted text-muted-foreground flex items-center justify-center overflow-hidden rounded-full ${sizeClass} ${className}`}
    >
      {finalPictureUrl ? (
        <img
          src={finalPictureUrl}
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
        className={`${sizeClass} items-center justify-center ${finalPictureUrl ? "hidden" : "flex"}`}
      >
        {isResolving ? (
          <div className="bg-muted-foreground/20 animate-pulse rounded-full" />
        ) : (
          initial || <UserIcon className="size-4" />
        )}
      </div>
    </div>
  )

  const wrappedAvatar =
    linkedInProfileUrl && !disableLink ? (
      <a
        href={linkedInProfileUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="transition-opacity hover:opacity-80"
      >
        {avatarElement}
      </a>
    ) : (
      avatarElement
    )

  if (showName) {
    return (
      <div className="flex items-center gap-2">
        {wrappedAvatar}
        {linkedInProfileUrl && !disableLink ? (
          <a
            href={linkedInProfileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-muted-foreground hover:text-foreground hover:underline ${nameClassName}`}
          >
            {displayName}
          </a>
        ) : (
          <span className={`text-muted-foreground ${nameClassName}`}>{displayName}</span>
        )}
      </div>
    )
  }

  return wrappedAvatar
}
