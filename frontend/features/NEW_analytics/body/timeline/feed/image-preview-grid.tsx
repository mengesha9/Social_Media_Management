"use client"
import React from "react"
import { XIcon, ExternalLinkIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"

interface ImagePreviewGridProps {
  images?: File[]
  imageUrls?: Array<{ url: string; imageId?: string; id?: string }>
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
        const imageUrl = isFile ? URL.createObjectURL(item) : (item as any).url
        const imageName = isFile ? item.name : `Image ${index + 1}`
        
        return (
          <div
            key={isFile ? `${item.name}_${index}` : `${(item as any).imageId || (item as any).id || index}`}
            className="group relative overflow-hidden rounded-lg border bg-muted"
          >
            <img
              src={imageUrl}
              alt={imageName}
              className={cn(
                "w-full object-cover",
                getAspectRatio(displayImages.length, index)
              )}
            />
            {editable && (
              <div className="absolute inset-0 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="flex h-full items-center justify-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-white hover:bg-white/20"
                    onClick={(e) => {
                      e.stopPropagation()
                      window.open(imageUrl, '_blank')
                    }}
                  >
                    <ExternalLinkIcon className="size-4" />
                  </Button>
                  {onRemoveImage && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-white hover:bg-white/20"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveImage(index)
                      }}
                    >
                      <XIcon className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}