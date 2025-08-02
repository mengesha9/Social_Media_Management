"use client"
import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { ImagePlusIcon, XIcon, ExternalLinkIcon, VideoIcon } from "lucide-react"
import { FileRejection, useDropzone } from "react-dropzone"
import { toast } from "@/utils/toast"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

// Media upload constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_GIF_SIZE = 15 * 1024 * 1024 // 15MB
const MAX_VIDEO_SIZE = 512 * 1024 * 1024 // 512MB
const MAX_MEDIA_COUNT = 4 // Twitter allows 4 photos, 1 GIF, or 1 video
const ACCEPTED_IMAGE_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
}
const ACCEPTED_VIDEO_TYPES = {
  "video/mp4": [".mp4"],
  "video/quicktime": [".mov"],
}

const formatFileSize = (size: number) => {
  if (size < 1024) {
    return `${size}B`
  } else if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(0)}KB`
  } else if (size < 1024 * 1024 * 1024) {
    return `${(size / 1024 / 1024).toFixed(0)}MB`
  } else {
    return `${(size / 1024 / 1024 / 1024).toFixed(0)}GB`
  }
}

interface MediaUploadButtonProps {
  media: File[]
  onMediaChange: (media: File[]) => void
  disabled?: boolean
}

export default function MediaUploadButton({ media, onMediaChange, disabled }: MediaUploadButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  
  const hasVideo = media.some(file => file.type.startsWith('video/'))
  const hasGif = media.some(file => file.type === 'image/gif')
  const hasImages = media.some(file => file.type.startsWith('image/') && file.type !== 'image/gif')

  const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    // Handle rejected files
    const errorCounts = {
      "file-too-large": 0,
      "file-too-small": 0,
      "file-not-supported": 0,
      duplicates: 0,
      other: 0,
    }

    rejectedFiles.forEach((rejection) => {
      const errorCode = rejection.errors[0].code
      if (errorCode in errorCounts) {
        errorCounts[errorCode as keyof typeof errorCounts]++
      } else {
        errorCounts["other"]++
      }
    })

    if (acceptedFiles.length > 0) {
      // Check media type constraints
      const newVideos = acceptedFiles.filter(f => f.type.startsWith('video/'))
      const newGifs = acceptedFiles.filter(f => f.type === 'image/gif')
      const newImages = acceptedFiles.filter(f => f.type.startsWith('image/') && f.type !== 'image/gif')
      
      // Twitter constraints: 4 photos OR 1 GIF OR 1 video
      if (hasVideo || newVideos.length > 0) {
        if (newVideos.length > 1 || media.length > 0 || acceptedFiles.length > 1) {
          toast({
            title: "Media limit exceeded",
            description: "You can only upload 1 video per post",
            variant: "destructive",
          })
          return
        }
      } else if (hasGif || newGifs.length > 0) {
        if (newGifs.length > 1 || media.length > 0 || acceptedFiles.length > 1) {
          toast({
            title: "Media limit exceeded", 
            description: "You can only upload 1 GIF per post",
            variant: "destructive",
          })
          return
        }
      } else if (media.length + acceptedFiles.length > MAX_MEDIA_COUNT) {
        toast({
          title: "Too many images",
          description: `You can only add up to ${MAX_MEDIA_COUNT} images`,
          variant: "destructive",
        })
        return
      }

      const newMedia = acceptedFiles.filter(
        (file) => !media.some((f) => f.name === file.name && f.size === file.size),
      )

      if (newMedia.length === 0) {
        errorCounts["duplicates"] += acceptedFiles.length
      } else if (newMedia.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newMedia.length
        errorCounts["duplicates"] += duplicateCount
      }

      // Helper to check media validity
      const checkMediaValidity = async (file: File): Promise<File | null> => {
        // Check file size
        if (file.type === 'image/gif' && file.size > MAX_GIF_SIZE) {
          errorCounts["file-too-large"]++
          return null
        } else if (file.type.startsWith('video/') && file.size > MAX_VIDEO_SIZE) {
          errorCounts["file-too-large"]++
          return null
        } else if (file.type.startsWith('image/') && file.type !== 'image/gif' && file.size > MAX_IMAGE_SIZE) {
          errorCounts["file-too-large"]++
          return null
        }

        // For images, check dimensions
        if (file.type.startsWith('image/') && file.type !== 'image/gif') {
          return new Promise<File | null>((resolve) => {
            const img = new Image()
            img.src = URL.createObjectURL(file)
            img.onload = () => {
              // Images should be at least 32x32
              if (img.width < 32 || img.height < 32) {
                errorCounts["file-too-small"]++
                resolve(null)
              } else {
                resolve(file)
              }
            }
            img.onerror = () => {
              errorCounts["other"]++
              resolve(null)
            }
          })
        }
        
        // For GIFs, check dimensions
        if (file.type === 'image/gif') {
          return new Promise<File | null>((resolve) => {
            const img = new Image()
            img.src = URL.createObjectURL(file)
            img.onload = () => {
              // GIF resolution should be <= 1280x1080
              if (img.width > 1280 || img.height > 1080) {
                errorCounts["file-too-large"]++
                resolve(null)
              } else {
                resolve(file)
              }
            }
            img.onerror = () => {
              errorCounts["other"]++
              resolve(null)
            }
          })
        }

        // For videos, we'll accept them if they pass size check
        // Video dimension/codec validation would be done server-side
        return file
      }
      
      const checkedMedia = await Promise.all(newMedia.map((file) => checkMediaValidity(file)))
      const validMedia = checkedMedia.filter((media): media is File => !!media)
      
      onMediaChange([...media, ...validMedia])
    }

    // Handle duplicates separately with a warning toast
    if (errorCounts["duplicates"] > 0) {
      toast({
        title: "Duplicate images detected",
        variant: "warning",
        description: (
          <span className="text-xs">
            {errorCounts["duplicates"]} image{errorCounts["duplicates"] === 1 ? " was" : "s were"} already uploaded and {errorCounts["duplicates"] === 1 ? "has" : "have"} been skipped.
          </span>
        ),
      })
    }
    
    // Handle other errors with descriptive toast
    const otherErrorCount = Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0) - errorCounts["duplicates"]
    if (otherErrorCount > 0) {
      toast({
        title: "Media upload error",
        variant: "destructive",
        description: (
          <span className="flex flex-col text-xs">
            {errorCounts["file-too-large"] > 0 && (
              <span>
                {errorCounts["file-too-large"]} file{errorCounts["file-too-large"] === 1 ? " was" : "s were"} too large
              </span>
            )}
            {errorCounts["file-too-small"] > 0 && (
              <span>
                {errorCounts["file-too-small"]} file{errorCounts["file-too-small"] === 1 ? " was" : "s were"} too small
              </span>
            )}
            {errorCounts["file-not-supported"] > 0 && (
              <span>
                {errorCounts["file-not-supported"]} file{errorCounts["file-not-supported"] === 1 ? " was" : "s were"} not supported
              </span>
            )}
            {errorCounts["other"] > 0 && (
              <span>
                {errorCounts["other"]} file{errorCounts["other"] === 1 ? "" : "s"} failed to process
              </span>
            )}
          </span>
        ),
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {...ACCEPTED_IMAGE_TYPES, ...ACCEPTED_VIDEO_TYPES},
    maxSize: MAX_VIDEO_SIZE, // Use the largest size limit
    multiple: true,
  })

  const removeMedia = (index: number) => {
    const newMedia = media.filter((_, i) => i !== index)
    onMediaChange(newMedia)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1"
          disabled={disabled}
        >
          <ImagePlusIcon className="size-4" />
          {media.length > 0 && <span className="text-xs">({media.length})</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add Media</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div
            {...getRootProps()}
            className={`flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-primary/50"
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-2">
              <div className="flex gap-2">
                <ImagePlusIcon className="text-muted-foreground size-10" />
                <VideoIcon className="text-muted-foreground size-10" />
              </div>
              <p className="text-muted-foreground text-sm">
                {isDragActive ? "Drop media here" : "Drag & drop images or videos, or click to select"}
              </p>
              <p className="text-muted-foreground text-xs">
                {hasVideo || hasGif ? (
                  hasVideo ? "1 video added • MP4, MOV (max 512MB)" : "1 GIF added (max 15MB)"
                ) : (
                  `Up to ${MAX_MEDIA_COUNT} images • PNG, JPEG, GIF, WebP • 1 video (MP4, MOV)`
                )}
              </p>
              <p className="text-muted-foreground text-xs">
                Images: max 5MB • GIFs: max 15MB, ≤1280x1080 • Videos: max 512MB
              </p>
            </div>
          </div>

          {media.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              {media.map((file, index) => (
                <div key={`${file.name}_${index}`} className="group relative overflow-hidden rounded-lg border">
                  {file.type.startsWith('video/') ? (
                    <div className="aspect-video w-full bg-muted flex items-center justify-center">
                      <VideoIcon className="size-12 text-muted-foreground" />
                    </div>
                  ) : (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="aspect-video w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex h-full items-center justify-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-white hover:bg-white/20"
                        onClick={() => {
                          const url = URL.createObjectURL(file)
                          window.open(url, '_blank')
                        }}
                      >
                        <ExternalLinkIcon className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-white hover:bg-white/20"
                        onClick={() => removeMedia(index)}
                      >
                        <XIcon className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <p className="text-xs text-white truncate">{file.name}</p>
                    <p className="text-xs text-white/80">{formatFileSize(file.size)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setIsOpen(false)}>
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}