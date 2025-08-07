"use client"
import React, { useState } from "react"
import { XIcon, ExternalLinkIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"
import VideoPlayer from "./video-player"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"

interface ImagePreviewGridProps {
  images?: File[]
  imageUrls?: Array<{ url: string; imageId?: string; id?: string; mimeType?: string }>
  onRemoveImage?: (index: number) => void
  editable?: boolean
  className?: string
}

export default function ImagePreviewGrid({ 
  images = [],
  imageUrls = [],
  onRemoveImage, 
  editable = true,
  className 
}: ImagePreviewGridProps) {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<number | null>(null)
  
  // Use images if provided (for pending posts), otherwise use imageUrls (for approved posts)
  const displayImages = images.length > 0 ? images : imageUrls
  
  if (displayImages.length === 0) return null

  // Smart grid layout based on number of images
  const getGridLayout = (count: number) => {
    switch (count) {
      case 1:
        return "grid-cols-1"
      case 2:
        return "grid-cols-2"
      case 3:
        return "grid-cols-2 [&>:last-child]:col-span-2"
      case 4:
        return "grid-cols-2"
      default:
        return "grid-cols-2"
    }
  }

  const getAspectRatio = (count: number, index: number) => {
    if (count === 1) return "aspect-video"
    if (count === 3 && index === 2) return "aspect-video" // Last image in 3-image layout
    return "aspect-square"
  }

  return (
    <div className={cn("grid gap-2", getGridLayout(displayImages.length), className)}>
      {displayImages.map((item, index) => {
        // Handle both File objects and URL objects
        const isFile = item instanceof File
        const mediaUrl = isFile ? URL.createObjectURL(item) : (item as any).url
        const mediaName = isFile ? item.name : `Media ${index + 1}`
        const mimeType = isFile ? item.type : (item as any).mimeType
        const isVideo = mimeType?.startsWith('video/') || mediaUrl?.includes('.mp4')
        
        return (
          <div
            key={isFile ? `${item.name}_${index}` : `${(item as any).imageId || (item as any).id || index}`}
            className="group relative overflow-hidden rounded-lg border bg-muted"
          >
            {isVideo ? (
              <VideoPlayer
                src={mediaUrl}
                className={getAspectRatio(displayImages.length, index)}
              />
            ) : (
              <img
                src={mediaUrl}
                alt={mediaName}
                className={cn(
                  "w-full object-contain",
                  getAspectRatio(displayImages.length, index)
                )}
              />
            )}
            {editable && (
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-7 w-7 bg-black/60 text-white hover:bg-black/80 backdrop-blur-sm"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.open(mediaUrl, '_blank')
                  }}
                >
                  <ExternalLinkIcon className="size-3" />
                </Button>
                {onRemoveImage && (
                  <Popover 
                    open={deleteConfirmOpen === index} 
                    onOpenChange={(open) => setDeleteConfirmOpen(open ? index : null)}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="h-7 w-7 bg-black/60 text-white hover:bg-black/80 backdrop-blur-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                        }}
                      >
                        <XIcon className="size-3" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent 
                      className="w-auto p-3" 
                      side="bottom" 
                      align="end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-col gap-2">
                        <p className="text-sm font-medium">Remove media?</p>
                        <p className="text-xs text-muted-foreground">This action cannot be undone.</p>
                        <div className="flex gap-2 mt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeleteConfirmOpen(null)
                            }}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={(e) => {
                              e.stopPropagation()
                              onRemoveImage(index)
                              setDeleteConfirmOpen(null)
                            }}
                          >
                            <Trash2Icon className="size-3 mr-1" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}