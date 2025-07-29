"use client"

import { PlayIcon, ChartBarIcon, InfoIcon } from "lucide-react"
import { StopIcon } from "@heroicons/react/24/outline"
import { Button, buttonVariants } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AgentInfo } from "@/types/agent"
import Link from "next/link"
import { useEffect, useState, memo } from "react"
import { useAgentTime } from "@/hooks/use-agent-time"

// Constants for better maintainability
const UI_CONSTANTS = {
  DEFAULT_HOURLY_RATE: 50, // Default hourly rate for money saved calculation
  PROGRESS_CYCLE_HOURS: 12, // Hours for progress bar cycle
} as const

interface TimeTrackerCardProps {
  isRunning: boolean
  onStart: () => void
  onStop: () => void
  loading?: boolean
  agent: AgentInfo<{ withCredentials: true }>
  isDraft?: boolean
}

export const TimeTrackerCard = memo(function TimeTrackerCard({
  isRunning,
  onStart,
  onStop,
  loading = false,
  agent,
  isDraft = false,
}: TimeTrackerCardProps) {
  // Add error handling state
  const [hasError, setHasError] = useState(false)

  try {
    // Use the shared hook for consistent time calculations
    const { currentSessionTime, currentSessionHours } = useAgentTime({ 
      agentId: agent.id, 
      isDraft 
    })

    // Reset error state if hook works successfully
    useEffect(() => {
      if (hasError) {
        console.log('[TimeTrackerCard] Time tracking recovered, clearing error state')
        setHasError(false)
      }
    }, [currentSessionTime, hasError])

    // Use live data from the hook
    const workTime = currentSessionTime
    const currentHours = currentSessionHours

    // Calculate money saved (example: $50/hour * hours worked)
    const moneySaved = (currentHours * UI_CONSTANTS.DEFAULT_HOURLY_RATE).toFixed(0)

    // Calculate progress for 12-hour cycles
    const progressPercentage = ((currentHours % UI_CONSTANTS.PROGRESS_CYCLE_HOURS) / UI_CONSTANTS.PROGRESS_CYCLE_HOURS) * 100

    return (
      <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
        <div className="mb-2 flex items-start justify-between sm:mb-auto">
          <h3 className="text-sm font-semibold sm:text-base">Time Sheet</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <InfoIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={8}>
              <div className="space-y-1">
                <p className="font-medium">Money Saved This Session</p>
                <p className="text-muted-foreground text-sm">
                  ${moneySaved} saved ({currentHours.toFixed(2)}h × ${UI_CONSTANTS.DEFAULT_HOURLY_RATE}/hour)
                </p>
                <p className="text-muted-foreground text-xs">
                  Based on average social media manager hourly rate
                </p>
              </div>
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="relative">
            {/* Clock face with tick marks */}
            <svg className="h-40 w-40 sm:h-48 sm:w-48" viewBox="0 0 192 192">
              {/* Tick marks around the entire circle */}
              {Array.from({ length: 60 }, (_, i) => {
                const angle = i * 6 - 90 // 6 degrees per tick (360/60)
                const isHour = i % 5 === 0 // Every 5th tick is an hour mark
                const innerRadius = isHour ? 65 : 70 // Much further from center
                const outerRadius = isHour ? 75 : 78 // Adjusted accordingly

                // Calculate positions and round to avoid hydration mismatches
                const x1 = parseFloat(
                  (96 + innerRadius * Math.cos((angle * Math.PI) / 180)).toFixed(6),
                )
                const y1 = parseFloat(
                  (96 + innerRadius * Math.sin((angle * Math.PI) / 180)).toFixed(6),
                )
                const x2 = parseFloat(
                  (96 + outerRadius * Math.cos((angle * Math.PI) / 180)).toFixed(6),
                )
                const y2 = parseFloat(
                  (96 + outerRadius * Math.sin((angle * Math.PI) / 180)).toFixed(6),
                )

                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="currentColor"
                    strokeWidth={isHour ? "2" : "1"}
                    className={isHour ? "text-foreground" : "text-muted-foreground"}
                  />
                )
              })}

              {/* Progress arc (purple fill) - drawn over tick marks */}
              <circle
                cx="96"
                cy="96"
                r="72" // Adjusted to match the new tick mark positioning
                fill="none"
                stroke="currentColor"
                strokeWidth="6" // Even thinner
                strokeDasharray={`${2 * Math.PI * 72}`}
                strokeDashoffset={`${2 * Math.PI * 72 * (1 - progressPercentage / 100)}`}
                transform="rotate(-90 96 96)"
                className="text-primary transition-all duration-1000"
                strokeLinecap="round"
              />
            </svg>

            {/* Time display */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <div className="text-base font-bold tracking-wider tabular-nums sm:text-lg">
                {workTime}
              </div>
              <div className="text-muted-foreground text-sm sm:text-xs">Work Time</div>
            </div>
          </div>
        </div>

        <div className="-mt-2 flex items-center gap-1 sm:-mt-4">
          {!isDraft && (
            <Link
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "h-7 px-2 text-xs sm:h-8 sm:px-3 sm:text-sm",
              })}
              href={`/dashboard/agents/${agent.id}/analytics`}
            >
              <span className="hidden sm:inline">Manage</span>
              <ChartBarIcon className="h-3.5 w-3.5 sm:ml-1 sm:h-4 sm:w-4" />
            </Link>
          )}

          {isRunning ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={onStop}
              disabled={loading}
              className="ml-auto"
            >
              {loading ? (
                <>
                  <div className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Stopping...
                </>
              ) : (
                <>
                  <StopIcon className="mr-1 h-3.5 w-3.5" />
                  Stop
                </>
              )}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onStart}
              disabled={loading || isDraft}
              className="ml-auto"
            >
              {loading ? (
                <>
                  <div className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Starting...
                </>
              ) : (
                <>
                  <PlayIcon className="mr-1 h-3.5 w-3.5" />
                  Start
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    )
  } catch (error) {
    console.error('[TimeTrackerCard] Error getting agent time:', error)
    
    // Set error state if not already set
    if (!hasError) {
      setHasError(true)
    }
    
    // Fallback UI when time tracking fails
    return (
      <div className="bg-card relative flex h-full flex-col rounded-lg border p-3 sm:p-4">
        <div className="mb-2 flex items-start justify-between sm:mb-auto">
          <h3 className="text-sm font-semibold sm:text-base">Time Sheet</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <InfoIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={8}>
              <div className="space-y-1">
                <p className="font-medium">Time Tracking Unavailable</p>
                <p className="text-muted-foreground text-sm">
                  There was an error loading time data. Please refresh the page.
                </p>
              </div>
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <div className="text-muted-foreground text-sm mb-2">Time tracking unavailable</div>
            <div className="text-xs text-muted-foreground">Please refresh the page</div>
          </div>
        </div>

        {/* Still show action buttons even in error state */}
        <div className="-mt-2 flex items-center gap-1 sm:-mt-4">
          {!isDraft && (
            <Link
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "h-7 px-2 text-xs sm:h-8 sm:px-3 sm:text-sm",
              })}
              href={`/dashboard/agents/${agent.id}/analytics`}
            >
              <span className="hidden sm:inline">Manage</span>
              <ChartBarIcon className="h-3.5 w-3.5 sm:ml-1 sm:h-4 sm:w-4" />
            </Link>
          )}

          {isRunning ? (
            <Button
              size="sm"
              variant="destructive"
              onClick={onStop}
              disabled={loading}
              className="ml-auto"
            >
              {loading ? (
                <>
                  <div className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Stopping...
                </>
              ) : (
                <>
                  <StopIcon className="mr-1 h-3.5 w-3.5" />
                  Stop
                </>
              )}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onStart}
              disabled={loading || isDraft}
              className="ml-auto"
            >
              {loading ? (
                <>
                  <div className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Starting...
                </>
              ) : (
                <>
                  <PlayIcon className="mr-1 h-3.5 w-3.5" />
                  Start
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    )
  }
})
