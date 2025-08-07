import React, { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { ChevronDownIcon, UserIcon, InfoIcon, ExternalLinkIcon, MessagesSquareIcon, RepeatIcon, HeartIcon, UsersIcon, Sparkles, Loader2, XIcon, ImagePlusIcon } from "lucide-react"
import Link from "next/link"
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
import { InferSelectModel, actionsTable, TwitterCredentials, TwitterAction, Tweet } from "@squib/db"
import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { EditableText } from "@/components/custom/editable-text"
import { generateVariations } from "@/mutations/agent/generateVariations"
import { toast } from "@/utils/toast"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { updateActionMedia } from "@/mutations/agent/updateActionMedia"
import { uploadUserMediaFiles } from "@/lib/upload-user-media"
import EnhancedMediaUploadButton from "./enhanced-media-upload-button"
import ImagePreviewGrid from "./image-preview-grid"
import MediaLibraryPopover from "./media-library-popover"
import { UserMedia } from "@/fetches/user/getUserMedia"

const getActionMessage = (action: InferSelectModel<typeof actionsTable>) => {
  const actionMessage = {
    post: {
      pending: "wants to post",
      rejected: "post was rejected",
      approved: "posted",
      scheduled: "is scheduled to post",
    },
    reply: {
      pending: "wants to reply",
      rejected: "reply was rejected",
      approved: "replied",
      scheduled: "is scheduled to reply",
    },
    like: {
      pending: "wants to like",
      rejected: "like was rejected",
      approved: "liked",
      scheduled: "is scheduled to like",
    },
    repost: {
      pending: "wants to repost",
      rejected: "repost was rejected",
      approved: "reposted",
      scheduled: "is scheduled to repost",
    },
    quote: {
      pending: "wants to quote",
      rejected: "quote was rejected",
      approved: "quoted",
      scheduled: "is scheduled to quote",
    },
  }
  return actionMessage[action.type]?.[
    action.status as keyof (typeof actionMessage)[typeof action.type]
  ]
}

export default function FeedItemContentWithVariations({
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
  
  // Check if agent is running
  const currentAgentStatus = agentStatus?.find((status) => status.id === action.agentId)
  const isAgentRunning = currentAgentStatus?.status === "running"

  const displayContent =
    selectedVariation === -1 
      ? content 
      : (localVariations?.[selectedVariation]?.post || 
         localVariations?.[selectedVariation]?.reply || 
         localVariations?.[selectedVariation]?.quote || 
         content)
  const hasVariations = localVariations && localVariations.length > 0
  
  // Only show variations button for posts (temporarily disabled for replies and quotes)
  const canHaveVariations = action.type === "post" // || action.type === "reply" || action.type === "quote"
  const shouldShowVariations = canHaveVariations && action.status !== "approved"


  const [uploadedImages, setUploadedImages] = useState<File[]>([])
  const [uploadedImageUrls, setUploadedImageUrls] = useState<
    Array<{ id: string; signedUrl: string }>
  >([])

  // Initialize uploaded images from action data on component mount
  React.useEffect(() => {
    const actionData = action.data as any
    if (actionData.imageData && Array.isArray(actionData.imageData)) {
      setUploadedImageUrls(
        actionData.imageData.map((media: any) => ({
          id: media.id,
          signedUrl: media.url,
        })),
      )
    }
  }, [action.data])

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
      const updatedImages = currentImages.filter((img: any) => img.id !== imageId)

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
            mimeType: file.mimeType,
            path: file.path,
          }))
          setUploadedImageUrls(
            data.map((file: any) => ({ id: file.id, signedUrl: file.signedUrl || "" })),
          )

          // Update the action with the new media references
          const { error: updateError } = await updateActionMedia(
            action.id,
            newMediaReferences,
            "image",
          )
          if (updateError) {
            toast({
              title: "Error",
              description: updateError,
              variant: "destructive",
            })
          } else {
            // Update local state to reflect the changes
            setActions((prev) => {
              const newActions = [...prev]
              const index = newActions.findIndex((a) => a.id === action.id)
              if (index !== -1) {
                const currentAction = newActions[index]
                const updatedData = { ...currentAction.data } as any
                updatedData.imageData = newMediaReferences
                newActions[index] = {
                  ...currentAction,
                  data: updatedData,
                }
              }
              return newActions
            })

            toast({
              title: "Success",
              description: "Images uploaded successfully",
            })
          }
        }
      } catch (err: any) {
        console.error("[Client] Upload error:", err)
        toast({
          title: "Error",
          description: err.message || "Failed to upload images",
          variant: "destructive",
        })
        throw err
      }
    }
  }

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
        description: "You agent is generating 4 alternative versions.",
      })
      
      const result = await generateVariations(
        agentData.id,
        content,
        action.type as "post" | "reply" | "quote"
      )
      
      console.log("Generate variations result:", result)
      
      if (result.error) {
        console.error("API returned error:", result.error)
        throw new Error(result.error)
      }
      
      // The API successfully returned variations
      if (result.data && result.data.length > 0) {
        console.log("Variations returned successfully:", result.data)
        
        // Update local state immediately
        setLocalVariations(result.data)
        
        // Update the action data with new variations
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

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-1 flex-col">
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
                      className="border-muted-foreground/30 hover:border-muted-foreground/50 h-7 flex-shrink-0 px-2.5 text-xs font-normal"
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
                  Choose {action.type} variation
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DropdownMenuContent
              align="end"
              className="max-h-[70vh] w-[420px] overflow-y-auto antialiased sm:w-[480px]"
            >
              <DropdownMenuLabel className="px-3 py-2 font-medium">
                {action.type === "post" ? "Post" : action.type === "reply" ? "Reply" : "Quote"}{" "}
                Variations
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={async () => {
                  setSelectedVariation(-1)
                  // Persist the selection to database
                  const { error } = await updateActionContent(
                    action.id,
                    content, // Pass current content (won't be changed due to onlyUpdateSelection flag)
                    action.type as "post" | "reply" | "quote",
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
                {(originalVersion?.objectives?.[0] || originalVersion?.reasoning) && (
                  <span className="text-muted-foreground line-clamp-1 text-xs">
                    {originalVersion.objectives?.[0] || originalVersion.reasoning}
                  </span>
                )}
              </DropdownMenuItem>

              {localVariations.map((variation, index) => (
                <DropdownMenuItem
                  key={index}
                  onClick={async () => {
                    setSelectedVariation(index)
                    // Persist the selection to database
                    const variationContent = localVariations[index]?.post || 
                                           localVariations[index]?.reply || 
                                           localVariations[index]?.quote || 
                                           content
                    const { error } = await updateActionContent(
                      action.id,
                      variationContent, // Pass the variation content (won't be changed due to onlyUpdateSelection flag)
                      action.type as "post" | "reply" | "quote",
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
                  {(variation.objectives?.[0] || variation.reasoning) && (
                    <span className="text-muted-foreground line-clamp-1 text-xs">
                      {variation.objectives?.[0] || variation.reasoning}
                    </span>
                  )}
                  <span className="text-muted-foreground/70 text-xs">
                    {(variation.post || variation.reply || variation.quote || "").length} characters
                  </span>
                </DropdownMenuItem>
              ))}
              
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleGenerateVariations}
                disabled={action.status === "approved" || isGenerating}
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
              {!isAgentRunning && (
                <TooltipContent>
                  <p>You must start your agent to generate variations</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        ) : null}
      </div>

      {action.type === "post" ? (
        // Post layout
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          {(agentData.credentials?.data as TwitterCredentials)?.username ? (
            <a
              href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
              target="_blank"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                {(agentData.credentials?.data as TwitterCredentials).username.charAt(0)}
              </div>
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
                <HoverArrow overrideGroupName />
              </span>
            </a>
          ) : (
            <Link
              href="/dashboard/settings/platforms"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                <UserIcon className="size-4" />
              </div>
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                Link X account
                <HoverArrow overrideGroupName />
              </span>
            </Link>
          )}
          <EditableText
            value={displayContent}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                action.type as "post" | "reply" | "quote",
                selectedVariation === -1 ? undefined : selectedVariation,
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

                  const isEditingVariation = selectedVariation !== -1

                  if (isEditingVariation) {
                    if (updatedData.variations && Array.isArray(updatedData.variations)) {
                      const contentKey =
                        action.type === "post"
                          ? "post"
                          : action.type === "reply"
                            ? "reply"
                            : "quote"
                      updatedData.variations[selectedVariation] = {
                        ...updatedData.variations[selectedVariation],
                        [contentKey]: newValue,
                      }
                      // Update local variations state to keep them in sync
                      setLocalVariations(updatedData.variations)
                    }
                  } else {
                    if (
                      typeof updatedData.content === "object" &&
                      updatedData.content.text !== undefined
                    ) {
                      updatedData.content.text = newValue
                    } else {
                      updatedData.content = { type: "text", text: newValue }
                    }

                    if (updatedData.originalVersion) {
                      const contentKey =
                        action.type === "post"
                          ? "post"
                          : action.type === "reply"
                            ? "reply"
                            : "quote"
                      updatedData.originalVersion[contentKey] = newValue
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
                  ? `The original ${action.type} content has been updated successfully.` 
                  : `Variation ${selectedVariation + 2} has been updated successfully.`,
              })
            }}
            className="w-full text-sm break-words whitespace-pre-wrap"
            disabled={action.status === "approved"}
          />
          {action.data.client === "twitter" &&
            action.data.type === "post" &&
            action.data.content.type === "image" &&
            action.data.content.url.length > 0 && (
              <div className="flex items-center gap-2">
                {action.data.content.url.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
                  >
                    <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                      <ExternalLinkIcon className="text-background size-4" />
                    </div>
                    <img
                      src={url}
                      className="z-0 h-24 w-24 rounded-md object-cover object-center"
                    />
                  </a>
                ))}
              </div>
            )}
          {/* Display images - both uploaded and stored */}
          <ImagePreviewGrid
            images={action.status === "approved" ? [] : uploadedImages}
            imageUrls={
              action.status === "approved"
                ? (action.data as any).imageData || []
                : uploadedImageUrls.map((img) => ({ url: img.signedUrl, id: img.id }))
            }
            onRemoveImage={(index) => {
              if (action.status === "approved") return // Cannot remove from approved posts

              if (uploadedImages.length > 0) {
                // Removing from new uploads
                setUploadedImages((prev) => prev.filter((_, i) => i !== index))
                setUploadedImageUrls((prev) => prev.filter((_, i) => i !== index))
              } else {
                // Removing from existing uploads
                const imageToRemove = uploadedImageUrls[index]
                if (imageToRemove) {
                  handleDeleteImage(imageToRemove.id)
                }
              }
            }}
            editable={action.status !== "approved"}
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
            {action.data.client === "twitter" &&
            "posted" in action.data &&
            (action.data as TwitterAction).posted?.tweetId ? (
              <a
                href={
                  (action.data as TwitterAction).posted?.url ||
                  `https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${(action.data as TwitterAction).posted?.tweetId}`
                }
                target="_blank"
                className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
              >
                View on X
                <HoverArrow overrideGroupName />
              </a>
            ) : undefined}
          </div>
        </div>
      ) : (
        // Reply/Quote layout - shows original tweet first, then response
        <div className="flex flex-col gap-2">
          {/* Original tweet being replied to or quoted */}
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            {(() => {
              const tweetData =
                action.type === "quote"
                  ? (action.data as TwitterAction & { type: "quote" }).quotedTweet
                  : action.type === "reply"
                    ? (action.data as TwitterAction & { type: "reply" }).replyingTo
                    : null

              if (!tweetData) return null
              const formatNumber = (number: number) => {
                if (number >= 1000000) return (number / 1000000).toFixed(1) + "M"
                if (number >= 1000) return (number / 1000).toFixed(1) + "K"
                return number.toLocaleString()
              }
              return (
                <>
                  <a
                    href={`https://x.com/${tweetData.username}`}
                    target="_blank"
                    className="group/arrow flex w-fit items-center gap-2 text-sm"
                  >
                    {tweetData.userAvatar ? (
                      <img src={tweetData.userAvatar} className="bg-muted h-8 w-8 rounded-full" />
                    ) : (
                      <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                        {tweetData.username?.charAt(0) || <UserIcon className="size-4" />}
                      </div>
                    )}
                    <div className="flex flex-col">
                      <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                        {`@${tweetData.username}`}
                        <HoverArrow overrideGroupName />
                      </span>
                      {tweetData.userFollowers && (
                        <span className="text-muted-foreground flex items-center gap-1 text-xs">
                          <UsersIcon className="size-3" />
                          {formatNumber(tweetData.userFollowers)}
                        </span>
                      )}
                    </div>
                  </a>
                  <div className="flex flex-col gap-1">
                    <p className="w-full text-sm break-words whitespace-pre-wrap">
                      {tweetData.text}
                    </p>
                    {tweetData.photos?.length > 0 && (
                      <div className="flex items-center gap-2">
                        {tweetData.photos.slice(0, 4).map((photo: Tweet["photos"][0]) => (
                          <a
                            key={photo.url}
                            href={photo.url}
                            target="_blank"
                            className="group/photo group/photo relative flex items-center justify-center overflow-hidden rounded-md"
                          >
                            <div className="bg-foreground/50 absolute inset-0 z-10 flex items-center justify-center opacity-0 transition-opacity duration-75 group-hover/photo:opacity-100">
                              <ExternalLinkIcon className="text-background size-4" />
                            </div>
                            <img
                              src={photo.url}
                              className="z-0 h-24 w-24 rounded-md object-cover object-center"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="text-muted-foreground flex items-center gap-4">
                    {tweetData.replies !== undefined && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <MessagesSquareIcon className="size-3 text-blue-800 dark:text-blue-300" />
                        {formatNumber(tweetData.replies)}
                      </span>
                    )}
                    {tweetData.retweets !== undefined && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
                        {formatNumber(tweetData.retweets)}
                      </span>
                    )}
                    {tweetData.likes !== undefined && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
                        {formatNumber(tweetData.likes)}
                      </span>
                    )}
                    <a
                      href={`https://x.com/${tweetData.username}/status/${tweetData.id}`}
                      target="_blank"
                      className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
                    >
                      View on X
                      <HoverArrow overrideGroupName />
                    </a>
                  </div>
                </>
              )
            })()}
          </div>

          {/* "And replied with" or "And said" text */}
          <span className="text-muted-foreground text-xs">
            {action.type === "quote" ? "And said" : "And replied with"}
          </span>
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            {agentData.credentials && (
              <a
                href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}`}
                target="_blank"
                className="group/arrow flex w-fit items-center gap-2 text-sm"
              >
                <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                  {(agentData.credentials?.data as TwitterCredentials).username?.charAt(0) || (
                    <UserIcon className="size-4" />
                  )}
                </div>
                <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                  {`@${(agentData.credentials?.data as TwitterCredentials).username}`}
                  <HoverArrow overrideGroupName />
                </span>
              </a>
            )}

            <EditableText
              value={displayContent}
              onSave={async (newValue) => {
                const { data, error } = await updateActionContent(
                  action.id,
                  newValue,
                  action.type as "post" | "reply" | "quote",
                  selectedVariation === -1 ? undefined : selectedVariation,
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

                    const isEditingVariation = selectedVariation !== -1

                    if (isEditingVariation) {
                      if (updatedData.variations && Array.isArray(updatedData.variations)) {
                        const contentKey =
                          action.type === "post"
                            ? "post"
                            : action.type === "reply"
                              ? "reply"
                              : "quote"
                        updatedData.variations[selectedVariation] = {
                          ...updatedData.variations[selectedVariation],
                          [contentKey]: newValue,
                        }
                        // Update local variations state to keep them in sync
                        setLocalVariations(updatedData.variations)
                      }
                    } else {
                      if (
                        typeof updatedData.content === "object" &&
                        updatedData.content.text !== undefined
                      ) {
                        updatedData.content.text = newValue
                      } else {
                        updatedData.content = { type: "text", text: newValue }
                      }

                      if (updatedData.originalVersion) {
                        const contentKey =
                          action.type === "post"
                            ? "post"
                            : action.type === "reply"
                              ? "reply"
                              : "quote"
                        updatedData.originalVersion[contentKey] = newValue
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
                  description:
                    selectedVariation === -1
                      ? `The original ${action.type} content has been updated successfully.`
                      : `Variation ${selectedVariation + 2} has been updated successfully.`,
                })
              }}
              className="w-full text-sm break-words whitespace-pre-wrap"
              disabled={action.status === "approved"}
            />
            {/* Display images - both uploaded and stored */}
            <ImagePreviewGrid
              images={action.status === "approved" ? [] : uploadedImages}
              imageUrls={
                action.status === "approved"
                  ? (action.data as any).imageData || []
                  : uploadedImageUrls.map((img) => ({ url: img.signedUrl, id: img.id }))
              }
              onRemoveImage={(index) => {
                if (action.status === "approved") return // Cannot remove from approved posts

                if (uploadedImages.length > 0) {
                  // Removing from new uploads
                  setUploadedImages((prev) => prev.filter((_, i) => i !== index))
                } else {
                  // Removing from existing uploads
                  const imageToRemove = uploadedImageUrls[index]
                  if (imageToRemove) {
                    handleDeleteImage(imageToRemove.id)
                  }
                }
              }}
              editable={action.status !== "approved"}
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
              {action.data.client === "twitter" && action.data.posted?.tweetId ? (
                <a
                  href={`https://x.com/${(agentData.credentials?.data as TwitterCredentials).username}/status/${action.data.posted.tweetId}`}
                  target="_blank"
                  className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
                >
                  View on X
                  <HoverArrow overrideGroupName />
                </a>
              ) : undefined}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
