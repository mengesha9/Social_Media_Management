import { EditableText } from "@/components/custom/editable-text"
import { EditableTextWithSelection } from "@/components/custom/editable-text-with-selection"
import HoverArrow from "@/components/custom/hover-arrow"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useAgentStatus } from "@/context/agent-status/agent-status-provider"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { generateVariations } from "@/mutations/agent/generateVariations"
import { rewriteText } from "@/mutations/agent/rewriteText"
import { updateActionContent } from "@/mutations/agent/updateActionContent"
import { updateRedditPostTitle } from "@/mutations/agent/updateRedditPostTitle"
import { toast } from "@/utils/toast"
import {
  InferSelectModel,
  PostVariation,
  actionsTable,
  type RedditCredentialsOAuth,
} from "@squib/db"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  Loader2,
  Sparkles,
  UserIcon,
} from "lucide-react"
import React, { useState } from "react"
import { ShareReviewLinkDialog } from "./share-review-link-dialog"

export default function FeedItemContentWithVariationsReddit({
  agentName,
  action,
  content,
  renderVariationsOnly = false,
  renderContentOnly = false,
}: {
  agentName: string
  action: InferSelectModel<typeof actionsTable>
  content: string
  renderVariationsOnly?: boolean
  renderContentOnly?: boolean
}) {
  const { agentData, setActions } = useAgentAnalytics()
  const { agentStatus } = useAgentStatus()

  // Get the current variations from action data
  const actionData = action.data as any
  const currentVariations = actionData.variations || []
  const currentSelectedIndex = actionData.selectedIndex ?? 0

  // Initialize local state
  const [selectedIndex, setSelectedIndex] = useState<number>(currentSelectedIndex)
  const [localVariations, setLocalVariations] = useState<PostVariation[]>(currentVariations)
  const [isGenerating, setIsGenerating] = useState(false)

  // Check if agent is running
  const currentAgentStatus = agentStatus?.find((status) => status.id === action.agentId)
  const isAgentRunning = currentAgentStatus?.status === "running"

  // Get the display content based on selected index
  // For pending actions, always prefer the passed content prop which contains the extracted content
  const displayContent = localVariations[selectedIndex]?.content || content || ""
  const hasVariations = localVariations.length > 1 // More than just the original

  // Variations are not supported for Reddit
  const shouldShowVariations = false
  const renderShareButton = () =>
    action.status === "pending" ? (
      <ShareReviewLinkDialog action={action} size="sm" variant="outline" />
    ) : null

  // Sync localVariations when action.data.variations changes
  React.useEffect(() => {
    const actionData = action.data as any
    const variations = actionData.variations || []
    setLocalVariations(variations)
  }, [action, action.data, action.id])

  const handleRewriteSelection = async (
    selectedText: string,
    fullText: string,
    startIndex: number,
    endIndex: number,
    customPrompt?: string,
  ) => {
    const contextType =
      (action.type as string) === "post"
        ? "post for Reddit"
        : (action.type as string) === "comment"
          ? "comment for Reddit"
          : "post for Reddit"

    const { data, error } = await rewriteText(selectedText, fullText, contextType, customPrompt)
    if (error || !data) {
      console.error("Failed to rewrite text:", error || "No data returned")
      return selectedText
    }
    return data
  }

  const handleGenerateVariations = async () => {
    if (isGenerating) return

    setIsGenerating(true)
    try {
      toast({
        title: "Generating variations...",
        description: "Your agent is generating 4 alternative versions.",
      })

      const actionType = (action.type as string) === "comment" ? "reply" : action.type
      const result = await generateVariations(
        agentData.id,
        content,
        actionType as "post" | "reply" | "quote",
      )

      if (result.error) {
        throw new Error(result.error)
      }

      // The API successfully returned variations
      if (result.data && result.data.length > 0) {
        // Create the new variations array with original at index 0
        const newVariations: PostVariation[] = [
          {
            content: content,
            thought: "Original version",
            isOriginal: true,
          },
          ...result.data.map((v: any) => ({
            content: v.post || v.reply || v.content || "",
            thought: v.thought || "",
            style: v.style,
            objectives: v.objectives,
            lengthType: v.lengthType,
            tone: v.tone,
          })),
        ]

        // Update local state immediately
        setLocalVariations(newVariations)
        setSelectedIndex(0) // Reset to original

        // Update the action data with new variations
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
          title: "✨ Variations generated!",
          description: `Created ${result.data.length} alternative versions. Use the dropdown to select one.`,
        })
      } else {
        throw new Error("No variations returned from server")
      }
    } catch (error) {
      toast({
        title: "Error generating variations",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  // Format the Reddit-specific data
  const redditData = actionData as any // Use any to support both old and new structures
  const subreddit = redditData.subreddit || "unknown"

  // Extract post data based on action type (support both old and new structures)
  let postTitle = ""
  let postUrl = ""
  let postId = ""
  // Always prefer the passed content prop first (which contains extracted content from parent component)
  // Then fallback to data in the action itself
  let actualContent = content || ""

  if (redditData.type === "comment") {
    // New structure
    if (redditData.parentPost) {
      postTitle = redditData.parentPost.title || ""
      postUrl = redditData.parentPost.url || ""
      postId = redditData.parentPost.id || ""
    }
    // Old structure fallback
    else {
      postTitle = redditData.postTitle || ""
      postUrl = redditData.postUrl || ""
      postId = redditData.postId || ""
    }
    // Get content from various possible locations if not already provided
    if (!actualContent) {
      actualContent = redditData.content || redditData.responseContent || ""
    }
  } else if (redditData.type === "upvote" || redditData.type === "downvote") {
    // New structure
    if (redditData.targetPost) {
      postTitle = redditData.targetPost.title || ""
      postUrl = redditData.targetPost.url || ""
      postId = redditData.targetPost.id || ""
    }
    // Old structure fallback
    else {
      postTitle = redditData.postTitle || ""
      postUrl = redditData.postUrl || ""
      postId = redditData.postId || ""
    }
  } else if (redditData.type === "post") {
    postTitle = redditData.title || ""
    postUrl = redditData.url || ""
    postId = ""
    if (!actualContent) {
      actualContent = redditData.content || ""
    }
  }

  // If rendering variations only, just return the button
  if (renderVariationsOnly) {
    if (!shouldShowVariations) {
      const share = renderShareButton()
      if (!share) {
        return null
      }
      return <div className="flex items-center justify-end gap-2">{share}</div>
    }

    return hasVariations ? (
      <div className="flex items-center gap-2">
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
                      {selectedIndex === 0 ? "Original" : `Option ${selectedIndex + 1}`}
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
              {action.type === "post"
                ? "Post"
                : (action.type as string) === "comment"
                  ? "Comment"
                  : "Action"}{" "}
              Variations
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {localVariations.map((variation, index) => (
              <DropdownMenuItem
                key={index}
                onClick={async () => {
                  setSelectedIndex(index)
                  const { error } = await updateActionContent(
                    action.id,
                    variation.content,
                    (action.type as string) === "comment"
                      ? "reply"
                      : (action.type as "post" | "reply" | "quote"),
                    index,
                    true,
                  )
                  if (error) {
                    toast({
                      title: "Failed to update selection",
                      description: error,
                      variant: "destructive",
                    })
                  } else {
                    setActions((prev) =>
                      prev.map((a) => {
                        if (a.id === action.id) {
                          const updatedData = { ...a.data } as any
                          updatedData.selectedIndex = index
                          return { ...a, data: updatedData }
                        }
                        return a
                      }),
                    )
                  }
                }}
                className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
              >
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="min-w-[80px] text-sm font-medium">
                    {variation.isOriginal ? "Original" : `Option ${index + 1}`}
                  </span>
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
                {(variation.objectives?.[0] || variation.thought) && (
                  <span className="text-muted-foreground line-clamp-1 text-xs">
                    {variation.objectives?.[0] || variation.thought}
                  </span>
                )}
                <span className="text-muted-foreground/70 text-xs">
                  {variation.content?.length || 0} characters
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
        {renderShareButton()}
      </div>
    ) : (
      <div className="flex items-center gap-2">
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
        {renderShareButton()}
      </div>
    )
  }
  // If rendering content only, skip the variations button
  if (renderContentOnly) {
    return (
      <>
        {action.type === "post" ? (
          // Post layout
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            <div className="flex items-center gap-2">
              <div className="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                <UserIcon className="size-4" />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium">r/{subreddit}</span>
                {(agentData.credentials?.data as RedditCredentialsOAuth)?.username && (
                  <span className="text-muted-foreground text-xs">
                    u/{(agentData.credentials?.data as RedditCredentialsOAuth).username}
                  </span>
                )}
              </div>
            </div>

            {action.type === "post" && (
              <EditableText
                value={redditData.title || ""}
                placeholder="Click to edit title..."
                onSave={async (newTitle) => {
                  const { data, error } = await updateRedditPostTitle(action.id, newTitle)
                  if (error || !data) {
                    toast({
                      title: "Error",
                      description: error || "Failed to update title",
                      variant: "destructive",
                    })
                    throw new Error(error || "Failed to update title")
                  }

                  // Update local state to reflect the changes
                  setActions((prev) => {
                    const newActions = [...prev]
                    const index = newActions.findIndex((a) => a.id === action.id)
                    if (index !== -1) {
                      const currentAction = newActions[index]
                      const updatedData = { ...currentAction.data } as any
                      updatedData.title = newTitle
                      newActions[index] = {
                        ...currentAction,
                        data: updatedData,
                      }
                    }
                    return newActions
                  })

                  toast({
                    title: "Title updated",
                    description: "The post title has been updated successfully.",
                  })
                }}
                className="text-base font-semibold"
                disabled={action.status === "approved"}
              />
            )}

            {/* Show link URL for link posts */}
            {redditData.postType === "link" && postUrl && (
              <a
                href={postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary text-sm break-all hover:underline"
              >
                {postUrl}
              </a>
            )}

            {/* Only show editable content for text/self posts or if there's actual content */}
            {(redditData.postType !== "link" || displayContent || actualContent) && (
              <EditableTextWithSelection
                key={`${action.id}-${selectedIndex}-${(displayContent || actualContent).substring(0, 50)}-${(displayContent || actualContent).length}`}
                value={displayContent || actualContent}
                actionId={action.id}
                editable={action.status !== "approved" && redditData.postType !== "link"}
                onRewriteSelection={handleRewriteSelection}
                placeholder={
                  redditData.postType === "link"
                    ? "Link posts don't have body text"
                    : "Click to edit..."
                }
                onSave={async (newValue) => {
                  const { data, error } = await updateActionContent(
                    action.id,
                    newValue,
                    action.type as "post" | "reply" | "quote",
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

                  // Update local state to reflect the changes
                  setActions((prev) => {
                    const newActions = [...prev]
                    const index = newActions.findIndex((a) => a.id === action.id)
                    if (index !== -1) {
                      const currentAction = newActions[index]
                      const updatedData = { ...currentAction.data } as any

                      // Update the variation content
                      if (updatedData.variations && updatedData.variations[selectedIndex]) {
                        updatedData.variations[selectedIndex].content = newValue
                      }

                      // Update the main content if it's the original
                      if (selectedIndex === 0) {
                        updatedData.content = newValue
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
                disabled={action.status === "approved" || redditData.postType === "link"}
              />
            )}

            {/* View on Reddit link for non-link posts or approved posts */}
            {postUrl && redditData.postType !== "link" && (
              <a
                href={postUrl}
                target="_blank"
                className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
              >
                View on Reddit
                <HoverArrow overrideGroupName />
              </a>
            )}
          </div>
        ) : (action.type as string) === "comment" ? (
          // Comment layout - shows what we're replying to (post or comment), then our comment
          <div className="flex flex-col gap-2">
            {/* What we're replying to - could be a post or a comment */}
            <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <div className="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                  <UserIcon className="size-4" />
                </div>
                <span className="text-sm">r/{subreddit}</span>
              </div>

              {/* If parentPost.selftext exists, we're replying to a comment, show the comment text */}
              {redditData.parentPost?.selftext ? (
                <div className="flex flex-col gap-1">
                  <span className="text-muted-foreground text-xs">
                    Replying to comment by u/{redditData.parentPost.author || "unknown"}
                  </span>
                  <p className="text-sm whitespace-pre-wrap">{redditData.parentPost.selftext}</p>
                  {postUrl && (
                    <a
                      href={postUrl}
                      target="_blank"
                      className="text-muted-foreground hover:text-foreground group/arrow flex items-center gap-1 text-xs"
                    >
                      View comment thread
                      <HoverArrow overrideGroupName />
                    </a>
                  )}
                </div>
              ) : postTitle ? (
                /* Otherwise we're replying to a post, show the post title */
                <div className="flex flex-col gap-1">
                  <h4 className="text-sm font-medium">{postTitle}</h4>
                  {postUrl && (
                    <a
                      href={postUrl}
                      target="_blank"
                      className="text-muted-foreground hover:text-foreground group/arrow flex items-center gap-1 text-xs"
                    >
                      View original post
                      <HoverArrow overrideGroupName />
                    </a>
                  )}
                </div>
              ) : null}
            </div>

            {/* "And commented" text */}
            <span className="text-muted-foreground text-xs">And commented</span>

            <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
              {(agentData.credentials?.data as RedditCredentialsOAuth)?.username && (
                <div className="flex items-center gap-2">
                  <div className="bg-muted text-muted-foreground flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold">
                    <UserIcon className="size-4" />
                  </div>
                  <span className="text-sm">
                    u/{(agentData.credentials?.data as RedditCredentialsOAuth).username}
                  </span>
                </div>
              )}

              <EditableTextWithSelection
                key={`${action.id}-${selectedIndex}-${(displayContent || actualContent).substring(0, 50)}-${(displayContent || actualContent).length}`}
                value={displayContent || actualContent}
                actionId={action.id}
                editable={action.status !== "approved"}
                onRewriteSelection={handleRewriteSelection}
                onSave={async (newValue) => {
                  const { data, error } = await updateActionContent(
                    action.id,
                    newValue,
                    "reply", // Comments are treated as replies in the system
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

                  // Update local state to reflect the changes
                  setActions((prev) => {
                    const newActions = [...prev]
                    const index = newActions.findIndex((a) => a.id === action.id)
                    if (index !== -1) {
                      const currentAction = newActions[index]
                      const updatedData = { ...currentAction.data } as any

                      // Update the variation content
                      if (updatedData.variations && updatedData.variations[selectedIndex]) {
                        updatedData.variations[selectedIndex].content = newValue
                      }

                      // Update the main content if it's the original
                      if (selectedIndex === 0) {
                        updatedData.content = newValue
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
                        ? `The original comment has been updated successfully.`
                        : `Variation ${selectedIndex + 1} has been updated successfully.`,
                  })
                }}
                className="w-full text-sm break-words whitespace-pre-wrap"
                disabled={action.status === "approved"}
              />

              {postUrl && (
                <a
                  href={postUrl}
                  target="_blank"
                  className="text-muted-foreground hover:text-foreground group/arrow ml-auto flex items-center gap-1 text-xs"
                >
                  View comment on Reddit
                  <HoverArrow overrideGroupName />
                </a>
              )}
            </div>
          </div>
        ) : (
          // Upvote/Downvote layout
          <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
            <div className="flex items-center gap-2">
              {(action.type as string) === "upvote" ? (
                <ArrowUpIcon className="size-5 text-orange-500" />
              ) : (
                <ArrowDownIcon className="size-5 text-blue-500" />
              )}
              <span className="text-sm">r/{subreddit}</span>
            </div>

            {postTitle && (
              <div className="flex flex-col gap-1">
                <h4 className="text-sm font-medium">{postTitle}</h4>
                {postUrl && (
                  <a
                    href={postUrl}
                    target="_blank"
                    className="text-muted-foreground hover:text-foreground group/arrow flex items-center gap-1 text-xs"
                  >
                    View on Reddit
                    <HoverArrow overrideGroupName />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </>
    )
  }

  // Default return - should not reach here
  return null
}
