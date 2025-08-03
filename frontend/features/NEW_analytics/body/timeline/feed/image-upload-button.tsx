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

// Image upload constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGE_COUNT = 4
const ACCEPTED_IMAGE_TYPES = {
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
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

interface ImageUploadButtonProps {
  images: File[]
  onImagesChange: (images: File[]) => void
  onUpload?: () => Promise<void>
  disabled?: boolean
}

export default function ImageUploadButton({
  images,
  onImagesChange,
  onUpload,
  disabled,
}: ImageUploadButtonProps) {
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
      if (images.length + acceptedFiles.length > MAX_IMAGE_COUNT) {
        toast({
          title: "Too many images",
          description: `You can only add up to ${MAX_IMAGE_COUNT} images`,
          variant: "destructive",
        })
        return
      }

      const newImages = acceptedFiles.filter(
        (file) => !images.some((f) => f.name === file.name && f.size === file.size),
      )

      if (newImages.length === 0) {
        errorCounts["duplicates"] += acceptedFiles.length
      } else if (newImages.length !== acceptedFiles.length) {
        const duplicateCount = acceptedFiles.length - newImages.length
        errorCounts["duplicates"] += duplicateCount
      }

      // Helper to load image and check dimensions
      const checkImageDimensions = (file: File) =>
        new Promise<File | null>((resolve) => {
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
        })

      const checkedImages = await Promise.all(newImages.map((file) => checkImageDimensions(file)))
      const validImages = checkedImages.filter((img): img is File => !!img)

      onImagesChange([...images, ...validImages])
    }

    // Handle duplicates separately with a warning toast
    if (errorCounts["duplicates"] > 0) {
      toast({
        title: "Duplicate images detected",
        variant: "warning",
        description: (
          <span className="text-xs">
            {errorCounts["duplicates"]} image{errorCounts["duplicates"] === 1 ? " was" : "s were"}{" "}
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
        title: "Image upload error",
        variant: "destructive",
        description: "Some images could not be uploaded. Check file size and format.",
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_IMAGE_TYPES,
    maxSize: MAX_IMAGE_SIZE,
    multiple: true,
  })

  const removeImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index)
    onImagesChange(newImages)
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1" disabled={disabled}>
          <ImagePlusIcon className="size-4" />
          {images.length > 0 && <span className="text-xs">({images.length})</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add Images</DialogTitle>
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
                  ? "Drop the images here"
                  : "Drag & drop images here, or click to select"}
              </p>
              <p className="text-muted-foreground text-xs">
                Up to {MAX_IMAGE_COUNT} images • PNG, JPEG, GIF, WebP (max{" "}
                {(MAX_IMAGE_SIZE / 1024 / 1024).toFixed(0)}MB)
              </p>
            </div>
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-2 gap-4">
              {images.map((image, index) => (
                <div
                  key={`${image.name}_${index}`}
                  className="group relative overflow-hidden rounded-lg border"
                >
                  <img
                    src={URL.createObjectURL(image)}
                    alt={image.name}
                    className="aspect-video w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex h-full items-center justify-center gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-white hover:bg-white/20"
                        onClick={() => {
                          const url = URL.createObjectURL(image)
                          window.open(url, "_blank")
                        }}
                      >
                        <ExternalLinkIcon className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-white hover:bg-white/20"
                        onClick={() => removeImage(index)}
                      >
                        <XIcon className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/60 to-transparent p-2">
                    <p className="truncate text-xs text-white">{image.name}</p>
                    <p className="text-xs text-white/80">{formatFileSize(image.size)}</p>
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
                  "[ImageUploadButton] Done clicked, onUpload:",
                  !!onUpload,
                  "images:",
                  images.length,
                )
                if (onUpload && images.length > 0) {
                  setIsUploading(true)
                  try {
                    console.log("[ImageUploadButton] Calling onUpload...")
                    await onUpload()
                    console.log("[ImageUploadButton] Upload completed successfully")
                    setIsOpen(false)
                  } catch (error) {
                    console.error("[ImageUploadButton] Upload failed:", error)
                  } finally {
                    setIsUploading(false)
                  }
                } else {
                  console.log("[ImageUploadButton] No upload function or no images, closing dialog")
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
