import React, { useState } from "react"
import { format, formatDistanceToNow } from "date-fns"
import { ChevronDownIcon, UserIcon, InfoIcon } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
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
  const { agentData } = useAgentAnalytics()
  const [createdAt, setCreatedAt] = useState(action.createdAt)
  const [selectedVariation, setSelectedVariation] = useState<number>(-1) // -1 means original
  
  const displayContent = selectedVariation === -1 
    ? content 
    : variations?.[selectedVariation]?.post || content
    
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
        <div className="flex flex-col min-w-0">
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
          <div className="flex items-center gap-1 text-sm flex-wrap">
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
                    <Button variant="outline" size="sm" className="h-7 px-4 text-xs font-normal border-muted-foreground/30 hover:border-muted-foreground/50 flex-shrink-0 gap-1.5">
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
                  className="text-xs bg-background/95 backdrop-blur-sm border-border text-muted-foreground"
                >
                  Choose post variation
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DropdownMenuContent align="end" className="w-[420px] sm:w-[480px] antialiased max-h-[70vh] overflow-y-auto">
              <DropdownMenuLabel className="font-medium px-3 py-2">Post Variations</DropdownMenuLabel>
              <DropdownMenuSeparator />
              
              <DropdownMenuItem 
                onClick={() => setSelectedVariation(-1)}
                className="flex cursor-pointer flex-col items-start gap-1.5 px-3 py-3"
              >
                <div className="flex items-center justify-between w-full gap-4">
                  <span className="font-medium text-sm min-w-[80px]">Original</span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {originalVersion?.style && (
                      <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                        {originalVersion.style}
                      </span>
                    )}
                  </div>
                </div>
                {originalVersion?.objectives && (
                  <span className="text-xs text-muted-foreground line-clamp-1">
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
                  <div className="flex items-center justify-between w-full gap-4">
                    <span className="font-medium text-sm min-w-[80px]">Option {index + 2}</span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {variation.lengthType && (
                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                          {variation.lengthType}
                        </span>
                      )}
                      {variation.style && (
                        <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-medium">
                          {variation.style}
                        </span>
                      )}
                    </div>
                  </div>
                  {variation.objectives && variation.objectives[0] && (
                    <span className="text-xs text-muted-foreground line-clamp-1">
                      {variation.objectives[0]}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground/70">
                    {variation.post.length} characters
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      
      <div className="bg-background-secondary flex flex-col gap-4 rounded-md border p-3">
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
        <EditableText
          value={displayContent}
          onSave={async (newValue) => {
            const { data, error } = await updateActionContent(
              action.id,
              newValue,
              action.type as "post" | "reply" | "quote"
            )
            if (error || !data) {
              toast({
                title: "Error",
                description: error || "Failed to update content",
                variant: "destructive",
              })
              throw new Error(error || "Failed to update content")
            }
            toast({
              title: "Content updated",
              description: "The post content has been updated successfully.",
            })
          }}
          className="w-full text-sm break-words whitespace-pre-wrap"
          disabled={action.status === "approved"}
        />
        {action.data.client === "twitter" && "posted" in action.data && (action.data as TwitterAction).posted?.tweetId ? (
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