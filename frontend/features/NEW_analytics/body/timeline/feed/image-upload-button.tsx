"use client"
import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { ImagePlusIcon, XIcon, ExternalLinkIcon } from "lucide-react"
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
const MAX_MEDIA_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_MEDIA_COUNT = 4
const ACCEPTED_MEDIA_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
  "video/mp4": [".mp4"],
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
  onUpload?: () => Promise<void>
  disabled?: boolean
}

export default function MediaUploadButton({
  media = [],
  onMediaChange,
  onUpload,
  disabled,
}: MediaUploadButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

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
      if (media.length + acceptedFiles.length > MAX_MEDIA_COUNT) {
        toast({
          title: "Too many files",
          description: `You can only add up to ${MAX_MEDIA_COUNT} files`,
          variant: "destructive",
        })
        return
      }

      const newFiles = acceptedFiles.filter(
        (file) => !media.some((f: File) => f.name === file.name && f.size === file.size),
      )

      if (newFiles.length === 0) {
        errorCounts["duplicates"] += acceptedFiles.length
      } else if (newFiles.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newFiles.length
        errorCounts["duplicates"] += duplicateCount
      }

      // Helper to validate media files
      const validateMediaFile = (file: File) =>
        new Promise<File | null>((resolve) => {
          if (file.type.startsWith("image/")) {
            // For images, check dimensions
            const img = new Image()
            img.src = URL.createObjectURL(file)
            img.onload = () => {
              if (img.width < 400 || img.height < 400) {
                errorCounts["file-too-small"]++
                resolve(null)
              } else if (img.width > 8000 || img.height > 8000) {
                errorCounts["file-too-large"]++
                resolve(null)
              } else {
                resolve(file)
              }
            }
            img.onerror = () => {
              toast({
                title: "Error loading image",
                description: "Please try again with a different image.",
                variant: "destructive",
              })
              errorCounts["other"]++
              resolve(null)
            }
          } else if (file.type.startsWith("video/")) {
            // For videos, just accept them (size is already checked by dropzone)
            resolve(file)
          } else {
            errorCounts["file-not-supported"]++
            resolve(null)
          }
        })

      const validatedFiles = await Promise.all(newFiles.map((file) => validateMediaFile(file)))
      const validFiles = validatedFiles.filter((file): file is File => !!file)

      onMediaChange([...media, ...validFiles])
    }

    // Handle duplicates separately with a warning toast
    if (errorCounts["duplicates"] > 0) {
      toast({
        title: "Duplicate files detected",
        variant: "warning",
        description: (
          <span className="text-xs">
            {errorCounts["duplicates"]} file{errorCounts["duplicates"] === 1 ? " was" : "s were"}{" "}
            already uploaded and {errorCounts["duplicates"] === 1 ? "has" : "have"} been skipped.
          </span>
        ),
      })
    }

    // Handle other errors with destructive toast
    const otherErrorCount =
      Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0) - errorCounts["duplicates"]
    if (otherErrorCount > 0) {
      toast({
        title: "Media upload error",
        variant: "destructive",
        description: "Some files could not be uploaded. Check file size and format.",
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_MEDIA_TYPES,
    maxSize: MAX_MEDIA_SIZE,
    multiple: true,
  })

  const removeMedia = (index: number) => {
    const newMedia = media.filter((_: File, i: number) => i !== index)
    onMediaChange(newMedia)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1" disabled={disabled}>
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
              <ImagePlusIcon className="text-muted-foreground size-10" />
              <p className="text-muted-foreground text-sm">
                {isDragActive
                  ? "Drop the files here"
                  : "Drag & drop files here, or click to select"}
              </p>
              <p className="text-muted-foreground text-xs">
                Up to {MAX_MEDIA_COUNT} files • PNG, JPEG, GIF, WebP, MP4 (max{" "}
                {(MAX_MEDIA_SIZE / 1024 / 1024).toFixed(0)}MB)
              </p>
            </div>
          </div>

          {media.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              {media.map((file: File, index: number) => (
                <div
                  key={`${file.name}_${index}`}
                  className="group relative overflow-hidden rounded-lg border"
                >
                  {file.type.startsWith("image/") ? (
                    <img
                      src={URL.createObjectURL(file)}
                      alt={file.name}
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <video
                      src={URL.createObjectURL(file)}
                      className="aspect-video w-full object-cover"
                      muted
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
                          window.open(url, "_blank")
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
                  <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <p className="truncate text-xs text-white">{file.name}</p>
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
            <Button
              onClick={async () => {
                console.log(
                  "[MediaUploadButton] Done clicked, onUpload:",
                  !!onUpload,
                  "media:",
                  media.length,
                )
                if (onUpload && media.length > 0) {
                  setIsUploading(true)
                  try {
                    console.log("[MediaUploadButton] Calling onUpload...")
                    await onUpload()
                    console.log("[MediaUploadButton] Upload completed successfully")
                    setIsOpen(false)
                  } catch (error) {
                    console.error("[MediaUploadButton] Upload failed:", error)
                  } finally {
                    setIsUploading(false)
                  }
                } else {
                  console.log("[MediaUploadButton] No upload function or no media, closing dialog")
                  setIsOpen(false)
                }
              }}
              disabled={isUploading}
            >
              {isUploading ? "Uploading..." : "Done"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
