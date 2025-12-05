import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import StatusBadge from "@/features/agent/agent-card/status-badge"
import { AgentInfo } from "@/types/agent"
import { format } from "date-fns"
import {
  AtSignIcon,
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  HashIcon,
  InfoIcon,
  UserIcon,
} from "lucide-react"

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
  hasNext = false,
}: AgentProfileCardProps) {
  const platformName =
    agent.client === "twitter" ? "X" : agent.client === "linkedin" ? "LinkedIn" : agent.client

  return (
    <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
      {/* Tooltip */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button className="text-muted-foreground hover:text-foreground absolute top-2 left-2 transition-colors sm:top-3 sm:left-3">
            <InfoIcon className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent variant="outline" side="bottom" sideOffset={8}>
          Agent overview and status.
          <br />
          Navigate between multiple agents using the arrows.
        </TooltipContent>
      </Tooltip>

      {/* Navigation arrows */}
      <div className="absolute top-2 right-2 flex items-center -space-x-1 sm:top-3 sm:right-3 sm:-space-x-2">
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
      <div className="flex flex-1 flex-col">
        {/* Agent avatar and name section */}
        <div className="mt-3 mb-4 flex items-center gap-3 sm:mt-4 sm:mb-6 sm:gap-4">
          {/* Avatar with gradient background */}
          <div className="relative">
            <div className="from-primary/20 to-primary/5 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br sm:h-16 sm:w-16">
              <UserIcon className="text-primary h-6 w-6 sm:h-8 sm:w-8" />
            </div>
          </div>

          {/* Name and status */}
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-1 text-base font-semibold sm:text-lg">{agent.name}</h3>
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
        <div className="grid flex-1 grid-cols-2 gap-2 sm:gap-3">
          {/* Username */}
          <div className="bg-muted/30 flex flex-col rounded-lg p-2 sm:p-3">
            <div className="text-muted-foreground mb-0.5 flex items-center gap-1.5 sm:mb-1 sm:gap-2">
              <AtSignIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="text-[10px] sm:text-xs">Username</span>
            </div>
            <p className="truncate text-xs font-medium sm:text-sm">
              {(() => {
                const creds = agent.credentials?.data
                if (!creds) return "Not set"
                if ("username" in creds) return creds.username
                if ("name" in creds) return creds.name
                return "Not set"
              })()}
            </p>
          </div>

          {/* Type */}
          <div className="bg-muted/30 flex flex-col rounded-lg p-2 sm:p-3">
            <div className="text-muted-foreground mb-0.5 flex items-center gap-1.5 sm:mb-1 sm:gap-2">
              <HashIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="text-[10px] sm:text-xs">Type</span>
            </div>
            <p className="truncate text-xs font-medium sm:text-sm">
              {agent.isDraft ? "Draft" : "Active"}
            </p>
          </div>

          {/* Created date */}
          <div className="bg-muted/30 flex flex-col rounded-lg p-2 sm:p-3">
            <div className="text-muted-foreground mb-0.5 flex items-center gap-1.5 sm:mb-1 sm:gap-2">
              <CalendarIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="text-[10px] sm:text-xs">Created</span>
            </div>
            <p className="text-xs font-medium sm:text-sm">
              {agent.createdAt ? format(new Date(agent.createdAt), "MMM d") : "Unknown"}
            </p>
          </div>

          {/* Platform */}
          <div className="bg-muted/30 flex flex-col rounded-lg p-2 sm:p-3">
            <div className="text-muted-foreground mb-0.5 flex items-center gap-1.5 sm:mb-1 sm:gap-2">
              <div className="bg-muted flex h-3 w-3 items-center justify-center rounded-full text-[6px] font-bold sm:h-3.5 sm:w-3.5 sm:text-[8px]">
                {platformName === "X"
                  ? "X"
                  : platformName === "LinkedIn"
                    ? "in"
                    : String(platformName).slice(0, 1).toUpperCase()}
              </div>
              <span className="text-[10px] sm:text-xs">Platform</span>
            </div>
            <p className="text-xs font-medium sm:text-sm">{platformName}</p>
          </div>
        </div>
      </div>
    </div>
  )
}
