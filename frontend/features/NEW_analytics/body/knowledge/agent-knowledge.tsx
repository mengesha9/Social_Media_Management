"use client"
import React, { useState } from "react"
import { ImageUpload, useAgentAnalytics } from "../../analytics-provider"
import { FileRejection, useDropzone } from "react-dropzone"
import { toast } from "@/utils/toast"
import { Button } from "@/components/ui/button"
import { ImagePlusIcon, XIcon, Loader2Icon, InfoIcon } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { uploadImagesToSupabase } from "../create/create-one-off-utils"
import { deleteImageWithStorage } from "@/mutations/agent/create/deleteImageWithStorage"
import { triggerImageDescription } from "@/mutations/agent/create/triggerImageDescription"
import { trackKnowledgeBaseUsage, trackFeatureDiscovery } from "@/lib/posthog-product-events"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

// Image upload constants
const MAX_IMAGE_SIZE = 5 * 1024 * 1024 // 5MB
const MAX_IMAGE_COUNT = 50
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

const formatFileName = (name: string, cutoff: number = 25) => {
  const [baseName, extension] = name.split(".")
  if (baseName.length > cutoff) {
    return [`${baseName.slice(0, cutoff)}...`, extension]
  }
  return [baseName, extension]
}

export default function AgentKnowledge() {
  const { agentData, setAgentData, user } = useAgentAnalytics()
  const [isUploading, setIsUploading] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [imageToDelete, setImageToDelete] = useState<ImageUpload | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Track feature discovery when component mounts
  React.useEffect(() => {
    if (agentData?.id) {
      trackFeatureDiscovery('knowledge_base', 'discovered', agentData.id)
    }
  }, [agentData?.id])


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
      if (agentData.images.length + acceptedFiles.length > MAX_IMAGE_COUNT) {
        toast({
          title: "Too many images",
          description: `You can only have up to ${MAX_IMAGE_COUNT} images total`,
          variant: "destructive",
        })
        return
      }

      const newImages = acceptedFiles.filter(
        (file) => !agentData.images.some((img) => img.name === file.name && img.size === file.size),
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
            errorCounts["other"]++
            resolve(null)
          }
        })

      const checkedImages = await Promise.all(newImages.map((file) => checkImageDimensions(file)))
      const validImages = checkedImages.filter((img): img is File => !!img)

      if (validImages.length > 0) {
        setIsUploading(true)
        const { data, error } = await uploadImagesToSupabase(validImages, agentData.id)

        if (data && !error) {
          // Track knowledge base file upload
          trackKnowledgeBaseUsage(
            'file_uploaded', 
            'image',
            data.reduce((total, img) => total + (img.size || 0), 0),
            agentData.id
          )

          // Trigger AI description generation
          const imageIds = data.map((img) => img.id)
          triggerImageDescription(imageIds)

          // Update local state with new images
          setAgentData((prev) => ({
            ...prev,
            images: [...prev.images, ...(data as ImageUpload[])],
          }))

          toast({
            title: "Images uploaded successfully",
            description: `${data.length} image${data.length > 1 ? "s" : ""} uploaded. AI descriptions are being generated.`,
          })
        } else {
          toast({
            title: "Error uploading images",
            description: "Please try again.",
            variant: "destructive",
          })
        }
        setIsUploading(false)
      }
    }

    const errorCountSum = Object.values(errorCounts).reduce((acc, curr) => acc + curr, 0)
    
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
    
    // Handle other errors with destructive toast (excluding duplicates)
    const otherErrorCount = errorCountSum - errorCounts["duplicates"]
    if (otherErrorCount > 0) {
      toast({
        title: "Image upload error",
        variant: "destructive",
        description: (
          <span className="flex flex-col text-xs">
            {errorCounts["file-too-large"] > 0 && (
              <span>
                {errorCounts["file-too-large"]} image
                {errorCounts["file-too-large"] === 1 ? " was" : "s were"} over 8000x8000px or 5MB
              </span>
            )}
            {errorCounts["file-too-small"] > 0 && (
              <span>
                {errorCounts["file-too-small"]} image
                {errorCounts["file-too-small"] === 1
                  ? " was under 400x400px"
                  : "s were under 400x400px"}
              </span>
            )}
            {errorCounts["file-not-supported"] > 0 && (
              <span>
                {errorCounts["file-not-supported"]} file
                {errorCounts["file-not-supported"] === 1
                  ? " was not supported"
                  : "s were not supported"}
              </span>
            )}
            {errorCounts["other"] > 0 && (
              <span>
                {errorCounts["other"]} file
                {errorCounts["other"] === 1
                  ? " was rejected for other reasons"
                  : "s were rejected for other reasons"}
              </span>
            )}
          </span>
        ),
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_IMAGE_TYPES,
    maxSize: MAX_IMAGE_SIZE,
    multiple: true,
  })

  const handleDeleteImage = async () => {
    if (!imageToDelete) return

    setIsDeleting(true)
    const { error } = await deleteImageWithStorage(imageToDelete.id)

    if (!error) {
      // Track knowledge base file deletion
      trackKnowledgeBaseUsage(
        'file_deleted',
        'image',
        imageToDelete.size || 0,
        agentData.id
      )

      setAgentData((prev) => ({
        ...prev,
        images: prev.images.filter((img) => img.id !== imageToDelete.id),
      }))
      toast({
        title: "Image deleted",
        description: "The image has been removed from your agent's knowledge.",
      })
    } else {
      toast({
        title: "Error deleting image",
        description: "Please try again.",
        variant: "destructive",
      })
    }

    setIsDeleting(false)
    setDeleteDialogOpen(false)
    setImageToDelete(null)
  }

  const handleToggleCanUse = async (image: ImageUpload) => {
    const newCanUse = !image.canUse

    try {
      const response = await fetch("/api/agent/image/toggle-can-use", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageId: image.id,
          canUse: newCanUse,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to update image status")
      }

      // Update local state
      setAgentData((prev) => ({
        ...prev,
        images: prev.images.map((img) =>
          img.id === image.id ? { ...img, canUse: newCanUse } : img,
        ),
      }))

      toast({
        title: newCanUse ? "Image enabled" : "Image marked as used",
        description: newCanUse
          ? "This image can now be used by your agent."
          : "This image has been marked as used.",
      })
    } catch (error) {
      toast({
        title: "Error updating image",
        description: "Please try again.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Agent Knowledge</h2>
        <p className="text-muted-foreground text-sm">
          Manage images your agent can use when creating posts. Images will be analyzed by AI to
          understand their content.
        </p>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-sm">
            {agentData.images.length} of {MAX_IMAGE_COUNT} images
          </span>
          <Tooltip>
            <TooltipTrigger>
              <InfoIcon className="text-muted-foreground size-4" />
            </TooltipTrigger>
            <TooltipContent>
              Images must be between 400x400 and 8000x8000 pixels,<br />
              and under 5MB in size.<br />
              Supported formats: PNG, JPEG, GIF, WebP.
            </TooltipContent>
          </Tooltip>
        </div>

        <div
          {...getRootProps()}
          className={`cursor-pointer rounded-lg border-2 border-dashed px-4 py-2 text-center transition-colors ${
            isDragActive
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          } ${isUploading ? "cursor-not-allowed opacity-50" : ""}`}
        >
          <input
            {...getInputProps()}
            disabled={isUploading || agentData.images.length >= MAX_IMAGE_COUNT}
          />
          <div className="flex items-center gap-2">
            {isUploading ? (
              <Loader2Icon className="text-muted-foreground size-4 animate-spin" />
            ) : (
              <ImagePlusIcon className="text-muted-foreground size-4" />
            )}
            <p className="text-muted-foreground text-sm">
              {isUploading ? "Uploading..." : isDragActive ? "Drop images here" : "Add images"}
            </p>
          </div>
        </div>
      </div>

      <Separator />

      {agentData.images.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <ImagePlusIcon className="text-muted-foreground mb-4 size-12" />
          <p className="text-muted-foreground mb-2">No images in knowledge base</p>
          <p className="text-muted-foreground text-sm">
            Add images for your agent to use when creating posts
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {agentData.images.map((image) => {
            return (
              <ImageCard
                key={image.id}
                image={image}
                onDelete={() => {
                  setImageToDelete(image)
                  setDeleteDialogOpen(true)
                }}
                onToggleCanUse={() => handleToggleCanUse(image)}
              />
            )
          })}
        </div>
      )}

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Image</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{imageToDelete?.name}"? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteImage} loading={isDeleting}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface ImageCardProps {
  image: ImageUpload
  onDelete: () => void
  onToggleCanUse: () => void
}

const ImageCard = ({ image, onDelete, onToggleCanUse }: ImageCardProps) => {
  const [fileName, fileExtension] = formatFileName(image.name, 20)

  if (!image.signedUrl) {
    return <p>loading</p>
  }

  const isUsed = image.canUse === false

  return (
    <div
      className={`group bg-card relative flex flex-col overflow-hidden rounded-lg border ${isUsed ? "opacity-60" : ""}`}
    >
      <div className="relative aspect-video overflow-hidden">
        <img src={image.signedUrl} alt={image.name} className="size-full object-cover" />
        {isUsed && (
          <div className="bg-background/90 absolute top-2 right-2 rounded border px-2 py-1 text-xs font-medium backdrop-blur-sm">
            Used
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

        {/* Action buttons overlay */}
        <div className="absolute inset-0 flex items-end justify-center gap-2 pb-6 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <a href={image.signedUrl} target="_blank" rel="noopener noreferrer" className="">
            <Button variant="outline" size="sm" hoverArrow>
              View
            </Button>
          </a>
          <Button variant="destructive" size="sm" onClick={onDelete}>
            Remove
            <XIcon className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-1 p-2">
        <p className="text-foreground line-clamp-1 text-xs font-medium" title={image.name}>
          {fileName}
        </p>
        <div className="text-muted-foreground flex items-center justify-between text-xs">
          <span>{formatFileSize(image.size)}</span>
          <span>.{fileExtension?.toUpperCase()}</span>
        </div>
        {image.ai_summary ? (
          <div className="mt-1 flex items-center justify-between">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1">
                  <div className="bg-success-background border-success-border size-2 rounded-full border" />
                  <span className="text-muted-foreground text-xs">AI analyzed</span>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                This image has been analyzed by AI<br />
                and can be understood by your agent.
              </TooltipContent>
            </Tooltip>
            {isUsed && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleCanUse()
                    }}
                    className="text-muted-foreground hover:text-foreground h-auto px-1.5 py-0.5 text-xs"
                  >
                    Used
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  This image has been used in a post.<br />
                  Click to reset and allow reuse.
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="mt-1 flex items-center gap-1">
                <div className="bg-muted size-2 rounded-full border" />
                <span className="text-muted-foreground text-xs">Analyzing...</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              This image is currently being analyzed<br />
              and will be ready soon.
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
