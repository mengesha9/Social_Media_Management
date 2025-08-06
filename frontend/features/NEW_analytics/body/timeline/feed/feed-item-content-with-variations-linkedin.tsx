import React, { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { ChevronDownIcon, UserIcon, ImagePlusIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { toast } from "@/utils/toast"
import { InferSelectModel, actionsTable, LinkedInCredentials, LinkedInAction } from "@squib/db"
import HoverArrow from "@/components/custom/hover-arrow"
import { EditableText } from "@/components/custom/editable-text"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { Sparkles, Loader2 } from "lucide-react"
import { generateVariations } from "@/mutations/agent/generateVariations"
import EnhancedMediaUploadButton from "./enhanced-media-upload-button"
import ImagePreviewGrid from "./image-preview-grid"
import { updateActionMedia } from "@/mutations/agent/updateActionMedia"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
import MediaLibraryPopover from "./media-library-popover"
import { UserMedia } from "@/fetches/user/getUserMedia"

const getActionMessage = (action: InferSelectModel<typeof actionsTable>) => {
  // LinkedIn only supports post type for now
  if (action.type === "post") {
    const actionMessage = {
      pending: "wants to post",
      rejected: "post was rejected",
      approved: "posted",
      scheduled: "is scheduled to post",
    }
    return actionMessage[action.status as keyof typeof actionMessage]
  }
  return ""
}

export default function FeedItemContentWithVariationsLinkedIn({
  agentName,
  action,
  content,
  variations,
  originalVersion,
}: {
  agentName: string
  action: InferSelectModel<typeof actionsTable>
  content: string
  variations?: any[]
  originalVersion?: any
}) {
  const { agentData, setActions } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const [createdAt, setCreatedAt] = useState(action.createdAt)
  // Initialize selected variation from action data if it exists (for approved actions)
  const [selectedVariation, setSelectedVariation] = useState<number>(
    (action.data as any).selectedVariationIndex !== undefined 
      ? (action.data as any).selectedVariationIndex 
      : -1
  )
  const [localVariations, setLocalVariations] = useState(variations || [])
  const [isGenerating, setIsGenerating] = useState(false)
  const [uploadedImages, setUploadedImages] = useState<File[]>([])
  const [uploadedImageUrls, setUploadedImageUrls] = useState<
    Array<{ id: string; signedUrl: string }>
  >([])
  
  // Check if agent is running
  const currentAgentStatus = agentStatus?.find((status) => status.id === action.agentId)
  const isAgentRunning = currentAgentStatus?.status === "running"

  const displayContent =
    selectedVariation === -1 ? content : (localVariations?.[selectedVariation]?.post || content)

  const hasVariations = localVariations && localVariations.length > 0
  
  // Only show variations button for posts (LinkedIn doesn't support other types yet)
  const canHaveVariations = action.type === "post"
  const shouldShowVariations = canHaveVariations && action.status !== "approved"

  // Initialize uploaded images from action data on component mount
  React.useEffect(() => {
    const actionData = action.data as any
    if (actionData.imageData && Array.isArray(actionData.imageData)) {
      setUploadedImageUrls(
        actionData.imageData.map((media: any) => ({
          id: media.id || media.imageId,
          signedUrl: media.url,
        })),
      )
    }
  }, [action.data])

  // Update local variations when props change
  React.useEffect(() => {
    setLocalVariations(variations || [])
  }, [variations])

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCreatedAt(action.createdAt)
    }, 30000)
    return () => clearInterval(interval)
  }, [action.createdAt])

  const handleGenerateVariations = async () => {
    if (isGenerating) return
    
    setIsGenerating(true)
    try {
      toast({
        title: "Generating variations...",
        description: "Your agent is generating 4 alternative versions.",
      })
      
      const result = await generateVariations(
        agentData.id,
        content,
        "post" // LinkedIn only supports posts for now
      )
      
      if (result.error) {
        throw new Error(result.error)
      }
      
      if (result.data && result.data.length > 0) {
        setLocalVariations(result.data)
        
        setActions((prev) => {
          const newActions = [...prev]
          const index = newActions.findIndex((a) => a.id === action.id)
          if (index !== -1) {
            const currentAction = newActions[index]
            const updatedData = { ...currentAction.data } as any
            updatedData.variations = result.data
            
            newActions[index] = {
              ...currentAction,
              data: updatedData,
            }
          }
          return newActions
        })
        
        toast({
          title: "✨ Variations generated!",
          description: `Created ${result.data.length} alternative versions. Use the dropdown to select one.`,
        })
      } else {
        throw new Error("No variations returned from server")
      }
    } catch (error) {
      console.error("Failed to generate variations:", error)
      toast({
        title: "Error generating variations",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const handleMediaLibrarySelect = async (selectedMedia: UserMedia[]) => {
    if (selectedMedia.length === 0) return

    try {
      // Get current image data from action
      const actionData = action.data as any
      const currentImages = actionData.imageData || []

      // Create media references from selected media
      const newMediaReferences = selectedMedia.map((media) => ({
        id: media.id,
        url: media.signedUrl,
        mimeType: media.mimeType,
        path: media.path,
      }))

      // Combine with existing images
      const allImages = [...currentImages, ...newMediaReferences]

      // Check the 4 image limit
      if (allImages.length > 4) {
        toast({
          title: "Too many images",
          description: "You can only add up to 4 images",
          variant: "destructive",
        })
        return
      }

      // Update the action with the new media references
      const { error: updateError } = await updateActionMedia(action.id, allImages, "image")
      if (updateError) {
        toast({
          title: "Error",
          description: updateError,
          variant: "destructive",
        })
        return
      }

      // Update local state
      setUploadedImageUrls(
        allImages.map((img: any) => ({
          id: img.id,
          signedUrl: img.url,
        })),
      )

      // Update actions state
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((a) => a.id === action.id)
        if (index !== -1) {
          const currentAction = newActions[index]
          const updatedData = { ...currentAction.data } as any
          updatedData.imageData = allImages
          newActions[index] = {
            ...currentAction,
            data: updatedData,
          }
        }
        return newActions
      })

      toast({
        title: "Success",
        description: `${selectedMedia.length} image${selectedMedia.length === 1 ? "" : "s"} added successfully`,
      })
    } catch (err: any) {
      console.error("[Client] Media library select error:", err)
      toast({
        title: "Error",
        description: err.message || "Failed to add images from library",
        variant: "destructive",
      })
    }
  }

  const handleDeleteImage = async (imageId: string) => {
    try {
      // Get current image data from action
      const actionData = action.data as any
      const currentImages = actionData.imageData || []

      // Filter out the deleted image
      const updatedImages = currentImages.filter((img: any) => (img.id || img.imageId) !== imageId)

      // Update the action with the new media references
      const { error: updateError } = await updateActionMedia(action.id, updatedImages, "image")
      if (updateError) {
        toast({
          title: "Error",
          description: updateError,
          variant: "destructive",
        })
        return
      }

      // Note: We only unlink from the post, we don't delete from the bucket
      // The media stays in the user's media library for reuse

      // Update local state
      setUploadedImageUrls((prev) => prev.filter((img) => img.id !== imageId))

      // Update actions state
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((a) => a.id === action.id)
        if (index !== -1) {
          const currentAction = newActions[index]
          const updatedData = { ...currentAction.data } as any
          updatedData.imageData = updatedImages
          newActions[index] = {
            ...currentAction,
            data: updatedData,
          }
        }
        return newActions
      })

      toast({
        title: "Success",
        description: "Image removed successfully",
      })
    } catch (err: any) {
      console.error("[Client] Delete image error:", err)
      toast({
        title: "Error",
        description: err.message || "Failed to remove image",
        variant: "destructive",
      })
    }
  }

  const handleUpload = async () => {
    console.log("[Client] handleUpload called with", uploadedImages.length, "images")
    if (uploadedImages.length > 0) {
      try {
        console.log("[Client] Calling uploadUserMediaFiles with", uploadedImages.length, "files")
        const { data, error } = await uploadUserMediaFiles(uploadedImages)

        if (error || !data) {
          console.error("[Client] Upload error:", error)
          toast({
            title: "Error",
            description: error || "Failed to upload images",
            variant: "destructive",
          })
          throw new Error(error || "Failed to upload images")
        } else {
          console.log("[Client] Upload success:", data)
          const newMediaReferences = data.map((file: any) => ({
            id: file.id,
            url: file.signedUrl || "",
            imageId: file.id,
            summary: file.summary,
            mimeType: file.mimeType,
            path: file.path,
          }))
          setUploadedImageUrls(
            data.map((file: any) => ({ id: file.id, signedUrl: file.signedUrl || "" })),
          )

          // Get existing images from action
          const actionData = action.data as any
          const existingImages = actionData.imageData || []

          // Combine existing and new images
          const allImages = [...existingImages, ...newMediaReferences]

          // Update the action with the combined media
          const { error: updateError } = await updateActionMedia(action.id, allImages, "image")
          if (updateError) {
            console.error("[Client] Update action media error:", updateError)
            throw new Error(updateError)
          }

          // Update local state to reflect the changes
          setActions((prev) => {
            const newActions = [...prev]
            const index = newActions.findIndex((a) => a.id === action.id)
            if (index !== -1) {
              const currentAction = newActions[index]
              const updatedData = { ...currentAction.data } as any
              updatedData.imageData = allImages
              newActions[index] = {
                ...currentAction,
                data: updatedData,
              }
            }
            return newActions
          })

          // Clear the uploaded images
          setUploadedImages([])
          toast({
            title: "Success",
            description: `${data.length} image${data.length > 1 ? "s" : ""} uploaded successfully`,
          })
        }
      } catch (err: any) {
        console.error("[Client] Upload error:", err)
        toast({
          title: "Error",
          description: err.message || "Failed to upload images",
          variant: "destructive",
        })
      }
    }
  }

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1 text-xs">
            <div className="group/time relative">
              <p
                className="text-muted-foreground pointer-events-none transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
                suppressHydrationWarning
              >
                {formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")}
              </p>
              <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
                {format(createdAt, "h:mm a").toLowerCase()}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1 text-sm">
            <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
            <span className="text-muted-foreground">{getActionMessage(action)}</span>
          </div>
        </div>

        {hasVariations && shouldShowVariations ? (
          <DropdownMenu>
            <TooltipProvider>
              <Tooltip delayDuration={0}>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-muted-foreground/30 hover:border-muted-foreground/50 h-7 flex-shrink-0 gap-1.5 px-4 text-xs font-normal"
                    >
                      <span className="text-muted-foreground hidden sm:inline">Variation:</span>
                      <span className="font-medium">
                        {selectedVariation === -1 ? "Original" : `Option ${selectedVariation + 2}`}
                      </span>
                      <ChevronDownIcon className="ml-1.5 h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  align="center"
                  className="bg-background/95 border-border text-muted-foreground text-xs backdrop-blur-sm"
                >
                  Choose post variation
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DropdownMenuContent
              align="end"
              className="max-h-[70vh] w-[420px] overflow-y-auto antialiased sm:w-[480px]"
            >
              <DropdownMenuLabel className="px-3 py-2 font-medium">
                Post Variations
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={async () => {
                  setSelectedVariation(-1)
                  // Persist the selection to database
                  const { error } = await updateActionContent(
                    action.id,
                    content, // Pass current content (won't be changed due to onlyUpdateSelection flag)
                    "post", // LinkedIn is always post type
                    undefined, // undefined means original
                    true // onlyUpdateSelection flag
                  )
                  if (error) {
                    console.error("Failed to update variation selection:", error)
                    toast({
                      title: "Failed to update selection",
                      description: error,
                      variant: "destructive",
                    })
                  } else {
                    // Update the action in the local state
                    setActions((prev) => {
                      return prev.map((a) => {
                        if (a.id === action.id) {
                          const updatedData = { ...a.data } as any
                          updatedData.selectedVariationIndex = undefined
                          return { ...a, data: updatedData }
                        }
                        return a
                      })
                    })
                  }
                }}
                className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
              >
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="min-w-[80px] text-sm font-medium">Original</span>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {originalVersion?.style && (
                      <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                        {originalVersion.style}
                      </span>
                    )}
                  </div>
                </div>
                {originalVersion?.objectives && (
                  <span className="text-muted-foreground line-clamp-1 text-xs">
                    {originalVersion.objectives[0]}
                  </span>
                )}
              </DropdownMenuItem>

              {localVariations.map((variation, index) => (
                <DropdownMenuItem
                  key={index}
                  onClick={async () => {
                    setSelectedVariation(index)
                    // Persist the selection to database
                    const variationContent = localVariations[index]?.post || content
                    const { error } = await updateActionContent(
                      action.id,
                      variationContent, // Pass the variation content (won't be changed due to onlyUpdateSelection flag)
                      "post", // LinkedIn is always post type
                      index, // variation index
                      true // onlyUpdateSelection flag
                    )
                    if (error) {
                      console.error("Failed to update variation selection:", error)
                      toast({
                        title: "Failed to update selection",
                        description: error,
                        variant: "destructive",
                      })
                    } else {
                      // Update the action in the local state
                      setActions((prev) => {
                        return prev.map((a) => {
                          if (a.id === action.id) {
                            const updatedData = { ...a.data } as any
                            updatedData.selectedVariationIndex = index
                            return { ...a, data: updatedData }
                          }
                          return a
                        })
                      })
                    }
                  }}
                  className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
                >
                  <div className="flex w-full items-center justify-between gap-4">
                    <span className="min-w-[80px] text-sm font-medium">Option {index + 2}</span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {variation.lengthType && (
                        <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                          {variation.lengthType}
                        </span>
                      )}
                      {variation.style && (
                        <span className="bg-muted rounded px-1.5 py-0.5 text-xs font-medium">
                          {variation.style}
                        </span>
                      )}
                    </div>
                  </div>
                  {variation.objectives && variation.objectives[0] && (
                    <span className="text-muted-foreground line-clamp-1 text-xs">
                      {variation.objectives[0]}
                    </span>
                  )}
                  <span className="text-muted-foreground/70 text-xs">
                    {variation.post.length} characters
                  </span>
                </DropdownMenuItem>
              ))}
              
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleGenerateVariations}
                disabled={!isAgentRunning || action.status === "approved" || isGenerating}
                className="flex cursor-pointer items-center gap-2 px-3 py-2"
              >
                {isGenerating ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                <span className="text-sm">
                  {isGenerating ? "Generating..." : "Generate New Variations"}
                </span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : shouldShowVariations ? (
          // Show Generate Variations button when no variations exist
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateVariations}
                  disabled={!isAgentRunning || isGenerating}
                  className="gap-2 text-xs"
                >
                  {isGenerating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {isGenerating ? "Generating..." : "Generate Variations"}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{!isAgentRunning ? "You must start your agent to generate variations" : "Generate 4 alternative versions"}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : null}
      </div>

      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
        <div className="flex items-center gap-2">
          <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
            {(agentData.credentials?.data as LinkedInCredentials).picture ? (
              <img
                src={(agentData.credentials?.data as LinkedInCredentials).picture}
                className="bg-muted h-8 w-8 rounded-full object-cover object-center"
              />
            ) : (
              <UserIcon className="size-4" />
            )}
          </div>
          <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
            {agentData.name}
          </span>
        </div>
        <EditableText
          value={displayContent}
          onSave={async (newValue) => {
            const { data, error } = await updateActionContent(
              action.id,
              newValue,
              action.type as "post" | "reply" | "quote",
              selectedVariation === -1 ? undefined : selectedVariation, // Pass variation index
            )
            if (error || !data) {
                           toast({
               title: "Error",
               description: error || "Failed to update content",
               variant: "destructive",
             })
             throw new Error(error || "Failed to update content")
           }
           
           // Update local state to reflect the changes
           setActions((prev) => {
             const newActions = [...prev]
             const index = newActions.findIndex((a) => a.id === action.id)
             if (index !== -1) {
               const currentAction = newActions[index]
               const updatedData = { ...currentAction.data } as any
               
               // Check if we're updating a variation
               const isEditingVariation = selectedVariation !== -1
               
               if (isEditingVariation) {
                 // Update the specific variation
                 if (updatedData.variations && Array.isArray(updatedData.variations)) {
                   updatedData.variations[selectedVariation] = {
                     ...updatedData.variations[selectedVariation],
                     post: newValue,
                   }
                   // Update local variations state to keep them in sync
                   setLocalVariations(updatedData.variations)
                 }
               } else {
                 // Update the original content (LinkedIn format)
                 updatedData.content = newValue
                 
                 // Also update the originalVersion if it exists
                 if (updatedData.originalVersion) {
                   updatedData.originalVersion.post = newValue
                 }
               }
               
               // Store the selected variation index for approval
               updatedData.selectedVariationIndex = selectedVariation
               
               newActions[index] = {
                 ...currentAction,
                 data: updatedData,
               }
             }
             return newActions
           })
           
           toast({
             title: "Content updated",
             description: selectedVariation === -1 
               ? "The original post content has been updated successfully." 
               : `Variation ${selectedVariation + 2} has been updated successfully.`,
           })
          }}
          className="w-full text-sm break-words whitespace-pre-wrap"
          disabled={action.status === "approved"}
        />
        <div className="flex items-center justify-between">
          <MediaLibraryPopover
            onMediaSelect={handleMediaLibrarySelect}
            disabled={action.status === "approved"}
            trigger={
              <Button variant="ghost" size="sm" className="gap-1" disabled={action.status === "approved"}>
                <ImagePlusIcon className="size-4" />
                {uploadedImageUrls.length > 0 && <span className="text-xs">({uploadedImageUrls.length})</span>}
              </Button>
            }
          />
        </div>
        {(uploadedImageUrls.length > 0 ||
          ((action.data as any).imageData && (action.data as any).imageData.length > 0)) && (
          <ImagePreviewGrid
            imageUrls={
              uploadedImageUrls.length > 0
                ? uploadedImageUrls.map((img) => ({
                    url: img.signedUrl,
                    id: img.id,
                  }))
                : ((action.data as any).imageData || []).map((img: any) => ({
                    url: img.url,
                    id: img.id || img.imageId,
                  }))
            }
            onRemoveImage={
              action.status !== "approved"
                ? (index: number) => {
                    const imageToDelete =
                      uploadedImageUrls.length > 0
                        ? uploadedImageUrls[index]
                        : (action.data as any).imageData?.[index]
                    if (imageToDelete) {
                      handleDeleteImage(imageToDelete.id || imageToDelete.imageId)
                    }
                  }
                : undefined
            }
            editable={action.status !== "approved"}
          />
        )}
        {action.data.client === "linkedin" && (action.data as LinkedInAction).url ? (
          <a
            href={(action.data as LinkedInAction).url}
            target="_blank"
            className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
          >
            View on LinkedIn
            <HoverArrow overrideGroupName />
          </a>
        ) : undefined}
      </div>
    </>
  )
}
