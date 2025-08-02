"use client"
import React from "react"
import { XIcon, ExternalLinkIcon, VideoIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/utils/ui/utils"

interface MediaPreviewGridProps {
  media: File[]
  onRemoveMedia?: (index: number) => void
  editable?: boolean
  className?: string
}

export default function MediaPreviewGrid({ 
  media, 
  onRemoveMedia, 
  editable = true,
  className 
}: MediaPreviewGridProps) {
  if (media.length === 0) return null

  const gridCols = media.length === 1 ? "grid-cols-1" : "grid-cols-2"

  return (
    <div className={cn("grid gap-2", gridCols, className)}>
      {media.map((file, index) => (
        <div
          key={`${file.name}_${index}`}
          className="group relative overflow-hidden rounded-lg border bg-muted"
        >
          {file.type.startsWith('video/') ? (
            <div className={cn(
              "w-full bg-muted flex items-center justify-center",
              media.length === 1 ? "aspect-video" : "aspect-square"
            )}>
              <VideoIcon className="size-12 text-muted-foreground" />
            </div>
          ) : (
            <img
              src={URL.createObjectURL(file)}
              alt={file.name}
              className={cn(
                "w-full object-cover",
                media.length === 1 ? "aspect-video" : "aspect-square"
              )}
            />
          )}
          {editable && (
            <div className="absolute inset-0 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
              <div className="flex h-full items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-white hover:bg-white/20"
                  onClick={(e) => {
                    e.stopPropagation()
                    const url = URL.createObjectURL(file)
                    window.open(url, '_blank')
                  }}
                >
                  <ExternalLinkIcon className="size-4" />
                </Button>
                {onRemoveMedia && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-white hover:bg-white/20"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemoveMedia(index)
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