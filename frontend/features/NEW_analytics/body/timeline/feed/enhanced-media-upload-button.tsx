"use client"
import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { ImagePlusIcon } from "lucide-react"
import MediaLibraryPopover from "./media-library-popover"
import { UserMedia } from "@/fetches/user/getUserMedia"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
import { toast } from "@/utils/toast"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"

interface EnhancedMediaUploadButtonProps {
  media: File[]
  onMediaChange: (media: File[]) => void
  onUpload?: () => Promise<void>
  disabled?: boolean
}

export default function EnhancedMediaUploadButton({
  media = [],
  onMediaChange,
  onUpload,
  disabled,
}: EnhancedMediaUploadButtonProps) {
  const { agentData } = useAgentAnalytics()
  
  // Define accepted media types based on client
  const acceptedMediaTypes: Record<string, string[]> = agentData?.client === "linkedin" 
    ? {
        "image/png": [".png"],
        "image/jpeg": [".jpg", ".jpeg"],
      }
    : {
        "image/png": [".png"],
        "image/jpeg": [".jpg", ".jpeg"],
        "image/gif": [".gif"],
        "image/webp": [".webp"],
        "video/mp4": [".mp4"],
      }
  const handleMediaLibrarySelect = async (selectedMedia: UserMedia[]) => {
    console.log("[EnhancedMediaUploadButton] handleMediaLibrarySelect called with", selectedMedia.length, "media items")
    if (selectedMedia.length === 0) return

    try {
      // Convert selected UserMedia to File objects by fetching the signed URLs
      const filesFromMedia = await Promise.all(
        selectedMedia.map(async (mediaItem) => {
          if (!mediaItem.signedUrl) {
            throw new Error(`No signed URL for media: ${mediaItem.name}`)
          }

          const response = await fetch(mediaItem.signedUrl)
          if (!response.ok) {
            throw new Error(`Failed to fetch media: ${mediaItem.name}`)
          }

          const blob = await response.blob()
          // Create a File object from the blob
          const file = new File([blob], mediaItem.name, {
            type: mediaItem.mimeType,
            lastModified: new Date(mediaItem.createdAt).getTime(),
          })

          return file
        })
      )

      // Add the selected media files to the current media array
      const newMedia = [...media, ...filesFromMedia]
      
      // Limit to 4 files max (matching the original upload button constraint)
      if (newMedia.length > 4) {
        toast({
          title: "Too many files",
          description: "You can only add up to 4 files",
          variant: "destructive",
        })
        return
      }

      console.log("[EnhancedMediaUploadButton] Calling onMediaChange with", newMedia.length, "files")
      onMediaChange(newMedia)

      toast({
        title: "Media added",
        description: `${selectedMedia.length} media file${selectedMedia.length === 1 ? '' : 's'} added successfully`,
      })
    } catch (error) {
      console.error("Error adding media from library:", error)
      toast({
        title: "Error",
        description: "Failed to add media from library",
        variant: "destructive",
      })
    }
  }

  return (
    <MediaLibraryPopover
      onMediaSelect={handleMediaLibrarySelect}
      disabled={disabled}
      acceptedMediaTypes={acceptedMediaTypes}
      trigger={
        <Button variant="ghost" size="sm" className="gap-1" disabled={disabled}>
          <ImagePlusIcon className="size-4" />
          {media.length > 0 && <span className="text-xs">({media.length})</span>}
        </Button>
      }
    />
  )
}