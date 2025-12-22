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
import { toast } from "@/utils/toast"
import { formatDistanceToNow } from "date-fns"
import {
  ExternalLinkIcon,
  FilterIcon,
  ImageIcon,
  Loader2Icon,
  Trash2Icon,
  VideoIcon,
  XIcon,
} from "lucide-react"
import { useState } from "react"
import { useAgentAnalytics } from "../../analytics-provider"
import VideoPlayer from "../timeline/feed/video-player"

type MediaItem = {
  id: string
  url: string
  mimeType?: string
  path?: string
  actionId: string
  actionType: string
  actionStatus: string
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
  const [actionTypeFilter, setActionTypeFilter] = useState<string>("all")
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  // Check if user is a viewer role in agency (can only view, cannot delete)
  const isViewerRole =
    agentData &&
    user &&
    !!agentData.agencyBucketId && // Agent is in an agency bucket
    !!user.agencyId && // User is part of an agency
    user.agencyRole?.role === "viewer"

  // Use tRPC query for fetching media
  const { data, isLoading, refetch } = trpc.media.getMedia.useQuery(
    {
      agentId: agentData.id,
      status: statusFilter !== "all" ? statusFilter : undefined,
      type: typeFilter !== "all" ? typeFilter : undefined,
      actionType: actionTypeFilter !== "all" ? actionTypeFilter : undefined,
    },
    {
      enabled: !!agentData.id,
    },
  )

  const media = data?.media || []

  // Use tRPC mutation for updating media
  const updateMediaMutation = trpc.media.updateMedia.useMutation()

  const handleDeleteMedia = async () => {
    if (!selectedMedia || isViewerRole) return

    try {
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

  if (isLoading) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-4 py-12">
        <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="bg-background-secondary flex flex-wrap items-center gap-4 rounded-lg border p-4">
        <div className="flex items-center gap-2">
          <FilterIcon className="text-muted-foreground size-4" />
          <span className="text-sm font-medium">Filters</span>
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="scheduled">Scheduled</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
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
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="post">Posts</SelectItem>
            <SelectItem value="reply">Replies</SelectItem>
            <SelectItem value="quote">Quotes</SelectItem>
            <SelectItem value="repost">Reposts</SelectItem>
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
            className="ml-auto"
          >
            <XIcon className="mr-1 size-3" />
            Clear Filters
          </Button>
        )}
      </div>

      <div className="text-muted-foreground flex items-center gap-4 text-sm">
        <span>
          {media.length} {media.length === 1 ? "item" : "items"}
        </span>
        <span>•</span>
        <span>
          {media.filter((m) => m.isVideo).length} video
          {media.filter((m) => m.isVideo).length !== 1 ? "s" : ""}
        </span>
        <span>•</span>
        <span>
          {media.filter((m) => !m.isVideo).length} image
          {media.filter((m) => !m.isVideo).length !== 1 ? "s" : ""}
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
                : "Upload media to see it here"}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {media.map((item) => (
            <div
              key={item.id}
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100">
                  <div className="absolute right-2 bottom-2 left-2 flex flex-col gap-1 text-white">
                    <div className="flex items-center gap-1">
                      {item.isVideo ? (
                        <VideoIcon className="size-3" />
                      ) : (
                        <ImageIcon className="size-3" />
                      )}
                      <span className="text-xs">{getActionTypeLabel(item.actionType)}</span>
                    </div>
                    <Badge
                      variant={getStatusBadgeVariant(item.actionStatus)}
                      className="w-fit text-xs"
                    >
                      {item.actionStatus}
                    </Badge>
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
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">Action Type:</span>
                      <span className="text-muted-foreground">
                        {getActionTypeLabel(selectedMedia.actionType)}
                      </span>
                      {selectedMedia.variationIndex !== undefined && (
                        <Badge variant="outline" className="text-xs">
                          Variation {selectedMedia.variationIndex + 1}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium">Status:</span>
                      <Badge variant={getStatusBadgeVariant(selectedMedia.actionStatus)}>
                        {selectedMedia.actionStatus}
                      </Badge>
                    </div>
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
                    {selectedMedia.actionStatus !== "approved" && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setDeleteConfirmOpen(true)}
                              className="gap-2"
                              disabled={updateMediaMutation.isPending || isViewerRole}
                            >
                              {updateMediaMutation.isPending ? (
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
    </div>
  )
}
