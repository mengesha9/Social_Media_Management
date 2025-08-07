"use client"
import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { ImagePlusIcon, UploadIcon, CheckIcon, XIcon, Trash2Icon, Loader2Icon } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { getUserMedia, UserMedia } from "@/fetches/user/getUserMedia"
import { toast } from "@/utils/toast"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
import { deleteUserMedia } from "@/mutations/user/deleteUserMedia"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { FileRejection, useDropzone } from "react-dropzone"
import VideoPlayer from "./video-player"

interface MediaLibraryPopoverProps {
  onMediaSelect: (selectedMedia: UserMedia[]) => void
  disabled?: boolean
  trigger?: React.ReactNode
}

export default function MediaLibraryPopover({
  onMediaSelect,
  disabled,
  trigger,
}: MediaLibraryPopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [userMedia, setUserMedia] = useState<UserMedia[]>([])
  const [selectedMedia, setSelectedMedia] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [gridSize, setGridSize] = useState([3]) // Slider value: 1 = 1 column, 3 = 3 columns
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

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

  // Fetch user media when popover opens
  useEffect(() => {
    if (isOpen) {
      fetchUserMedia()
    }
  }, [isOpen])

  const fetchUserMedia = async () => {
    setIsLoading(true)
    try {
      const { data, error } = await getUserMedia()
      if (error || !data) {
        toast({
          title: "Error",
          description: error || "Failed to load media library",
          variant: "destructive",
        })
      } else {
        setUserMedia(data)
      }
    } catch (error) {
      console.error("Error fetching user media:", error)
      toast({
        title: "Error",
        description: "Failed to load media library",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const toggleMediaSelection = (mediaId: string) => {
    const newSelection = new Set(selectedMedia)
    if (newSelection.has(mediaId)) {
      newSelection.delete(mediaId)
    } else {
      newSelection.add(mediaId)
    }
    setSelectedMedia(newSelection)
  }

  const handleConfirm = () => {
    const selectedMediaItems = userMedia.filter((media) => selectedMedia.has(media.id))
    onMediaSelect(selectedMediaItems)
    setSelectedMedia(new Set())
    setIsOpen(false)
  }

  const handleDeleteMedia = async () => {
    if (selectedMedia.size === 0) return

    setIsDeleting(true)
    try {
      const mediaIds = Array.from(selectedMedia)
      const { data, error } = await deleteUserMedia(mediaIds)

      if (error || !data) {
        toast({
          title: "Error",
          description: error || "Failed to delete media",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Success",
          description: `${selectedMedia.size} media file${selectedMedia.size === 1 ? "" : "s"} deleted successfully`,
        })

        // Clear selection and refresh media list
        setSelectedMedia(new Set())
        setDeleteConfirmOpen(false)
        fetchUserMedia()
      }
    } catch (error) {
      console.error("Error deleting media:", error)
      toast({
        title: "Error",
        description: "Failed to delete media",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    if (acceptedFiles.length > 0) {
      if (uploadFiles.length + acceptedFiles.length > MAX_MEDIA_COUNT) {
        toast({
          title: "Too many files",
          description: `You can only add up to ${MAX_MEDIA_COUNT} files`,
          variant: "destructive",
        })
        return
      }

      const newFiles = acceptedFiles.filter(
        (file) => !uploadFiles.some((f: File) => f.name === file.name && f.size === file.size),
      )

      setUploadFiles([...uploadFiles, ...newFiles])
    }

    if (rejectedFiles.length > 0) {
      toast({
        title: "Media upload error",
        description: "Some files could not be uploaded. Check file size and format.",
        variant: "destructive",
      })
    }
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED_MEDIA_TYPES,
    maxSize: MAX_MEDIA_SIZE,
    multiple: true,
  })

  const removeUploadFile = (index: number) => {
    const newFiles = uploadFiles.filter((_: File, i: number) => i !== index)
    setUploadFiles(newFiles)
  }

  const handleUploadFiles = async () => {
    if (uploadFiles.length === 0) return

    setIsUploading(true)
    try {
      const { data, error } = await uploadUserMediaFiles(uploadFiles)
      if (error || !data) {
        toast({
          title: "Error",
          description: error || "Failed to upload images",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Success",
          description: "Images uploaded successfully",
        })
        setUploadFiles([])
        setShowUploadDialog(false)

        // Automatically select and attach the newly uploaded media
        if (data && data.length > 0) {
          // The upload response already contains the complete media objects with IDs
          // Transform them to match the UserMedia interface expected by onMediaSelect
          const newlyUploadedMedia = data.map((item: any) => ({
            id: item.id,
            userId: item.userId,
            name: item.name,
            path: item.path,
            size: item.size,
            mimeType: item.mimeType,
            bucketId: item.bucketId,
            signedUrl: item.signedUrl,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          }))

          // Automatically attach the newly uploaded media
          onMediaSelect(newlyUploadedMedia)
          setIsOpen(false) // Close the popover after successful attachment

          // Also refresh the media library for next time
          fetchUserMedia()
        }
      }
    } catch (error) {
      console.error("Error uploading files:", error)
      toast({
        title: "Error",
        description: "Failed to upload images",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" className="gap-1" disabled={disabled}>
            <ImagePlusIcon className="size-4" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        className={`p-0 ${gridSize[0] === 1 ? "w-96" : "w-80"}`}
        side="top"
        align="start"
      >
        <div className="flex h-96 flex-col">
          {/* Header with upload button and size slider */}
          <div className="flex flex-col gap-3 border-b p-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Media Library</h3>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => setShowUploadDialog(true)}
                  disabled={disabled}
                >
                  <UploadIcon className="size-3" />
                  Upload
                </Button>
              </div>
            </div>

            {/* Size control slider */}
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground min-w-fit text-xs">Size:</span>
              <Slider
                value={gridSize}
                onValueChange={setGridSize}
                max={3}
                min={1}
                step={1}
                className="flex-1"
              />
              <span className="text-muted-foreground min-w-fit text-xs">
                {gridSize[0]} col{gridSize[0] === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          {/* Media grid */}
          <div className="flex-1 overflow-y-auto p-3">
            {isLoading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2Icon className="text-muted-foreground/50 size-8 animate-spin" />
              </div>
            ) : userMedia.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2">
                <ImagePlusIcon className="text-muted-foreground/50 size-8" />
                <p className="text-muted-foreground text-center text-sm">No media uploaded yet</p>
                <p className="text-muted-foreground text-center text-xs">
                  Click the upload button above to add media
                </p>
              </div>
            ) : (
              <div
                className={`grid gap-2 ${
                  gridSize[0] === 1
                    ? "grid-cols-1"
                    : gridSize[0] === 2
                      ? "grid-cols-2"
                      : "grid-cols-3"
                }`}
              >
                {userMedia.map((media) => (
                  <div
                    key={media.id}
                    className={`group relative ${
                      gridSize[0] === 1 ? "aspect-video" : "aspect-square"
                    } overflow-hidden rounded-lg border transition-all ${
                      selectedMedia.has(media.id)
                        ? "border-primary shadow-md"
                        : "border-border hover:border-border-hover"
                    } bg-muted/20`}
                  >
                    {media.mimeType.startsWith("image/") ? (
                      <img
                        src={media.signedUrl}
                        alt={media.name}
                        className="h-full w-full cursor-pointer object-contain"
                        onClick={() => toggleMediaSelection(media.id)}
                      />
                    ) : media.signedUrl ? (
                      <VideoPlayer src={media.signedUrl} className="h-full w-full object-contain" />
                    ) : null}
                    {/* Selection checkbox overlay - positioned to not interfere with video controls */}
                    <div
                      className="absolute top-2 left-2 z-10"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleMediaSelection(media.id)
                      }}
                    >
                      <div
                        className={`cursor-pointer rounded border-2 p-0.5 transition-all ${
                          selectedMedia.has(media.id)
                            ? "bg-primary border-primary"
                            : "border-white/60 bg-black/40 backdrop-blur-sm hover:bg-black/60"
                        }`}
                      >
                        {selectedMedia.has(media.id) ? (
                          <CheckIcon className="size-3 text-white" />
                        ) : (
                          <div className="size-3" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer with confirm button */}
          <div className="border-t p-3">
            <div className="flex items-center justify-between gap-2">
              <Button 
                onClick={handleConfirm} 
                size="sm" 
                className="w-full"
                disabled={selectedMedia.size === 0}
              >
                {selectedMedia.size > 0 
                  ? `Confirm (${selectedMedia.size} selected)` 
                  : "Confirm"
                }
              </Button>
              <div className="w-full" />
              <Popover open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="gap-1"
                    disabled={disabled || selectedMedia.size === 0}
                  >
                    <Trash2Icon className="size-3" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-3" side="bottom" align="end">
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">Delete selected media?</p>
                    <p className="text-muted-foreground text-xs">
                      This will permanently delete {selectedMedia.size} media file
                      {selectedMedia.size === 1 ? "" : "s"}. This action cannot be
                      undone.
                    </p>
                    <div className="mt-1 flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDeleteConfirmOpen(false)}
                        disabled={isDeleting}
                      >
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={handleDeleteMedia}
                        disabled={isDeleting}
                      >
                        <Trash2Icon className="mr-1 size-3" />
                        {isDeleting ? "Deleting..." : "Delete"}
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </PopoverContent>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Upload Media</DialogTitle>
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

            {uploadFiles.length > 0 && (
              <div className="grid grid-cols-2 gap-4">
                {uploadFiles.map((file: File, index: number) => (
                  <div
                    key={`${file.name}_${index}`}
                    className="group border-border hover:border-border-hover bg-muted/20 relative overflow-hidden rounded-lg border transition-all"
                  >
                    {file.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="aspect-video w-full object-contain"
                      />
                    ) : (
                      <video
                        src={URL.createObjectURL(file)}
                        className="aspect-video w-full object-contain"
                        controls
                        playsInline
                        preload="metadata"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                      <div className="flex h-full items-center justify-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-white hover:bg-white/20"
                          onClick={() => removeUploadFile(index)}
                        >
                          <XIcon className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowUploadDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleUploadFiles}
                disabled={isUploading || uploadFiles.length === 0}
              >
                {isUploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Popover>
  )
}
