"use client"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ActionInfo } from "@/types/agent"
import { InfoIcon, MoreVerticalIcon, ZapOffIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"

interface RecentActionsCardProps {
  actions: ActionInfo[]
  agentId?: string
  agentStatus?: "running" | "starting" | "stopped" | "draft"
  isDraft?: boolean
}

export function RecentActionsCard({
  actions,
  agentId,
  agentStatus,
  isDraft,
}: RecentActionsCardProps) {
  const router = useRouter()
  const [showAll, setShowAll] = useState(false)

  // Show first 5 by default, all if showAll is true
  const displayActions = showAll ? actions : actions.slice(0, 5)
  const getActionTypeLabel = (type: string) => {
    switch (type) {
      case "post":
        return "POST"
      case "reply":
        return "REPLY"
      case "retweet":
      case "repost":
        return "REPOST"
      case "like":
        return "LIKE"
      case "quote":
        return "QUOTE"
      default:
        return type.toUpperCase()
    }
  }

  const getActionContent = (action: ActionInfo): string => {
    if (!action.data) return "No content"

    const data = action.data as any

    // Handle different action types
    if (action.type === "post" && data.content) {
      // Twitter post content can be string or object
      if (typeof data.content === "string") {
        return data.content
      } else if (data.content.text) {
        return data.content.text
      }
    } else if (action.type === "reply" && data.content) {
      return data.content
    } else if (action.type === "quote" && data.content) {
      return data.content
    } else if (action.type === "like" && data.likedTweet) {
      const tweet = data.likedTweet
      return tweet.text || tweet.permanentUrl || "Liked a tweet"
    } else if (action.type === "repost" && data.repostedTweet) {
      const tweet = data.repostedTweet
      return tweet.text || tweet.permanentUrl || "Reposted a tweet"
    }

    return "No content"
  }

  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border">
      <div className="flex items-center justify-between px-3 pt-3 pb-2 sm:px-4 sm:pt-4">
        <h3 className="text-sm font-semibold sm:text-base">Recent Actions</h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground absolute top-3 right-3 transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Recent agent activity.
            <br />
            Click any action to view details in analytics.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="border-border/30 mx-3 border-b sm:mx-4" />

      <div className="flex-1 overflow-hidden px-3 sm:px-4">
        {actions.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-6 text-center sm:py-8">
            <div className="bg-muted/50 mb-2 rounded-full p-2.5 sm:mb-3 sm:p-3">
              <ZapOffIcon className="text-muted-foreground h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <p className="text-muted-foreground mb-1 text-xs font-medium sm:text-sm">
              No actions yet
            </p>
            <p className="text-muted-foreground/80 px-2 text-xs">
              {isDraft
                ? "Finish setting up your agent to see activity"
                : agentStatus === "running"
                  ? "Your agent is running. Actions will appear here soon"
                  : agentStatus === "starting"
                    ? "Your agent is starting up..."
                    : agentId
                      ? "Start your agent to see activity here"
                      : "Your agent's activity will appear here"}
            </p>
          </div>
        ) : (
          <div className="max-h-full overflow-y-auto pt-1 pb-1">
            {displayActions.map((action, index) => (
              <div key={action.id}>
                <div className="group flex items-center justify-between gap-2 py-2">
                  <div
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 sm:gap-2.5"
                    onClick={() => {
                      if (agentId) {
                        router.push(`/dashboard/agents/${agentId}/analytics`)
                      }
                    }}
                  >
                    <span className="text-muted-foreground min-w-[2.5rem] shrink-0 text-[9px] font-semibold tracking-wider uppercase sm:min-w-[3rem] sm:text-[10px]">
                      {getActionTypeLabel(action.type)}
                    </span>
                    <p className="text-foreground group-hover:text-primary truncate text-xs transition-colors sm:text-sm">
                      {getActionContent(action)}
                    </p>
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 flex-shrink-0 sm:h-7 sm:w-7"
                      >
                        <MoreVerticalIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          if (agentId) {
                            router.push(
                              `/dashboard/agents/${agentId}/analytics?action=${action.id}`,
                            )
                          }
                        }}
                      >
                        View Details
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {index < displayActions.length - 1 && (
                  <div className="border-border/30 mx-1 border-b sm:mx-2" />
                )}
              </div>
            ))}
            {actions.length > 5 && (
              <div className="pt-2 pb-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAll(!showAll)}
                  className="h-7 w-full text-xs"
                >
                  {showAll ? "Show less" : `Show ${actions.length - 5} more`}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
