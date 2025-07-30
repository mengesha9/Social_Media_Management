import React, { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { ChevronDownIcon, UserIcon, InfoIcon, ExternalLinkIcon } from "lucide-react"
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
import { InferSelectModel, actionsTable, TwitterCredentials, TwitterAction } from "@squib/db"
import HoverArrow from "@/components/custom/hover-arrow"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import { EditableText } from "@/components/custom/editable-text"
import { toast } from "@/utils/toast"
import { updateActionContent } from "@/mutations/agent/updateActionContent"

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
  const [createdAt, setCreatedAt] = useState(action.createdAt)
  const [selectedVariation, setSelectedVariation] = useState<number>(-1) // -1 means original

  const displayContent =
    selectedVariation === -1 ? content : variations?.[selectedVariation]?.post || content

  const hasVariations = variations && variations.length > 0

  React.useEffect(() => {
    const interval = setInterval(() => {
      setCreatedAt(action.createdAt)
    }, 30000)
    return () => clearInterval(interval)
  }, [action.createdAt])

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

        {hasVariations && (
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
                onClick={() => setSelectedVariation(-1)}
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

              {variations.map((variation, index) => (
                <DropdownMenuItem
                  key={index}
                  onClick={() => setSelectedVariation(index)}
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
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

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
                  }
                } else {
                  // Update the original content
                  if (typeof updatedData.content === "object" && updatedData.content.text !== undefined) {
                    updatedData.content.text = newValue
                  } else {
                    updatedData.content = { type: "text", text: newValue }
                  }
                  
                  // Also update the originalVersion if it exists
                  if (updatedData.originalVersion) {
                    updatedData.originalVersion.post = newValue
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
              description: selectedVariation === -1 
                ? "The original post content has been updated successfully." 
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
                  <img src={url} className="z-0 h-24 w-24 rounded-md object-cover object-center" />
                </a>
              ))}
            </div>
          )}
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
    </>
  )
}
