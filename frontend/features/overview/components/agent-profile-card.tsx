import { AgentInfo } from "@/types/agent"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import { ChevronLeftIcon, ChevronRightIcon, InfoIcon, UserIcon, AtSignIcon, HashIcon, CalendarIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { format } from "date-fns"

interface AgentProfileCardProps {
  agent: AgentInfo<{ withCredentials: true; withIsDraft?: true }>
  status: "running" | "stopped" | "starting" | "draft"
  onPrevious?: () => void
  onNext?: () => void
  hasPrevious?: boolean
  hasNext?: boolean
}

export function AgentProfileCard({
  agent,
  status,
  onPrevious,
  onNext,
  hasPrevious = false,
  hasNext = false
}: AgentProfileCardProps) {
  const platformName = agent.client === "twitter" ? "X" : agent.client === "linkedin" ? "LinkedIn" : agent.client

  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full relative flex flex-col">
      {/* Tooltip */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="absolute top-2 left-2 sm:top-3 sm:left-3 text-muted-foreground hover:text-foreground transition-colors">
            <InfoIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent variant="outline" className="max-w-xs">
          <p className="text-muted-foreground">
            Agent overview and status. Navigate between multiple agents using the arrows.
          </p>
        </TooltipContent>
      </Tooltip>
      
      {/* Navigation arrows */}
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center -space-x-1 sm:-space-x-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-12 sm:w-12"
          onClick={onPrevious}
          disabled={!hasPrevious}
        >
          <ChevronLeftIcon className="h-8 w-8 sm:h-12 sm:w-12" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 sm:h-12 sm:w-12"
          onClick={onNext}
          disabled={!hasNext}
        >
          <ChevronRightIcon className="h-5 w-5 sm:h-7 sm:w-7" />
        </Button>
      </div>

      {/* Main content area */}
      <div className="flex-1 flex flex-col">
        {/* Agent avatar and name section */}
        <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6 mt-3 sm:mt-4">
          {/* Avatar with gradient background */}
          <div className="relative">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
              <UserIcon className="w-6 h-6 sm:w-8 sm:h-8 text-primary" />
            </div>
          </div>
          
          {/* Name and status */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base sm:text-lg line-clamp-1">{agent.name}</h3>
            {status === "draft" ? (
              <span className="text-foreground bg-primary-background/30 border-primary-border/30 inline-flex items-center gap-1 rounded-sm border px-1.25 py-0.5 text-xs md:rounded-md xl:px-1.75 xl:py-0.75">
                Draft
              </span>
            ) : (
              <StatusBadge status={status} />
            )}
          </div>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 flex-1">
          {/* Username */}
          <div className="bg-muted/30 rounded-lg p-2 sm:p-3 flex flex-col">
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground mb-0.5 sm:mb-1">
              <AtSignIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="text-[10px] sm:text-xs">Username</span>
            </div>
            <p className="text-xs sm:text-sm font-medium truncate">
              {(() => {
                const creds = agent.credentials?.data
                if (!creds) return "Not set"
                if ('username' in creds) return creds.username
                if ('name' in creds) return creds.name
                return "Not set"
              })()}
            </p>
          </div>

          {/* Type */}
          <div className="bg-muted/30 rounded-lg p-2 sm:p-3 flex flex-col">
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground mb-0.5 sm:mb-1">
              <HashIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="text-[10px] sm:text-xs">Type</span>
            </div>
            <p className="text-xs sm:text-sm font-medium truncate">
              {agent.isDraft ? "Draft" : "Active"}
            </p>
          </div>

          {/* Created date */}
          <div className="bg-muted/30 rounded-lg p-2 sm:p-3 flex flex-col">
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground mb-0.5 sm:mb-1">
              <CalendarIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span className="text-[10px] sm:text-xs">Created</span>
            </div>
            <p className="text-xs sm:text-sm font-medium">
              {agent.createdAt ? format(new Date(agent.createdAt), "MMM d") : "Unknown"}
            </p>
          </div>

          {/* Platform */}
          <div className="bg-muted/30 rounded-lg p-2 sm:p-3 flex flex-col">
            <div className="flex items-center gap-1.5 sm:gap-2 text-muted-foreground mb-0.5 sm:mb-1">
              <div className="w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-muted flex items-center justify-center text-[6px] sm:text-[8px] font-bold">
                {platformName === "X" ? "X" : platformName === "LinkedIn" ? "in" : String(platformName).slice(0, 1).toUpperCase()}
              </div>
              <span className="text-[10px] sm:text-xs">Platform</span>
            </div>
            <p className="text-xs sm:text-sm font-medium">
              {platformName}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}