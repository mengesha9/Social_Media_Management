"use client"
import React from "react"
import { XIcon, ExternalLinkIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"

interface ImagePreviewGridProps {
  images: File[]
  onRemoveImage?: (index: number) => void
  editable?: boolean
  className?: string
}

export default function ImagePreviewGrid({ 
  images, 
  onRemoveImage, 
  editable = true,
  className 
}: ImagePreviewGridProps) {
  if (images.length === 0) return null

  const gridCols = images.length === 1 ? "grid-cols-1" : "grid-cols-2"

  return (
    <div className={cn("grid gap-2", gridCols, className)}>
      {images.map((image, index) => (
        <div
          key={`${image.name}_${index}`}
          className="group relative overflow-hidden rounded-lg border bg-muted"
        >
          <img
            src={URL.createObjectURL(image)}
            alt={image.name}
            className={cn(
              "w-full object-cover",
              images.length === 1 ? "aspect-video" : "aspect-square"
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
                    const url = URL.createObjectURL(image)
                    window.open(url, '_blank')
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
      ))}
    </div>
  )
}