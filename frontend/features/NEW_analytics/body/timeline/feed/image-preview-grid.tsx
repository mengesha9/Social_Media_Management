"use client"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/utils/ui/utils"
import { ExternalLinkIcon, Loader2Icon, Trash2Icon, XIcon } from "lucide-react"
import { useState } from "react"
import VideoPlayer from "./video-player"

interface ImagePreviewGridProps {
  images?: File[]
  imageUrls?: Array<{ url: string; imageId?: string; id?: string; mimeType?: string }>
  onRemoveImage?: (index: number) => void
  editable?: boolean
  className?: string
  imageGeneratingCount?: number
}

export default function ImagePreviewGrid({
  images = [],
  imageUrls = [],
  onRemoveImage,
  editable = true,
  className,
  imageGeneratingCount = 0,
}: ImagePreviewGridProps) {
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<number | null>(null)

  // Use images if provided (for pending posts), otherwise use imageUrls (for approved posts)
  const displayImages = images.length > 0 ? images : imageUrls

  // Show loading placeholders only if images are being generated AND no images are present yet
  // Prioritize showing actual images over loading placeholders
  // Ensure imageGeneratingCount is a valid number
  const validImageGeneratingCount =
    typeof imageGeneratingCount === "number" ? imageGeneratingCount : 0
  const showLoadingPlaceholders = validImageGeneratingCount > 0 && displayImages.length === 0

  // Debug: Log when we should show loading
  if (process.env.NODE_ENV === "development" && imageGeneratingCount !== undefined) {
    console.log(
      "[ImagePreviewGrid] imageGeneratingCount:",
      imageGeneratingCount,
      "displayImages.length:",
      displayImages.length,
      "showLoadingPlaceholders:",
      showLoadingPlaceholders,
    )
  }

  // If we have images, always show them (even if imageGeneratingCount is still set)
  if (displayImages.length === 0 && !showLoadingPlaceholders) return null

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

  // Determine grid layout based on actual images or loading placeholders
  const itemCount = showLoadingPlaceholders ? validImageGeneratingCount : displayImages.length

  return (
    <div className={cn("grid gap-2", getGridLayout(itemCount), className)}>
      {showLoadingPlaceholders
        ? // Show loading placeholders
          Array.from({ length: validImageGeneratingCount }).map((_, index) => (
            <div
              key={`loading-${index}`}
              className={cn(
                "bg-muted/50 border-muted-foreground/20 flex items-center justify-center rounded-lg border-2 border-dashed",
                getAspectRatio(itemCount, index),
              )}
            >
              <div className="text-muted-foreground flex flex-col items-center gap-2">
                <Loader2Icon className="size-6 animate-spin" />
                <p className="text-xs">Generating image...</p>
              </div>
            </div>
          ))
        : // Show actual images
          displayImages.map((item, index) => {
            // Handle both File objects and URL objects
            const isFile = item instanceof File
            const mediaUrl = isFile ? URL.createObjectURL(item) : (item as any).url
            const mediaName = isFile ? item.name : `Media ${index + 1}`
            const mimeType = isFile ? item.type : (item as any).mimeType
            const isVideo = mimeType?.startsWith("video/") || mediaUrl?.includes(".mp4")

            return (
              <div
                key={
                  isFile
                    ? `${item.name}_${index}`
                    : `${(item as any).imageId || (item as any).id || index}`
                }
                className={cn(
                  "group bg-muted relative overflow-hidden rounded-lg border",
                  getAspectRatio(displayImages.length, index),
                )}
              >
                {isVideo ? (
                  <VideoPlayer src={mediaUrl} className="h-full w-full object-contain" />
                ) : (
                  <img src={mediaUrl} alt={mediaName} className="h-full w-full object-contain" />
                )}
                {editable && (
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <Button
                      variant="secondary"
                      size="icon"
                      className="h-7 w-7 bg-black/60 text-white backdrop-blur-sm hover:bg-black/80"
                      onClick={(e) => {
                        e.stopPropagation()
                        window.open(mediaUrl, "_blank")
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
                            className="h-7 w-7 bg-black/60 text-white backdrop-blur-sm hover:bg-black/80"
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
                            <p className="text-muted-foreground text-xs">
                              This action cannot be undone.
                            </p>
                            <div className="mt-1 flex gap-2">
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
                                <Trash2Icon className="mr-1 size-3" />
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
