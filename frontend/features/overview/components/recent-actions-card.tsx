"use client"

import { useState } from "react"
import { ActionInfo } from "@/types/agent"
import { MoreVerticalIcon, ZapOffIcon, InfoIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useRouter } from "next/navigation"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

interface RecentActionsCardProps {
  actions: ActionInfo[]
  agentId?: string
  agentStatus?: "running" | "starting" | "stopped" | "draft"
  isDraft?: boolean
}

export function RecentActionsCard({ actions, agentId, agentStatus, isDraft }: RecentActionsCardProps) {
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
    <div className="bg-card rounded-lg border h-full flex flex-col relative">
      <div className="px-3 sm:px-4 pt-3 sm:pt-4 pb-2 flex items-center justify-between">
        <h3 className="font-semibold text-sm sm:text-base">Recent Actions</h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent variant="outline" side="bottom" sideOffset={8}>
            Recent agent activity.<br />
            Click any action to view details in analytics.
          </TooltipContent>
        </Tooltip>
      </div>
      <div className="mx-3 sm:mx-4 border-b border-border/30" />
      
      <div className="flex-1 overflow-hidden px-3 sm:px-4">
        {actions.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-6 sm:py-8">
            <div className="rounded-full bg-muted/50 p-2.5 sm:p-3 mb-2 sm:mb-3">
              <ZapOffIcon className="h-5 sm:h-6 w-5 sm:w-6 text-muted-foreground" />
            </div>
            <p className="text-xs sm:text-sm font-medium text-muted-foreground mb-1">No actions yet</p>
            <p className="text-xs text-muted-foreground/80 px-2">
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
          <div className="overflow-y-auto max-h-full pt-1 pb-1">
            {displayActions.map((action, index) => (
              <div key={action.id}>
                <div
                  className="flex items-center justify-between gap-2 py-2 group"
                >
                  <div 
                    className="flex-1 min-w-0 cursor-pointer flex items-center gap-2 sm:gap-2.5"
                    onClick={() => {
                      if (agentId) {
                        router.push(`/dashboard/agents/${agentId}/analytics`)
                      }
                    }}
                  >
                    <span className="text-[9px] sm:text-[10px] font-semibold text-muted-foreground uppercase tracking-wider shrink-0 min-w-[2.5rem] sm:min-w-[3rem]">
                      {getActionTypeLabel(action.type)}
                    </span>
                    <p className="text-xs sm:text-sm text-foreground truncate group-hover:text-primary transition-colors">
                      {getActionContent(action)}
                    </p>
                  </div>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6 sm:h-7 sm:w-7 flex-shrink-0">
                        <MoreVerticalIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => {
                        if (agentId) {
                          router.push(`/dashboard/agents/${agentId}/analytics?action=${action.id}`)
                        }
                      }}>View Details</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                {index < displayActions.length - 1 && (
                  <div className="mx-1 sm:mx-2 border-b border-border/30" />
                )}
              </div>
            ))}
            {actions.length > 5 && (
              <div className="pt-2 pb-1">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setShowAll(!showAll)}
                  className="w-full h-7 text-xs"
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