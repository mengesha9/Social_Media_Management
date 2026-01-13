"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { trpc } from "@/lib/trpc/react"
import { uploadUserMediaFiles } from "@/lib/upload-user-media-utils"
import { toast } from "@/utils/toast"
import { formatDistanceToNow } from "date-fns"
import {
  ExternalLinkIcon,
  FilterIcon,
  ImageIcon,
  ImagePlusIcon,
  Loader2Icon,
  Trash2Icon,
  UploadIcon,
  VideoIcon,
  XIcon,
} from "lucide-react"
import { useState } from "react"
import { FileRejection, useDropzone } from "react-dropzone"
import { useAgentAnalytics } from "../../analytics-provider"
import VideoPlayer from "../timeline/feed/video-player"

type MediaItem = {
  id: string
  url: string
  mimeType?: string
  path?: string
  actionId: string | null
  actionType: string | null // null for user media, string for agent media
  actionStatus: string | null // null for user media, string for agent media
  actionContent?: string
  createdAt: Date | string
  isVideo: boolean
  variationIndex?: number
}

type MediaResponse = {
  media: MediaItem[]
  total: number
}

export default function AgentMedia() {
  const { agentData, user } = useAgentAnalytics()
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<string>("all")
  const [actionTypeFilter, setActionTypeFilter] = useState<string>("all") // all, user-uploads, post, reply, repost
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [showUploadDialog, setShowUploadDialog] = useState(false)
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [isUploading, setIsUploading] = useState(false)

  // Media upload constants
  const MAX_MEDIA_SIZE = 10 * 1024 * 1024 // 10MB
  const MAX_MEDIA_COUNT = 4
  const ACCEPTED_MEDIA_TYPES = {
    "image/png": [".png"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/webp": [".webp"],
    "video/mp4": [".mp4"],
  }

  // Check if user is a viewer role in agency (can only view, cannot delete)
  const isViewerRole =
    agentData &&
    user &&
    !!agentData.agencyBucketId && // Agent is in an agency bucket
    !!user.agencyId && // User is part of an agency
    user.agencyRole?.role === "viewer"

  // Use tRPC query for fetching agent media (media from actions/posts)
  // Only fetch agent media if actionTypeFilter is not "user-uploads"
  const {
    data: agentMediaData,
    isLoading: isLoadingAgentMedia,
    refetch: refetchAgentMedia,
  } = (trpc as any).media.getMedia.useQuery(
    {
      agentId: agentData.id,
      status: statusFilter !== "all" ? statusFilter : undefined,
      type: typeFilter !== "all" ? typeFilter : undefined,
      actionType:
        actionTypeFilter !== "all" && actionTypeFilter !== "user-uploads"
          ? actionTypeFilter
          : undefined,
    },
    {
      enabled: !!agentData.id && actionTypeFilter !== "user-uploads",
    },
  )

  // Use tRPC query for fetching user media (uploaded files)
  // Only fetch user media if actionTypeFilter is "all" or "user-uploads"
  const {
    data: userMediaData,
    isLoading: isLoadingUserMedia,
    refetch: refetchUserMedia,
  } = (trpc as any).media.getUserMedia.useQuery(
    {
      agentId: agentData.id,
    },
    {
      enabled:
        !!agentData.id && (actionTypeFilter === "all" || actionTypeFilter === "user-uploads"),
    },
  )

  // Merge both agent media and user media
  // Agent media: comes from actions/posts (has actionId, actionType, actionStatus)
  // User media: uploaded files from media tab (has actionId: null, actionType: null, actionStatus: null)
  const agentMedia = agentMediaData?.media || []
  const userMedia = userMediaData?.media || []

  // Filter by action type (user-uploads vs agent-posts)
  // Also exclude user media when status filter is applied (user media doesn't have status)
  let filteredAgentMedia = agentMedia
  let filteredUserMedia = userMedia

  if (actionTypeFilter === "user-uploads") {
    // Only show user media, filter agent media out
    filteredAgentMedia = []
  } else if (actionTypeFilter !== "all") {
    // For specific action types (post, reply, repost), only show agent media
    // (agent media is already filtered by actionType in the query)
    filteredUserMedia = []
  }

  // If status filter is applied, exclude user media (user media doesn't have status)
  if (statusFilter !== "all") {
    filteredUserMedia = []
  }

  // Filter user media by type only (user media doesn't have status/actionType, so only filter by type)
  // User media IDs come from user_media table, agent media IDs come from image_uploads/actions
  // So there are no ID conflicts between the two sources
  const typeFilteredUserMedia = filteredUserMedia.filter((item: any) => {
    if (typeFilter === "video") return item.isVideo
    if (typeFilter === "image") return !item.isVideo
    return true // "all" shows everything
  })

  // Combine both media types and sort by creation date
  // Use a unique key combining id and source type to avoid duplicate key errors
  // User media (actionId: null) and agent media (actionId: string) are clearly distinguished
  const combinedMedia = [...filteredAgentMedia, ...typeFilteredUserMedia]

  // Remove duplicates based on id (in case same media appears in both lists somehow)
  const uniqueMedia = combinedMedia.filter(
    (item, index, self) =>
      index === self.findIndex((t) => t.id === item.id && t.actionId === item.actionId),
  )

  const media = uniqueMedia.sort((a: any, b: any) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  })

  const isLoading = isLoadingAgentMedia || isLoadingUserMedia

  // Refetch both queries
  const refetch = async () => {
    await Promise.all([refetchAgentMedia(), refetchUserMedia()])
  }

  // Use tRPC mutation for updating media
  const updateMediaMutation = (trpc as any).media.updateMedia.useMutation()
  const deleteUserMediaMutation = (trpc as any).media.deleteUserMedia.useMutation()

  const handleDeleteMedia = async (): Promise<void> => {
    if (!selectedMedia || isViewerRole) return

    try {
      // Distinguish between user media and agent media:
      // - User media: actionId is null, ID comes from user_media table
      // - Agent media: actionId is not null, ID comes from image_uploads table (via actions)
      // These are separate tables, so no ID conflicts
      if (!selectedMedia.actionId) {
        // User media - delete from user_media table
        await deleteUserMediaMutation.mutateAsync({
          mediaId: selectedMedia.id,
        })

        setSelectedMedia(null)
        setDeleteConfirmOpen(false)
        await refetch()

        toast({
          title: "Success",
          description: "Media deleted successfully",
        })
        return
      }

      // Agent media - existing logic
      const response = await fetch(`/api/actions/${selectedMedia.actionId}`)
      if (!response.ok) {
        throw new Error("Failed to fetch action")
      }

      const { action, error } = await response.json()
      if (error || !action) {
        throw new Error(error || "Action not found")
      }

      const actionData = action.data as any
      const mediaType = selectedMedia.isVideo ? "video" : "image"
      const mediaKey = mediaType === "video" ? "videoData" : "imageData"
      const currentMedia = actionData[mediaKey] || []

      const updatedMedia = currentMedia.filter((item: any) => item.id !== selectedMedia.id)

      if (selectedMedia.variationIndex !== undefined && actionData.variations) {
        const variation = actionData.variations[selectedMedia.variationIndex]
        if (variation && variation.imageData) {
          const updatedVariationImages = variation.imageData.filter(
            (item: any) => item.id !== selectedMedia.id,
          )
          variation.imageData = updatedVariationImages
          actionData.variations[selectedMedia.variationIndex] = variation
        }
      }

      actionData[mediaKey] = updatedMedia

      await updateMediaMutation.mutateAsync({
        actionId: selectedMedia.actionId,
        mediaReferences: updatedMedia,
        mediaType,
      })

      setSelectedMedia(null)
      setDeleteConfirmOpen(false)
      await refetch()

      toast({
        title: "Success",
        description: "Media deleted successfully",
      })
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete media",
        variant: "destructive",
      })
    }
  }

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "approved":
        return "default"
      case "pending":
        return "secondary"
      case "rejected":
        return "destructive"
      case "scheduled":
        return "outline"
      default:
        return "secondary"
    }
  }

  const getActionTypeLabel = (type: string) => {
    switch (type) {
      case "post":
        return "Post"
      case "reply":
        return "Reply"
      case "quote":
        return "Quote"
      case "repost":
        return "Repost"
      case "like":
        return "Like"
      default:
        return type
    }
  }

  const onDrop = async (acceptedFiles: File[], rejectedFiles: FileRejection[]) => {
    if (acceptedFiles.length > 0) {
      // Check for duplicate files
      const duplicates = acceptedFiles.filter((file) =>
        uploadFiles.some((f: File) => f.name === file.name && f.size === file.size),
      )

      if (duplicates.length > 0) {
        toast({
          title: "Duplicate files",
          description: `${duplicates.length} file${duplicates.length === 1 ? " is" : "s are"} already selected`,
          variant: "destructive",
        })
        return
      }

      const newFiles = acceptedFiles.filter(
        (file) => !uploadFiles.some((f: File) => f.name === file.name && f.size === file.size),
      )

      const combinedFiles = [...uploadFiles, ...newFiles]

      // Check video limit
      const videoCount = combinedFiles.filter((file) => file.type.startsWith("video/")).length
      if (videoCount > 1) {
        toast({
          title: "Too many videos",
          description: "You can only upload 1 video at a time",
          variant: "destructive",
        })
        return
      }

      // Check overall file limit
      if (combinedFiles.length > MAX_MEDIA_COUNT) {
        toast({
          title: "Too many files",
          description: `You can only add up to ${MAX_MEDIA_COUNT} files at once`,
          variant: "destructive",
        })
        return
      }

      setUploadFiles(combinedFiles)
    }

    if (rejectedFiles.length > 0) {
      const errorMessages = rejectedFiles.map((rejection) => {
        if (rejection.file.size > MAX_MEDIA_SIZE) {
          return `${rejection.file.name} is too large (max ${(MAX_MEDIA_SIZE / 1024 / 1024).toFixed(0)}MB)`
        }
        return `${rejection.file.name} has invalid format`
      })

      toast({
        title: "Media upload error",
        description: errorMessages[0],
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
          title: "Error uploading media",
          description: typeof error === "string" ? error : "Failed to upload media",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Success",
        description: `${data.length} media file${data.length === 1 ? "" : "s"} uploaded successfully`,
      })

      setUploadFiles([])
      setShowUploadDialog(false)

      // Refresh media list
      await refetchUserMedia()
      await refetchAgentMedia()
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to upload media",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
    }
  }

  const isEngagementOnly = agentData?.type === "engagement_only"

  if (isLoading) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-4 py-12">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
      </div>
    )
  }

  // Show upgrade message for engagement-only agents
  if (isEngagementOnly) {
    return (
      <div className="space-y-6 p-6">
        <div>
          <h2 className="text-2xl font-semibold">Media Library</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Upload and manage media for your posts
          </p>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <ImageIcon className="text-muted-foreground mb-4 size-12" />
            <h3 className="mb-2 text-lg font-semibold">Media Library is a Full Access feature</h3>
            <p className="text-muted-foreground mb-4 max-w-md text-center text-sm">
              Upload images and videos to use in your posts. Upgrade to a Full Access to unlock this
              feature.
            </p>
            <Button asChild>
              <a href="/dashboard/settings/subscription">Upgrade Now</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="bg-background-secondary flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <FilterIcon className="text-muted-foreground size-4" />
            <span className="text-sm font-medium">Filter</span>
          </div>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Media Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Media</SelectItem>
              <SelectItem value="image">Images</SelectItem>
              <SelectItem value="video">Videos</SelectItem>
            </SelectContent>
          </Select>

          <Select value={actionTypeFilter} onValueChange={setActionTypeFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Action Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="user-uploads">User Uploads</SelectItem>
              <SelectItem value="post">Post</SelectItem>
              <SelectItem value="reply">Reply</SelectItem>
              <SelectItem value="repost">Repost</SelectItem>
            </SelectContent>
          </Select>

          {(statusFilter !== "all" || typeFilter !== "all" || actionTypeFilter !== "all") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStatusFilter("all")
                setTypeFilter("all")
                setActionTypeFilter("all")
              }}
            >
              <XIcon className="mr-1 size-3" />
              Clear Filters
            </Button>
          )}
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setShowUploadDialog(true)}
          disabled={isViewerRole}
          className="gap-1"
        >
          <UploadIcon className="size-4" />
          Upload Media
        </Button>
      </div>

      <div className="text-muted-foreground flex items-center gap-4 text-sm">
        <span>
          {media.length} {media.length === 1 ? "item" : "items"}
        </span>
        <span>•</span>
        <span>
          {media.filter((m: MediaItem) => m.isVideo).length} video
          {media.filter((m: MediaItem) => m.isVideo).length !== 1 ? "s" : ""}
        </span>
        <span>•</span>
        <span>
          {media.filter((m: MediaItem) => !m.isVideo).length} image
          {media.filter((m: MediaItem) => !m.isVideo).length !== 1 ? "s" : ""}
        </span>
      </div>

      {media.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
          <div className="bg-muted rounded-full p-4">
            <ImageIcon className="text-muted-foreground size-8" />
          </div>
          <div>
            <p className="font-medium">No media found</p>
            <p className="text-muted-foreground text-sm">
              {statusFilter !== "all" || typeFilter !== "all" || actionTypeFilter !== "all"
                ? "Try adjusting your filters"
                : "Upload media to build your library for posts"}
            </p>
          </div>
          {statusFilter === "all" &&
            typeFilter === "all" &&
            actionTypeFilter === "all" &&
            !isViewerRole && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowUploadDialog(true)}
                className="gap-2"
              >
                <UploadIcon className="size-4" />
                Upload Your First Media
              </Button>
            )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {media.map((item: MediaItem) => (
            <div
              key={`${item.actionId || "user"}-${item.id}`}
              className="group bg-background-secondary hover:border-primary relative cursor-pointer overflow-hidden rounded-lg border transition-all"
              onClick={() => setSelectedMedia(item)}
            >
              <div className="relative aspect-square">
                {item.isVideo ? (
                  <div className="bg-muted absolute inset-0 flex items-center justify-center">
                    <VideoPlayer src={item.url} className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <img
                    src={item.url}
                    alt="Media"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                )}
                <div className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                  <div className="absolute right-2 bottom-2 left-2 flex flex-col gap-1 text-white">
                    <div className="flex items-center gap-1">
                      {item.isVideo ? (
                        <VideoIcon className="size-3" />
                      ) : (
                        <ImageIcon className="size-3" />
                      )}
                      <span className="text-xs">
                        {item.actionType ? getActionTypeLabel(item.actionType) : "Media Library"}
                      </span>
                    </div>
                    {item.actionStatus && (
                      <Badge
                        variant={getStatusBadgeVariant(item.actionStatus)}
                        className="w-fit text-xs"
                      >
                        {item.actionStatus}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!selectedMedia} onOpenChange={(open) => !open && setSelectedMedia(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedMedia?.isVideo ? (
                <VideoIcon className="size-5" />
              ) : (
                <ImageIcon className="size-5" />
              )}
              <span>{getActionTypeLabel(selectedMedia?.actionType || "")}</span>
            </DialogTitle>
          </DialogHeader>
          {selectedMedia && (
            <div className="flex flex-col gap-4">
              <div className="bg-muted relative aspect-video w-full overflow-hidden rounded-lg border">
                {selectedMedia.isVideo ? (
                  <VideoPlayer src={selectedMedia.url} className="h-full w-full" />
                ) : (
                  <img
                    src={selectedMedia.url}
                    alt="Media preview"
                    className="h-full w-full object-contain"
                  />
                )}
              </div>

              <div className="bg-background-secondary flex flex-col gap-3 rounded-lg border p-4">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col gap-1">
                    {/* Show action type for agent media, "Media Library" for user media */}
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">Source:</span>
                      <span className="text-muted-foreground">
                        {selectedMedia.actionId
                          ? getActionTypeLabel(selectedMedia.actionType || "")
                          : "Media Library"}
                      </span>
                      {selectedMedia.variationIndex !== undefined && (
                        <Badge variant="outline" className="text-xs">
                          Variation {selectedMedia.variationIndex + 1}
                        </Badge>
                      )}
                    </div>
                    {/* Only show status for agent media (user media doesn't have status) */}
                    {selectedMedia.actionId && selectedMedia.actionStatus && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium">Status:</span>
                        <Badge variant={getStatusBadgeVariant(selectedMedia.actionStatus)}>
                          {selectedMedia.actionStatus}
                        </Badge>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">Created:</span>
                      <span className="text-muted-foreground">
                        {formatDistanceToNow(new Date(selectedMedia.createdAt), {
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(selectedMedia.url, "_blank")}
                      className="gap-2"
                    >
                      <ExternalLinkIcon className="size-3" />
                      Open Full Size
                    </Button>
                    {/* Show delete button for user media (always) or agent media (if not approved) */}
                    {(!selectedMedia.actionId ||
                      (selectedMedia.actionId &&
                        selectedMedia.actionStatus &&
                        selectedMedia.actionStatus !== "approved")) && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setDeleteConfirmOpen(true)}
                              className="gap-2"
                              disabled={
                                (selectedMedia.actionId
                                  ? updateMediaMutation.isPending
                                  : deleteUserMediaMutation.isPending) || isViewerRole
                              }
                            >
                              {(
                                selectedMedia.actionId
                                  ? updateMediaMutation.isPending
                                  : deleteUserMediaMutation.isPending
                              ) ? (
                                <>
                                  <Loader2Icon className="size-3 animate-spin" />
                                  Deleting...
                                </>
                              ) : (
                                <>
                                  <Trash2Icon className="size-3" />
                                  Delete
                                </>
                              )}
                            </Button>
                          </div>
                        </TooltipTrigger>
                        {isViewerRole && (
                          <TooltipContent variant="outline">
                            <p>You have viewer access. Only members and above can delete media.</p>
                          </TooltipContent>
                        )}
                      </Tooltip>
                    )}
                  </div>
                </div>

                {selectedMedia.actionContent && (
                  <div className="bg-background mt-2 rounded border p-3">
                    <p className="text-muted-foreground text-xs font-medium">Associated Content:</p>
                    <p className="mt-1 text-sm">{selectedMedia.actionContent}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Media?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the media from the action. This action cannot be undone.
              {selectedMedia?.actionStatus === "approved" && (
                <span className="text-destructive mt-2 block">
                  Note: Approved actions cannot be modified.
                </span>
              )}
              {isViewerRole && (
                <span className="text-destructive mt-2 block">
                  Note: You have viewer access and cannot delete media.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateMediaMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteMedia}
              disabled={
                updateMediaMutation.isPending ||
                selectedMedia?.actionStatus === "approved" ||
                isViewerRole
              }
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {updateMediaMutation.isPending ? (
                <>
                  <Loader2Icon className="mr-2 size-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Upload Media to Library</DialogTitle>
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
                  Up to {MAX_MEDIA_COUNT} files • PNG, JPEG, WebP, MP4 (max{" "}
                  {(MAX_MEDIA_SIZE / 1024 / 1024).toFixed(0)}MB each)
                </p>
              </div>
            </div>

            {uploadFiles.length > 0 && (
              <div className="grid grid-cols-2 gap-4">
                {uploadFiles.map((file, index) => (
                  <div
                    key={`${file.name}_${index}`}
                    className="group border-border hover:border-border-hover bg-muted/20 relative aspect-video overflow-hidden rounded-lg border transition-all"
                  >
                    {file.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <VideoPlayer
                        src={URL.createObjectURL(file)}
                        className="h-full w-full object-contain"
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
                    <div className="absolute right-2 bottom-2 left-2">
                      <p className="truncate text-xs text-white drop-shadow-lg">{file.name}</p>
                      <p className="text-xs text-white/80 drop-shadow-lg">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadDialog(false)
                  setUploadFiles([])
                }}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleUploadFiles}
                disabled={isUploading || uploadFiles.length === 0}
              >
                {isUploading ? (
                  <>
                    <Loader2Icon className="mr-2 size-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  `Upload ${uploadFiles.length} file${uploadFiles.length === 1 ? "" : "s"}`
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
