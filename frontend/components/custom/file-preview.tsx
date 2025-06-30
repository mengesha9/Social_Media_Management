"use client"

import { useState } from "react"
import { FileIcon, ImageIcon, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"
import { Dialog, DialogContent } from "@/components/ui/dialog"

// Helper to determine if a file is an image
const isImageFile = (fileName: string): boolean => {
  const extension = fileName.toLowerCase().split(".").pop() || ""
  return ["png", "jpg", "jpeg", "gif"].includes(extension)
}

interface FilePreviewProps {
  fileName: string
  filePath: string
  fileSize: string
  onRemove: () => Promise<void>
  isUploading?: boolean
}

export default function FilePreview({
  fileName,
  filePath,
  fileSize,
  onRemove,
  isUploading = false,
}: FilePreviewProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(false)
  const [isDeleting, setIsDeleting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const isImage = isImageFile(fileName)

  const fetchImageUrl = async () => {
    // Only try to get image URL for image files
    if (!isImage || !filePath) return

    setLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.storage
        .from("onboarding-context")
        .createSignedUrl(filePath, 60) // 60 seconds expiry

      if (error) {
        console.error("Error fetching image URL", error)
        setError("Could not load image preview")
      } else if (data) {
        setImageUrl(data.signedUrl)
      }
    } catch (err) {
      console.error("Error in image preview:", err)
      setError("Failed to load preview")
    } finally {
      setLoading(false)
    }
  }

  const handleFileClick = () => {
    if (isImage) {
      fetchImageUrl()
      setShowPreview(true)
    }
  }

  return (
    <>
      <div
        className="bg-accent/25 hover:bg-accent/40 flex cursor-pointer items-center justify-between rounded border p-1 text-sm"
        onClick={handleFileClick}
      >
        <div className="bg-background mr-2 rounded border p-1 shadow-xs">
          {isUploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isImage ? (
            <ImageIcon className="h-4 w-4" />
          ) : (
            <FileIcon className="h-4 w-4" />
          )}
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate">{fileName}</span>
          {isUploading && (
            <span className="text-muted-foreground text-xs">
              (Uploading...)
            </span>
          )}
        </div>

        <div className="flex flex-shrink-0 items-center gap-2">
          <span className="text-muted-foreground">
            {fileSize ? fileSize : "0B"}
          </span>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            loading={isDeleting}
            disabled={isUploading}
            onClick={
              isUploading || isDeleting
                ? undefined
                : async (e) => {
                    setIsDeleting(true)
                    e.stopPropagation()
                    await onRemove()
                    setIsDeleting(false)
                  }
            }
            type="button"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={showPreview && !!imageUrl} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-[90vw] overflow-hidden p-0">
          {loading && <div className="p-8 text-center">Loading preview...</div>}
          {error && <div className="p-8 text-center text-red-500">{error}</div>}
          {imageUrl && !loading && !error && (
            <div className="relative max-h-[80vh] max-w-[90vw]">
              <Image
                src={imageUrl}
                alt={fileName}
                width={1200}
                height={800}
                className="max-h-[80vh] w-auto object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
