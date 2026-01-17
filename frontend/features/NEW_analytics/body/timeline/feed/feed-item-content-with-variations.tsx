import { EditableTextWithSelection } from "@/components/custom/editable-text-with-selection"
import HoverArrow from "@/components/custom/hover-arrow"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { UserMedia } from "@/fetches/user/getUserMedia"
import { generateVariations } from "@/mutations/agent/generateVariations"
import { rewriteText } from "@/mutations/agent/rewriteText"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { updateActionMedia } from "@/mutations/agent/updateActionMedia"
import { processTextContent } from "@/utils/text"
import { toast } from "@/utils/toast"
import {
  actionsTable,
  InferSelectModel,
  KnowledgeCitation,
  PostVariation,
  Tweet,
  TwitterAction,
  TwitterCredentials,
} from "@squib/db"
import { format, formatDistanceToNow } from "date-fns"
import {
  BookOpenIcon,
  ExternalLinkIcon,
  HeartIcon,
  ImagePlusIcon,
  LayoutGrid,
  Loader2,
  MessagesSquareIcon,
  RepeatIcon,
  Sparkles,
  UserIcon,
  UsersIcon,
} from "lucide-react"
import Link from "next/link"
import React, { useState } from "react"
import ImagePreviewGrid from "./image-preview-grid"
import MediaLibraryPopover from "./media-library-popover"
import { ShareReviewLinkDialog } from "./share-review-link-dialog"
import { ToneComparisonModal } from "./tone-comparison-modal"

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
    dm: {
      pending: "wants to DM",
      rejected: "DM was rejected",
      approved: "sent DM",
      scheduled: "is scheduled to send DM",
    },
  }
  // Handle Twitter-specific action types only
  if (action.type in actionMessage) {
    return actionMessage[action.type as keyof typeof actionMessage]?.[
      action.status as keyof (typeof actionMessage)[keyof typeof actionMessage]
    ]
  }
  return undefined
}

export default function FeedItemContentWithVariations({
  editable,
  agentName,
  action,
  content,
}: {
  editable: boolean
  agentName: string
  action: InferSelectModel<typeof actionsTable>
  content: string
}) {
  const { agentData, setActions } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()
  const [createdAt, setCreatedAt] = useState(
    action.createdAt ? new Date(action.createdAt) : new Date(),
  )

  // Helper function to safely get Twitter username from credentials
  const getTwitterUsername = (): string | null => {
    const credentialsData = agentData.credentials?.data as TwitterCredentials | undefined
    return credentialsData?.username || null
  }

  // Get the current variations from action data (reactive to action.data changes)
  const actionData = React.useMemo(() => action.data as any, [action.data])
  let currentVariations = actionData.variations || []

  if (action.type === "dm" && currentVariations.length === 0 && actionData.message) {
    currentVariations = [
      {
        content: actionData.message,
        thought: "Original version",
        isOriginal: true,
      },
    ]
  }

  const currentSelectedIndex = actionData.selectedIndex ?? 0

  // Initialize local state
  const [selectedIndex, setSelectedIndex] = useState<number>(currentSelectedIndex)
  const [localVariations, setLocalVariations] = useState<PostVariation[]>(currentVariations)
  const [isGenerating, setIsGenerating] = useState(false)

  // Sync localVariations when action.data.variations changes
  React.useEffect(() => {
    const actionData = action.data as any
    let variations = actionData.variations || []

    if (action.type === "dm" && variations.length === 0 && actionData.message) {
      variations = [
        {
          content: actionData.message,
          thought: "Original version",
          isOriginal: true,
        },
      ]
    }

    setLocalVariations(variations)
  }, [action, action.data, action.id, action.type])

  // Check if agent is running
  const currentAgentStatus = agentStatus?.find((status) => status.id === action.agentId)
  const isAgentRunning = currentAgentStatus?.status === "running"

  const knowledgeCitations = React.useMemo<KnowledgeCitation[]>(() => {
    const data = action.data as any
    if (selectedIndex === 0) {
      if (data.content && typeof data.content === "object") {
        const contentCitations = data.content.knowledgeCitations || []
        if (contentCitations.length > 0) {
          return contentCitations
        }
      }
      if (Array.isArray(data.knowledgeCitations) && data.knowledgeCitations.length > 0) {
        return data.knowledgeCitations
      }
      return []
    }

    const selectedVariation = localVariations[selectedIndex]
    if (selectedVariation?.knowledgeCitations?.length) {
      return selectedVariation.knowledgeCitations
    }

    if (Array.isArray(data.knowledgeCitations) && data.knowledgeCitations.length > 0) {
      return data.knowledgeCitations
    }

    return []
  }, [action.data, selectedIndex, localVariations])

  // Get the display content based on selected index
  const rawContent = React.useMemo(() => {
    if (action.type === "dm") {
      const dmData = action.data as any
      const variationContent = localVariations[selectedIndex]?.content
      return variationContent != null ? variationContent : dmData.message || content
    }
    const variationContent = localVariations[selectedIndex]?.content
    return variationContent != null ? variationContent : content
  }, [localVariations, selectedIndex, content, action.type, action.data])

  const displayContent = React.useMemo(() => {
    return processTextContent(rawContent ?? "")
  }, [rawContent])

  const citationsForDisplay = React.useMemo(() => {
    if (knowledgeCitations.length > 0) {
      return knowledgeCitations
    }

    const matches = (rawContent || "").match(/\[KB\d+\]/gi) || []
    const markers = Array.from(new Set(matches)).map((marker) =>
      String(marker).replace(/[^0-9]/g, ""),
    )

    if (markers.length === 0) {
      return []
    }

    return markers.map((marker) => ({
      marker: `KB${marker}`,
      sourceName: `KB${marker}`,
    }))
  }, [knowledgeCitations, rawContent])
  const hasVariations = localVariations.length > 1 // More than just the original

  // Enable variations for posts, replies, quotes, and DMs
  const isDM = action.type === "dm"
  const canHaveVariations =
    action.type === "post" ||
    action.type === "reply" ||
    action.type === "quote" ||
    action.type === "dm"
  const shouldShowVariations = canHaveVariations && action.status !== "approved"

  const handleGenerateVariations = async () => {
    if (isGenerating) return

    setIsGenerating(true)
    try {
      const platform = actionData.client === "linkedin" ? "LinkedIn" : "Twitter"
      toast({
        title: "Generating tone variants...",
        description: `Creating distinct tones for ${platform}`,
      })

      const hasAIImages = actionData.imageData && actionData.imageData.length > 0
      const imageCount = hasAIImages ? actionData.imageData.length : 0

      const result = await generateVariations(
        agentData.id,
        content,
        action.type as "post" | "reply" | "quote" | "dm",
        action.id,
        hasAIImages,
        imageCount || 1,
        "dall-e-3",
        "",
      )

      if (result.error) {
        throw new Error(result.error)
      }

      if (result.data && result.data.length > 0) {
        const newVariations: PostVariation[] = [
          {
            content: content,
            thought: "Original version",
            isOriginal: true,
          },
          ...result.data.map((v: any) => ({
            content: v.post || v.reply || v.quote || v.content || v.message || "",
            thought: v.thought || v.reasoning || "",
            style: v.style,
            objectives: v.objectives,
            lengthType: v.lengthType,
            imageData: v.imageData || [],
            tone: v.tone,
          })),
        ]

        setLocalVariations(newVariations)
        setSelectedIndex(0)

        setActions((prev) => {
          const newActions = [...prev]
          const index = newActions.findIndex((a) => a.id === action.id)
          if (index !== -1) {
            const currentAction = newActions[index]
            const updatedData = { ...currentAction.data } as any
            updatedData.variations = newVariations
            updatedData.selectedIndex = 0
            newActions[index] = {
              ...currentAction,
              data: updatedData,
            }
          }
          return newActions
        })

        toast({
          title: "Success",
          description: `Generated ${result.data.length} tone variant${result.data.length === 1 ? "" : "s"}`,
        })
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to generate variations",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const renderShareButton = () =>
    action.status === "pending" ? (
      <ShareReviewLinkDialog action={action} size="sm" variant="outline" />
    ) : null
  const renderGenerateButton = () => {
    if (isDM && action.status !== "approved") {
      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                onClick={handleGenerateVariations}
                disabled={!isAgentRunning || isGenerating}
                className="h-7 gap-1.5 px-3"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span className="text-xs font-medium">
                  {isGenerating ? "Generating..." : "Generate Tone Variants"}
                </span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {!isAgentRunning
                ? "Start your agent to generate tone variants"
                : "Generate new tone variants with different voices"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )
    }
    return shouldShowVariations && !hasVariations ? (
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
              {isGenerating ? "Generating..." : "Generate Tone Variants"}
            </Button>
          </TooltipTrigger>
          {!isAgentRunning && (
            <TooltipContent>
              <p>Start your agent to generate tone variants</p>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
    ) : null
  }

  const [uploadedImages, setUploadedImages] = useState<File[]>([])
  const [uploadedImageUrls, setUploadedImageUrls] = useState<
    Array<{ id: string; signedUrl: string }>
  >([])

  // Initialize uploaded images from action data on component mount
  React.useEffect(() => {
    if (actionData.imageData && Array.isArray(actionData.imageData)) {
      setUploadedImageUrls(
        actionData.imageData.map((media: any) => ({
          id: media.id,
          signedUrl: media.url,
        })),
      )
    }
  }, [actionData.imageData])

  React.useEffect(() => {
    const currentVariation = localVariations[selectedIndex]
    if (
      currentVariation &&
      currentVariation.imageData &&
      Array.isArray(currentVariation.imageData)
    ) {
      setUploadedImageUrls(
        currentVariation.imageData.map((media: any) => ({
          id: media.id,
          signedUrl: media.url,
        })),
      )
    } else if (actionData.imageData && Array.isArray(actionData.imageData)) {
      // Fallback to action imageData if variation doesn't have images
      setUploadedImageUrls(
        actionData.imageData.map((media: any) => ({
          id: media.id,
          signedUrl: media.url,
        })),
      )
    }
  }, [selectedIndex, localVariations, actionData.imageData])

  const handleMediaLibrarySelect = async (selectedMedia: UserMedia[]) => {
    if (selectedMedia.length === 0) return

    try {
      // Get current image data from action
      const currentImages = actionData.imageData || []

      // Check for duplicates
      const duplicates = selectedMedia.filter((media) =>
        currentImages.some((existing: any) => existing.id === media.id),
      )

      if (duplicates.length > 0) {
        toast({
          title: "Duplicate media",
          description: `${duplicates.length} file${duplicates.length === 1 ? " is" : "s are"} already attached to this post`,
          variant: "destructive",
        })
        return
      }

      // Filter out only non-duplicate media
      const uniqueMedia = selectedMedia.filter(
        (media) => !currentImages.some((existing: any) => existing.id === media.id),
      )

      // Create media references from selected media
      const newMediaReferences = uniqueMedia.map((media) => ({
        id: media.id,
        url: media.signedUrl,
        mimeType: media.mimeType,
        path: media.path,
      }))

      // Combine with existing images
      const allImages = [...currentImages, ...newMediaReferences]

      // Count videos in the combined media
      const videoCount = allImages.filter((media: any) =>
        media.mimeType?.startsWith("video/"),
      ).length

      // Check video limit (max 1 video per post)
      if (videoCount > 1) {
        toast({
          title: "Too many videos",
          description: "You can only add 1 video per post",
          variant: "destructive",
        })
        return
      }

      // Check the 2 media limit (applies to images, or 1 video)
      if (allImages.length > 2) {
        toast({
          title: "Too many files",
          description: "You can only add up to 2 images or 1 video per post",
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

      // Update local state
      setUploadedImageUrls((prev) => prev.filter((img) => img.id !== imageId))

      // Update the current variation's imageData
      setLocalVariations((prev) => {
        const newVariations = [...prev]
        if (newVariations[selectedIndex]) {
          newVariations[selectedIndex] = {
            ...newVariations[selectedIndex],
            imageData: (newVariations[selectedIndex].imageData || []).filter(
              (img: any) => img.id !== imageId,
            ),
          }
        }
        return newVariations
      })

      // Update actions state
      setActions((prev) => {
        const newActions = [...prev]
        const index = newActions.findIndex((a) => a.id === action.id)
        if (index !== -1) {
          const currentAction = newActions[index]
          const updatedData = { ...currentAction.data } as any
          updatedData.imageData = updatedImages

          // Also update variations in the action data
          if (updatedData.variations && updatedData.variations[selectedIndex]) {
            updatedData.variations[selectedIndex] = {
              ...updatedData.variations[selectedIndex],
              imageData: (updatedData.variations[selectedIndex].imageData || []).filter(
                (img: any) => img.id !== imageId,
              ),
            }
          }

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
      toast({
        title: "Error",
        description: err.message || "Failed to remove image",
        variant: "destructive",
      })
    }
  }

  // Update local variations when props change
  React.useEffect(() => {
    setLocalVariations(actionData.variations || [])
  }, [actionData.variations])

  React.useEffect(() => {
    if (action.createdAt) {
      setCreatedAt(new Date(action.createdAt))
    }
  }, [action.createdAt])

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCreatedAt((prev) => {
        return prev ? new Date(prev.getTime()) : new Date()
      })
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleVariationNavigation = async (direction: "prev" | "next" | number) => {
    const newIndex =
      typeof direction === "number"
        ? direction
        : direction === "prev"
          ? Math.max(0, selectedIndex - 1)
          : Math.min(localVariations.length - 1, selectedIndex + 1)

    if (newIndex === selectedIndex) return // No change needed

    setSelectedIndex(newIndex)

    // Persist the selection to database
    const variation = localVariations[newIndex]
    const { error } = await updateActionContent(
      action.id,
      variation.content,
      action.type as "post" | "reply" | "quote" | "dm",
      newIndex,
      true, // onlyUpdateSelection flag
    )

    if (error) {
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
            updatedData.selectedIndex = newIndex
            return { ...a, data: updatedData }
          }
          return a
        })
      })
    }
  }

  const handleRewriteSelection = async (
    selectedText: string,
    fullText: string,
    startIndex: number,
    endIndex: number,
    customPrompt?: string,
  ) => {
    // Use the actual action type for context
    const contextType =
      action.type === "post"
        ? "post for X (Twitter)"
        : action.type === "reply"
          ? "reply for X (Twitter)"
          : action.type === "quote"
            ? "quote for X (Twitter)"
            : action.type === "dm"
              ? "direct message for X (Twitter)"
              : "post for X (Twitter)"

    const { data, error } = await rewriteText(selectedText, fullText, contextType, customPrompt)

    if (error || !data) {
      console.error("Failed to rewrite text:", error || "No data returned")
      return selectedText
    }

    return data
  }

  return (
    <>
      <div className="mb-2 flex flex-col gap-2">
        {/* Mobile layout for header */}
        <div className="flex items-start justify-between gap-2 sm:hidden">
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center gap-1 text-xs">
              <div className="group/time relative">
                <p
                  className="text-muted-foreground transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
                  suppressHydrationWarning
                >
                  {createdAt ? format(createdAt, "h:mm a") : ""}
                </p>
                <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
                  {createdAt
                    ? formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")
                    : "just now"}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1 text-sm">
              <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
              <span className="text-muted-foreground whitespace-nowrap">
                {getActionMessage(action)}
              </span>
              {action.type === "dm" && (action.data as any).recipientHandle && (
                <span className="text-muted-foreground whitespace-nowrap">
                  {" "}
                  @{(action.data as any).recipientHandle}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderGenerateButton()}
            {renderShareButton()}
          </div>
        </div>

        {/* Desktop layout for header - show when no variations */}
        {!hasVariations && (
          <div className="hidden sm:flex sm:items-start sm:justify-between sm:gap-2">
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-center gap-1 text-xs">
                <div className="group/time relative">
                  <p
                    className="text-muted-foreground transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
                    suppressHydrationWarning
                  >
                    {createdAt ? format(createdAt, "h:mm a") : ""}
                  </p>
                  <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
                    {createdAt
                      ? formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")
                      : "just now"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1 text-sm">
                <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
                <span className="text-muted-foreground whitespace-nowrap">
                  {getActionMessage(action)}
                </span>
                {action.type === "dm" && (action.data as any).recipientHandle && (
                  <span className="text-muted-foreground whitespace-nowrap">
                    {" "}
                    @{(action.data as any).recipientHandle}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {renderGenerateButton()}
              {renderShareButton()}
            </div>
          </div>
        )}

        {hasVariations && shouldShowVariations ? (
          <>
            {/* Desktop layout for header when variations exist */}
            <div className="hidden sm:flex sm:w-full sm:flex-col sm:gap-2">
              {/* First line: timestamp aligned with "Variation X of Y" and Regenerate */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-xs">
                  <div className="group/time relative">
                    <p
                      className="text-muted-foreground pointer-events-none transition-opacity delay-100 duration-200 select-none group-hover/time:opacity-0 group-hover/time:delay-0"
                      suppressHydrationWarning
                    >
                      {createdAt
                        ? formatDistanceToNow(createdAt, { addSuffix: true }).replace("about ", "")
                        : "just now"}
                    </p>
                    <span className="text-muted-foreground absolute bottom-0 left-0 opacity-0 transition-opacity duration-200 group-hover/time:opacity-100 group-hover/time:delay-100">
                      {createdAt ? format(createdAt, "h:mm a").toLowerCase() : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs whitespace-nowrap">
                    Variation {selectedIndex + 1} of {localVariations.length}
                  </span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleGenerateVariations}
                          disabled={!isAgentRunning || isGenerating}
                          className="h-7 gap-1 px-2"
                        >
                          {isGenerating ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                          <span className="text-xs">
                            {isGenerating ? "Generating..." : "Regenerate"}
                          </span>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {!isAgentRunning
                          ? "Start your agent to generate tone variants"
                          : "Generate new tone variants with different voices"}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  {renderShareButton()}
                </div>
              </div>

              {/* Second line: action text */}
              <div className="flex flex-wrap items-center gap-1 text-sm">
                <p className="font-medium">{`${agentName}${action.status === "rejected" ? "'s" : ""}`}</p>
                <span className="text-muted-foreground whitespace-nowrap">
                  {getActionMessage(action)}
                </span>
                {action.type === "dm" && (action.data as any).recipientHandle && (
                  <span className="text-muted-foreground whitespace-nowrap">
                    {" "}
                    @{(action.data as any).recipientHandle}
                  </span>
                )}
              </div>

              {/* Tab-based tone selector */}
              {
                <>
                  <div className="flex items-center gap-2 pt-2">
                    <Tabs
                      value={selectedIndex.toString()}
                      onValueChange={(value) => handleVariationNavigation(parseInt(value))}
                      className="flex-1"
                    >
                      <div className="flex items-center gap-2">
                        <TabsList className="bg-muted/50 h-auto flex-wrap p-1">
                          {localVariations.map((variation, index) => (
                            <TabsTrigger
                              key={index}
                              value={index.toString()}
                              className="data-[state=active]:bg-background gap-1.5 px-2.5 py-1.5 text-xs data-[state=active]:shadow-sm"
                            >
                              {variation.tone?.label === "original" ? (
                                <span className="font-medium">Original</span>
                              ) : variation.tone?.label ? (
                                <>
                                  <div
                                    className={`h-2 w-2 rounded-full ${
                                      variation.tone.label === "professional"
                                        ? "bg-blue-500"
                                        : variation.tone.label === "conversational"
                                          ? "bg-green-500"
                                          : variation.tone.label === "inspirational"
                                            ? "bg-purple-500"
                                            : variation.tone.label === "educational"
                                              ? "bg-yellow-600"
                                              : variation.tone.label === "playful"
                                                ? "bg-pink-500"
                                                : variation.tone.label === "philosophical"
                                                  ? "bg-indigo-500"
                                                  : variation.tone.label === "tactical"
                                                    ? "bg-orange-500"
                                                    : "bg-gray-500"
                                    }`}
                                  />
                                  <span className="font-medium capitalize">
                                    {variation.tone.label}
                                  </span>
                                </>
                              ) : variation.style ? (
                                <span className="capitalize">{variation.style}</span>
                              ) : (
                                <span>V{index + 1}</span>
                              )}
                            </TabsTrigger>
                          ))}
                        </TabsList>
                        <ToneComparisonModal
                          variations={localVariations}
                          selectedIndex={selectedIndex}
                          onSelect={(index) => handleVariationNavigation(index)}
                          trigger={
                            <Button variant="outline" size="sm" className="h-8 gap-1.5 px-3">
                              <LayoutGrid className="h-3.5 w-3.5" />
                              <span className="hidden text-xs font-medium sm:inline">
                                Compare All
                              </span>
                            </Button>
                          }
                        />
                      </div>
                    </Tabs>
                  </div>

                  {/* Tone description for selected variant */}
                  {localVariations[selectedIndex]?.tone?.description && (
                    <div className="text-muted-foreground border-primary/30 border-l-2 py-1 pl-3 text-xs">
                      <span className="font-medium">
                        {localVariations[selectedIndex]?.tone?.description}
                      </span>
                      {localVariations[selectedIndex]?.tone?.attributes && (
                        <span className="ml-2">
                          • Formality: {localVariations[selectedIndex].tone.attributes.formality}•
                          Emotion: {localVariations[selectedIndex].tone.attributes.emotion}
                        </span>
                      )}
                    </div>
                  )}
                </>
              }
            </div>

            {/* Mobile layout for variations */}
            <div className="flex w-full flex-col gap-2 sm:hidden">
              {/* Mobile tone badges */}
              <div className="flex flex-wrap gap-1.5">
                {localVariations.map((variation, index) => (
                  <button
                    key={index}
                    onClick={() => handleVariationNavigation(index)}
                    className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                      index === selectedIndex
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {variation.tone?.label === "original" ? (
                      <span>Original</span>
                    ) : variation.tone?.label ? (
                      <>
                        <div
                          className={`h-1.5 w-1.5 rounded-full ${
                            variation.tone.label === "professional"
                              ? "bg-blue-500"
                              : variation.tone.label === "conversational"
                                ? "bg-green-500"
                                : variation.tone.label === "inspirational"
                                  ? "bg-purple-500"
                                  : variation.tone.label === "educational"
                                    ? "bg-yellow-600"
                                    : variation.tone.label === "playful"
                                      ? "bg-pink-500"
                                      : variation.tone.label === "philosophical"
                                        ? "bg-indigo-500"
                                        : variation.tone.label === "tactical"
                                          ? "bg-orange-500"
                                          : "bg-gray-500"
                          }`}
                        />
                        <span className="capitalize">{variation.tone.label}</span>
                      </>
                    ) : variation.style ? (
                      <span className="capitalize">{variation.style}</span>
                    ) : (
                      <span>V{index + 1}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Mobile comparison button */}
              <ToneComparisonModal
                variations={localVariations}
                selectedIndex={selectedIndex}
                onSelect={(index) => handleVariationNavigation(index)}
                trigger={
                  <Button variant="outline" size="sm" className="h-8 w-full gap-1.5">
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">Compare All Variations</span>
                  </Button>
                }
              />

              {/* Tone description on mobile */}
              {localVariations[selectedIndex]?.tone?.description && (
                <div className="text-muted-foreground bg-muted/30 rounded p-2 text-xs">
                  <span className="font-medium">
                    {localVariations[selectedIndex].tone.description}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>

      {action.type === "post" ? (
        // Post layout
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          {getTwitterUsername() ? (
            <a
              href={`https://x.com/${getTwitterUsername()}`}
              target="_blank"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold">
                {(agentData.credentials?.data as any)?.profileImageUrl ? (
                  <img
                    src={(agentData.credentials?.data as any).profileImageUrl}
                    alt={`@${getTwitterUsername()}`}
                    className="h-8 w-8 rounded-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      target.style.display = "none"
                      const fallback = target.nextElementSibling as HTMLElement
                      fallback.style.display = "flex"
                    }}
                  />
                ) : null}
                <div
                  className="hidden h-8 w-8 items-center justify-center"
                  style={{
                    display: (agentData.credentials?.data as any)?.profileImageUrl
                      ? "none"
                      : "flex",
                  }}
                >
                  {getTwitterUsername()?.charAt(0)}
                </div>
              </div>
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${getTwitterUsername()}`}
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
          <EditableTextWithSelection
            key={`${action.id}-${selectedIndex}-${displayContent.substring(0, 50)}-${displayContent.length}`}
            value={displayContent}
            actionId={action.id}
            editable={true}
            onRewriteSelection={handleRewriteSelection}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                action.type as "post" | "reply" | "quote" | "dm",
                selectedIndex,
              )
              if (error || !data) {
                toast({
                  title: "Error",
                  description: error || "Failed to update content",
                  variant: "destructive",
                })
                throw new Error(error || "Failed to update content")
              }

              // Update ONLY global state - let useEffect sync to local state
              setActions((prev) => {
                const newActions = [...prev]
                const index = newActions.findIndex((a) => a.id === action.id)
                if (index !== -1) {
                  const currentAction = newActions[index]
                  const updatedData = { ...currentAction.data } as any

                  // Initialize variations if they don't exist
                  if (!updatedData.variations || updatedData.variations.length === 0) {
                    updatedData.variations = [
                      {
                        content: newValue,
                        thought: "Original version",
                        isOriginal: true,
                      },
                    ]
                    updatedData.selectedIndex = 0
                  } else {
                    // Update the existing variation content
                    updatedData.variations[selectedIndex] = {
                      ...updatedData.variations[selectedIndex],
                      content: newValue,
                    }
                  }

                  // Update the main content if it's the original
                  if (selectedIndex === 0) {
                    if (
                      typeof updatedData.content === "object" &&
                      updatedData.content.text !== undefined
                    ) {
                      updatedData.content.text = newValue
                    } else {
                      updatedData.content = { type: "text", text: newValue }
                    }
                  }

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
                  selectedIndex === 0
                    ? `The original ${action.type} content has been updated successfully.`
                    : `Variation ${selectedIndex + 1} has been updated successfully.`,
              })
            }}
            className="w-full text-sm break-words whitespace-pre-wrap"
            disabled={action.status === "approved" || action.status === "flagged"}
          />
          {/* Article metadata display */}
          {actionData.articleMetadata && (
            <div className="bg-muted/30 mt-3 space-y-2 rounded-lg border p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <a
                    href={actionData.articleMetadata.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group/article hover:text-primary flex items-center gap-2 text-sm font-medium transition-colors"
                  >
                    <span className="truncate text-wrap">{actionData.articleMetadata.title}</span>
                    <ExternalLinkIcon className="h-3.5 w-3.5 flex-shrink-0 opacity-0 transition-opacity group-hover/article:opacity-100" />
                  </a>
                  {actionData.articleMetadata.domain && (
                    <p className="text-muted-foreground mt-1 text-xs">
                      {actionData.articleMetadata.domain}
                    </p>
                  )}
                </div>
              </div>
              {actionData.articleMetadata.publishedAt && (
                <p className="text-muted-foreground text-xs">
                  Published:{" "}
                  {new Date(actionData.articleMetadata.publishedAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              )}
              {actionData.articleMetadata.summary && (
                <p className="text-muted-foreground line-clamp-2 text-xs">
                  {actionData.articleMetadata.summary}
                </p>
              )}
            </div>
          )}
          {action.data.client === "twitter" &&
            action.data.type === "post" &&
            "content" in action.data &&
            typeof action.data.content === "object" &&
            action.data.content !== null &&
            "type" in action.data.content &&
            action.data.content.type === "image" &&
            "url" in action.data.content &&
            Array.isArray(action.data.content.url) &&
            action.data.content.url.length > 0 && (
              <div className="flex items-center gap-2">
                {action.data.content.url.map((url: string) => (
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
                      className="z-0 h-24 w-24 rounded-md object-contain object-center"
                    />
                  </a>
                ))}
              </div>
            )}
          {/* Display images - both uploaded and stored */}
          <ImagePreviewGrid
            images={
              action.status === "approved" || action.status === "flagged" ? [] : uploadedImages
            }
            imageUrls={
              action.status === "approved" || action.status === "flagged"
                ? actionData.imageData || []
                : uploadedImageUrls.map((img) => ({ url: img.signedUrl, id: img.id }))
            }
            onRemoveImage={(index) => {
              if (action.status === "approved" || action.status === "flagged") return // Cannot remove from approved posts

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
            imageGeneratingCount={actionData.imageGeneratingCount}
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MediaLibraryPopover
                onMediaSelect={handleMediaLibrarySelect}
                disabled={action.status === "approved" || action.status === "flagged"}
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1"
                    disabled={action.status === "approved" || action.status === "flagged"}
                  >
                    <ImagePlusIcon className="size-4" />
                    {uploadedImageUrls.length > 0 && (
                      <span className="text-xs">({uploadedImageUrls.length})</span>
                    )}
                  </Button>
                }
              />
              {citationsForDisplay.length > 0 ? (
                <KnowledgeCitationBadges citations={citationsForDisplay} />
              ) : null}
            </div>
            {action.data.client === "twitter" &&
            "posted" in action.data &&
            (action.data as TwitterAction).posted?.tweetId &&
            getTwitterUsername() ? (
              <a
                href={
                  (action.data as TwitterAction).posted?.url ||
                  `https://x.com/${getTwitterUsername()}/status/${(action.data as TwitterAction).posted?.tweetId}`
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
      ) : action.type === "quote" ? (
        // QUOTE layout - Shows your commentary first with quoted tweet embedded inside (like Twitter/X)
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          {agentData.credentials && getTwitterUsername() && (
            <a
              href={`https://x.com/${getTwitterUsername()}`}
              target="_blank"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold">
                {(agentData.credentials?.data as any)?.profileImageUrl ? (
                  <img
                    src={(agentData.credentials?.data as any).profileImageUrl}
                    alt={`@${getTwitterUsername()}`}
                    className="h-8 w-8 rounded-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      target.style.display = "none"
                      const fallback = target.nextElementSibling as HTMLElement
                      fallback.style.display = "flex"
                    }}
                  />
                ) : null}
                <div
                  className="hidden h-8 w-8 items-center justify-center"
                  style={{
                    display: (agentData.credentials?.data as any)?.profileImageUrl
                      ? "none"
                      : "flex",
                  }}
                >
                  {getTwitterUsername()?.charAt(0) || <UserIcon className="size-4" />}
                </div>
              </div>
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${getTwitterUsername()}`}
                <HoverArrow overrideGroupName />
              </span>
            </a>
          )}

          <EditableTextWithSelection
            value={displayContent}
            actionId={action.id}
            editable={true}
            onRewriteSelection={handleRewriteSelection}
            onSave={async (newValue) => {
              const { data, error } = await updateActionContent(
                action.id,
                newValue,
                action.type as "post" | "reply" | "quote" | "dm",
                selectedIndex,
              )
              if (error || !data) {
                toast({
                  title: "Error",
                  description: error || "Failed to update content",
                  variant: "destructive",
                })
                throw new Error(error || "Failed to update content")
              }

              // Update ONLY global state - let useEffect sync to local state
              setActions((prev) => {
                const newActions = [...prev]
                const index = newActions.findIndex((a) => a.id === action.id)
                if (index !== -1) {
                  const currentAction = newActions[index]
                  const updatedData = { ...currentAction.data } as any

                  // Initialize variations if they don't exist
                  if (!updatedData.variations || updatedData.variations.length === 0) {
                    updatedData.variations = [
                      {
                        content: newValue,
                        thought: "Original version",
                        isOriginal: true,
                      },
                    ]
                    updatedData.selectedIndex = 0
                  } else {
                    // Update the existing variation content
                    updatedData.variations[selectedIndex] = {
                      ...updatedData.variations[selectedIndex],
                      content: newValue,
                    }
                  }

                  // Update the main content if it's the original
                  if (selectedIndex === 0) {
                    if (
                      typeof updatedData.content === "object" &&
                      updatedData.content.text !== undefined
                    ) {
                      updatedData.content.text = newValue
                    } else {
                      updatedData.content = { type: "text", text: newValue }
                    }
                  }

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
                  selectedIndex === 0
                    ? `The original quote content has been updated successfully.`
                    : `Variation ${selectedIndex + 1} has been updated successfully.`,
              })
            }}
            className="w-full text-sm break-words whitespace-pre-wrap"
            disabled={action.status === "approved" || action.status === "flagged"}
          />

          {/* Embedded quoted tweet card - Twitter/X style */}
          {(() => {
            const quotedTweet = (action.data as TwitterAction & { type: "quote" }).quotedTweet

            if (!quotedTweet) {
              return (
                <div className="border-border bg-muted/30 rounded-lg border p-3">
                  <p className="text-muted-foreground text-sm">
                    ⚠️ The quoted tweet is no longer available.
                  </p>
                </div>
              )
            }

            const formatNumber = (number: number) => {
              if (number >= 1000000) return (number / 1000000).toFixed(1) + "M"
              if (number >= 1000) return (number / 1000).toFixed(1) + "K"
              return number.toLocaleString()
            }

            return (
              <div
                className="border-border bg-muted/30 hover:bg-muted/50 cursor-pointer rounded-lg border p-3 transition-colors"
                onClick={() =>
                  window.open(
                    `https://x.com/${quotedTweet.username}/status/${quotedTweet.id}`,
                    "_blank",
                  )
                }
              >
                <a
                  href={`https://x.com/${quotedTweet.username}`}
                  target="_blank"
                  className="group/arrow mb-2 flex w-fit items-center gap-2 text-sm"
                  onClick={(e) => e.stopPropagation()}
                >
                  {quotedTweet.userAvatar ? (
                    <img
                      src={quotedTweet.userAvatar}
                      className="bg-muted h-6 w-6 rounded-full object-cover"
                      onError={(e) => {
                        const target = e.currentTarget as HTMLImageElement
                        target.style.display = "none"
                        const fallback = target.nextElementSibling as HTMLElement
                        if (fallback) fallback.style.display = "flex"
                      }}
                    />
                  ) : null}
                  <div
                    className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
                    style={{ display: quotedTweet.userAvatar ? "none" : "flex" }}
                  >
                    {quotedTweet.username?.charAt(0) || <UserIcon className="size-3" />}
                  </div>
                  <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1 text-sm font-medium">
                    @{quotedTweet.username}
                  </span>
                </a>
                <p className="mb-2 text-sm break-words whitespace-pre-wrap">
                  {processTextContent(quotedTweet.text)}
                </p>
                {quotedTweet.photos?.length > 0 && (
                  <div className="mb-2 flex items-center gap-2">
                    {quotedTweet.photos.slice(0, 2).map((photo: Tweet["photos"][0]) => (
                      <img
                        key={photo.url}
                        src={photo.url}
                        className="h-20 w-20 rounded object-cover"
                        alt=""
                      />
                    ))}
                  </div>
                )}
                <div className="text-muted-foreground flex items-center gap-3 text-xs">
                  {quotedTweet.replies !== undefined && (
                    <span className="flex items-center gap-1">
                      <MessagesSquareIcon className="size-3" />
                      {formatNumber(quotedTweet.replies ?? 0)}
                    </span>
                  )}
                  {quotedTweet.retweets !== undefined && (
                    <span className="flex items-center gap-1">
                      <RepeatIcon className="size-3" />
                      {formatNumber(quotedTweet.retweets ?? 0)}
                    </span>
                  )}
                  {quotedTweet.likes !== undefined && (
                    <span className="flex items-center gap-1">
                      <HeartIcon className="size-3" />
                      {formatNumber(quotedTweet.likes ?? 0)}
                    </span>
                  )}
                </div>
              </div>
            )
          })()}

          {/* Display images - both uploaded and stored */}
          <ImagePreviewGrid
            images={
              action.status === "approved" || action.status === "flagged" ? [] : uploadedImages
            }
            imageUrls={
              action.status === "approved" || action.status === "flagged"
                ? actionData.imageData || []
                : uploadedImageUrls.map((img) => ({ url: img.signedUrl, id: img.id }))
            }
            onRemoveImage={(index) => {
              if (action.status === "approved" || action.status === "flagged") return // Cannot remove from approved posts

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
            imageGeneratingCount={actionData.imageGeneratingCount}
          />
          {/* Media library and posted info for quotes */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MediaLibraryPopover
                onMediaSelect={handleMediaLibrarySelect}
                disabled={action.status === "approved" || action.status === "flagged"}
                trigger={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1"
                    disabled={action.status === "approved" || action.status === "flagged"}
                  >
                    <ImagePlusIcon className="size-4" />
                    {uploadedImageUrls.length > 0 && (
                      <span className="text-xs">({uploadedImageUrls.length})</span>
                    )}
                  </Button>
                }
              />
              {citationsForDisplay.length > 0 ? (
                <KnowledgeCitationBadges citations={citationsForDisplay} />
              ) : null}
            </div>
            {action.data.client === "twitter" &&
            "posted" in action.data &&
            (action.data as TwitterAction).posted?.tweetId &&
            getTwitterUsername() ? (
              <a
                href={
                  (action.data as TwitterAction).posted?.url ||
                  `https://x.com/${getTwitterUsername()}/status/${(action.data as TwitterAction).posted?.tweetId}`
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
      ) : action.type === "reply" ? (
        // REPLY layout - Shows parent tweet first, then response with thread structure
        <div className="flex flex-col gap-2">
          {/* Parent tweet card with thread styling */}
          <div className="bg-background-secondary border-l-border flex flex-col gap-4 rounded-md border-l-2 p-3">
            {(() => {
              const tweetData = (action.data as TwitterAction & { type: "reply" }).replyingTo

              if (!tweetData) {
                return (
                  <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
                    <p className="text-muted-foreground text-sm">
                      ⚠️ The original post is no longer available. It may have been deleted or made
                      private.
                    </p>
                    <p className="text-muted-foreground text-xs">
                      This reply action cannot be completed.
                    </p>
                  </div>
                )
              }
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
                      {processTextContent(tweetData.text)}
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
                              className="z-0 h-24 w-24 rounded-md object-contain object-center"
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
                        {formatNumber(tweetData.replies ?? 0)}
                      </span>
                    )}
                    {tweetData.retweets !== undefined && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <RepeatIcon className="size-3 text-green-800 dark:text-green-300" />
                        {formatNumber(tweetData.retweets ?? 0)}
                      </span>
                    )}
                    {tweetData.likes !== undefined && (
                      <span className="text-muted-foreground flex items-center gap-1 text-xs">
                        <HeartIcon className="size-3 text-red-800 dark:text-red-300" />
                        {formatNumber(tweetData.likes ?? 0)}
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

          {/* Thread connector with subtle visual */}
          <div className="-mt-1 mb-1 flex items-center gap-2 pl-1">
            <svg width="20" height="24" viewBox="0 0 20 24" className="text-border">
              <path
                d="M 2 0 L 2 12 Q 2 16 6 16 L 20 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="text-muted-foreground text-xs font-medium">And replied with</span>
          </div>

          {/* Your response card with thread styling - indented to show hierarchy */}
          <div className="pl-6">
            <div className="bg-background-secondary border-l-border flex flex-col gap-4 rounded-md border-l-2 p-3">
              {agentData.credentials && getTwitterUsername() && (
                <a
                  href={`https://x.com/${getTwitterUsername()}`}
                  target="_blank"
                  className="group/arrow flex w-fit items-center gap-2 text-sm"
                >
                  <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold">
                    {(agentData.credentials?.data as any)?.profileImageUrl ? (
                      <img
                        src={(agentData.credentials?.data as any).profileImageUrl}
                        alt={`@${getTwitterUsername()}`}
                        className="h-8 w-8 rounded-full object-cover"
                        onError={(e) => {
                          const target = e.currentTarget as HTMLImageElement
                          target.style.display = "none"
                          const fallback = target.nextElementSibling as HTMLElement
                          fallback.style.display = "flex"
                        }}
                      />
                    ) : null}
                    <div
                      className="hidden h-8 w-8 items-center justify-center"
                      style={{
                        display: (agentData.credentials?.data as any)?.profileImageUrl
                          ? "none"
                          : "flex",
                      }}
                    >
                      {getTwitterUsername()?.charAt(0) || <UserIcon className="size-4" />}
                    </div>
                  </div>
                  <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                    {`@${getTwitterUsername()}`}
                    <HoverArrow overrideGroupName />
                  </span>
                </a>
              )}

              <EditableTextWithSelection
                key={`${action.id}-${selectedIndex}-${displayContent.substring(0, 50)}-${displayContent.length}`}
                value={displayContent}
                actionId={action.id}
                editable={true}
                onRewriteSelection={handleRewriteSelection}
                onSave={async (newValue) => {
                  const { data, error } = await updateActionContent(
                    action.id,
                    newValue,
                    action.type as "post" | "reply" | "quote" | "dm",
                    selectedIndex,
                  )
                  if (error || !data) {
                    toast({
                      title: "Error",
                      description: error || "Failed to update content",
                      variant: "destructive",
                    })
                    throw new Error(error || "Failed to update content")
                  }

                  // Update ONLY global state - let useEffect sync to local state
                  setActions((prev) => {
                    const newActions = [...prev]
                    const index = newActions.findIndex((a) => a.id === action.id)
                    if (index !== -1) {
                      const currentAction = newActions[index]
                      const updatedData = { ...currentAction.data } as any

                      // Initialize variations if they don't exist
                      if (!updatedData.variations || updatedData.variations.length === 0) {
                        // Create initial variation with the new content
                        updatedData.variations = [
                          {
                            content: newValue,
                            thought: "Original version",
                            isOriginal: true,
                          },
                        ]
                        updatedData.selectedIndex = 0
                      } else {
                        // Update the existing variation content
                        updatedData.variations[selectedIndex] = {
                          ...updatedData.variations[selectedIndex],
                          content: newValue,
                        }
                      }

                      // Update the main content if it's the original
                      if (selectedIndex === 0) {
                        if (
                          typeof updatedData.content === "object" &&
                          updatedData.content.text !== undefined
                        ) {
                          updatedData.content.text = newValue
                        } else {
                          updatedData.content = { type: "text", text: newValue }
                        }
                      }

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
                      selectedIndex === 0
                        ? `The original ${action.type} content has been updated successfully.`
                        : `Variation ${selectedIndex + 1} has been updated successfully.`,
                  })
                }}
                className="w-full text-sm break-words whitespace-pre-wrap"
                disabled={action.status === "approved" || action.status === "flagged"}
              />
              {/* Display images - both uploaded and stored */}
              <ImagePreviewGrid
                images={
                  action.status === "approved" || action.status === "flagged" ? [] : uploadedImages
                }
                imageUrls={
                  action.status === "approved" || action.status === "flagged"
                    ? actionData.imageData || []
                    : uploadedImageUrls.map((img) => ({ url: img.signedUrl, id: img.id }))
                }
                onRemoveImage={(index) => {
                  if (action.status === "approved" || action.status === "flagged") return // Cannot remove from approved posts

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
                imageGeneratingCount={actionData.imageGeneratingCount}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MediaLibraryPopover
                    onMediaSelect={handleMediaLibrarySelect}
                    disabled={action.status === "approved" || action.status === "flagged"}
                    trigger={
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1"
                        disabled={action.status === "approved" || action.status === "flagged"}
                      >
                        <ImagePlusIcon className="size-4" />
                        {uploadedImageUrls.length > 0 && (
                          <span className="text-xs">({uploadedImageUrls.length})</span>
                        )}
                      </Button>
                    }
                  />
                  {citationsForDisplay.length > 0 ? (
                    <KnowledgeCitationBadges citations={citationsForDisplay} />
                  ) : null}
                </div>
                {action.data.client === "twitter" &&
                "posted" in action.data &&
                (action.data as TwitterAction).posted?.tweetId &&
                getTwitterUsername() ? (
                  <a
                    href={
                      (action.data as TwitterAction).posted?.url ||
                      `https://x.com/${getTwitterUsername()}/status/${(action.data as TwitterAction).posted?.tweetId}`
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
          </div>
        </div>
      ) : action.type === "dm" ? (
        <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
          {getTwitterUsername() ? (
            <a
              href={`https://x.com/${getTwitterUsername()}`}
              target="_blank"
              className="group/arrow flex w-fit items-center gap-2 text-sm"
            >
              <div className="bg-muted text-muted-foreground group-hover/arrow:text-foreground flex h-8 w-8 items-center justify-center overflow-hidden rounded-full text-sm font-bold">
                {(agentData.credentials?.data as any)?.profileImageUrl ? (
                  <img
                    src={(agentData.credentials?.data as any).profileImageUrl}
                    alt={`@${getTwitterUsername()}`}
                    className="h-8 w-8 rounded-full object-cover"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement
                      target.style.display = "none"
                      const fallback = target.nextElementSibling as HTMLElement
                      if (fallback) fallback.style.display = "flex"
                    }}
                  />
                ) : null}
                <div
                  className="hidden h-8 w-8 items-center justify-center"
                  style={{
                    display: (agentData.credentials?.data as any)?.profileImageUrl
                      ? "none"
                      : "flex",
                  }}
                >
                  {getTwitterUsername()?.charAt(0) || <UserIcon className="size-4" />}
                </div>
              </div>
              <span className="text-muted-foreground group-hover/arrow:text-foreground flex items-center gap-1">
                {`@${getTwitterUsername()}`}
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
          <div className="flex flex-col gap-1">
            {(action.data as any).recipientHandle && (
              <p className="text-muted-foreground text-xs">
                To: @{(action.data as any).recipientHandle}
              </p>
            )}
            <EditableTextWithSelection
              key={`${action.id}-${selectedIndex}-${displayContent.substring(0, 50)}-${displayContent.length}`}
              value={displayContent}
              actionId={action.id}
              editable={true}
              onRewriteSelection={handleRewriteSelection}
              onSave={async (newValue) => {
                const { data, error } = await updateActionContent(
                  action.id,
                  newValue,
                  action.type as "post" | "reply" | "quote" | "dm",
                  selectedIndex,
                )
                if (error || !data) {
                  toast({
                    title: "Error",
                    description: error || "Failed to update content",
                    variant: "destructive",
                  })
                  throw new Error(error || "Failed to update content")
                }

                setActions((prev) => {
                  const newActions = [...prev]
                  const index = newActions.findIndex((a) => a.id === action.id)
                  if (index !== -1) {
                    const currentAction = newActions[index]
                    const updatedData = { ...currentAction.data } as any

                    if (!updatedData.variations || updatedData.variations.length === 0) {
                      updatedData.variations = [
                        {
                          content: newValue,
                          thought: "Original version",
                          isOriginal: true,
                        },
                      ]
                      updatedData.selectedIndex = 0
                    } else {
                      updatedData.variations[selectedIndex] = {
                        ...updatedData.variations[selectedIndex],
                        content: newValue,
                      }
                    }

                    if (selectedIndex === 0) {
                      updatedData.message = newValue
                    }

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
                    selectedIndex === 0
                      ? "The original DM content has been updated successfully."
                      : `Variation ${selectedIndex + 1} has been updated successfully.`,
                })
              }}
              className="w-full text-sm break-words whitespace-pre-wrap"
              disabled={action.status === "approved" || action.status === "flagged"}
            />
          </div>
        </div>
      ) : null}
    </>
  )
}

function KnowledgeCitationBadges({ citations }: { citations: KnowledgeCitation[] | string[] }) {
  if (!citations || citations.length === 0) return null

  const normalized = React.useMemo(() => {
    return (citations as Array<KnowledgeCitation | string>)
      .map((citation) => {
        if (typeof citation === "string") {
          const marker = citation.trim()
          if (!marker) return null
          return {
            marker,
            sourceName: marker,
          } as KnowledgeCitation
        }

        if (!citation || typeof citation !== "object") {
          return null
        }

        const marker = (citation as any).marker || (citation as any).id || ""
        if (!marker) {
          return null
        }

        return {
          marker,
          sourceName:
            (citation as any).sourceName ||
            (citation as any).sourceSlug ||
            (citation as any).documentId ||
            marker,
          snippet: (citation as any).snippet,
        } as KnowledgeCitation
      })
      .filter((citation): citation is KnowledgeCitation => !!citation)
  }, [citations])

  if (normalized.length === 0) return null

  const uniqueCitations = normalized.reduce<KnowledgeCitation[]>((acc, citation) => {
    if (acc.find((existing) => existing.marker === citation.marker)) {
      return acc
    }
    acc.push(citation)
    return acc
  }, [])

  if (uniqueCitations.length === 0) return null

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Badge
          variant="outline"
          className="flex items-center gap-1 px-2 py-1 text-[10px] tracking-[0.08em] uppercase"
        >
          <BookOpenIcon className="h-4 w-4" />
          Sources ×{uniqueCitations.length}
        </Badge>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4 pb-3">
        <div className="text-muted-foreground text-[10px] tracking-[0.08em] uppercase">
          Source details
        </div>
        <div className="[&::-webkit-scrollbar-track]:bg-muted/40 [&::-webkit-scrollbar-thumb]:bg-muted-foreground/60 [&::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/80 mt-2 max-h-56 overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:rounded-full">
          <ul className="text-muted-foreground space-y-3 text-xs">
            {uniqueCitations.map((citation) => {
              const key = `${citation.marker}-${citation.sourceName || "source"}`
              const snippet = citation.snippet?.trim()

              return (
                <li key={key} className="space-y-1 leading-snug">
                  <span className="text-foreground font-medium">
                    {citation.sourceName ||
                      citation.sourceSlug ||
                      citation.documentId ||
                      citation.marker}
                  </span>
                  {snippet ? (
                    <span className="text-muted-foreground/80 block whitespace-pre-wrap">
                      {snippet}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/60 block">No excerpt available.</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}
