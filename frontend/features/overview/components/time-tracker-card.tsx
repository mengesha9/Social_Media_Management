"use client"

import { PlayIcon, ChartBarIcon, InfoIcon } from "lucide-react"
import { StopIcon } from "@heroicons/react/24/outline"
import { Button, buttonVariants } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AgentInfo } from "@/types/agent"
import Link from "next/link"
import { useEffect, useState } from "react"

interface TimeTrackerCardProps {
  workTime: string
  isRunning: boolean
  onStart: () => void
  onStop: () => void
  loading?: boolean
  agent: AgentInfo<{ withCredentials: true }>
  hoursWorked?: number
  isDraft?: boolean
}

export function TimeTrackerCard({
  workTime: initialWorkTime,
  isRunning,
  onStart,
  onStop,
  loading = false,
  agent,
  hoursWorked = 6.1,
  isDraft = false,
}: TimeTrackerCardProps) {
  // State for real-time updates
  const [workTime, setWorkTime] = useState(initialWorkTime)
  const [currentHours, setCurrentHours] = useState(hoursWorked)

  // Update time every second when running
  useEffect(() => {
    // Reset state when agent changes or when initial values change
    setWorkTime(initialWorkTime)
    setCurrentHours(hoursWorked)
    
    if (!isRunning) {
      return
    }

    const interval = setInterval(() => {
      setWorkTime((prevWorkTime) => {
        // Parse current time and add 1 second
        const parts = prevWorkTime.split(":").map(Number)
        const hours = parts[0] || 0
        const minutes = parts[1] || 0
        const seconds = parts[2] || 0
        let totalSeconds = hours * 3600 + minutes * 60 + seconds + 1

        const newHours = Math.floor(totalSeconds / 3600)
        const newMinutes = Math.floor((totalSeconds % 3600) / 60)
        const newSeconds = totalSeconds % 60

        setCurrentHours(totalSeconds / 3600)

        return `${newHours.toString().padStart(2, "0")}:${newMinutes.toString().padStart(2, "0")}:${newSeconds.toString().padStart(2, "0")}`
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [isRunning, initialWorkTime, hoursWorked, agent.id])

  // Calculate money saved (example: $50/hour * hours worked)
  const hourlyRate = 50
  const moneySaved = (currentHours * hourlyRate).toFixed(0)

  // Calculate progress for 12-hour cycles
  const progressPercentage = ((currentHours % 12) / 12) * 100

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
                ${moneySaved} saved ({currentHours.toFixed(2)}h × ${hourlyRate}/hour)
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
          <svg className="h-32 w-32 sm:h-48 sm:w-48" viewBox="0 0 192 192">
            {/* Tick marks around the entire circle */}
            {Array.from({ length: 60 }, (_, i) => {
              const angle = i * 6 - 90 // 6 degrees per tick (360/60)
              const isHour = i % 5 === 0 // Every 5th tick is an hour mark
              const innerRadius = isHour ? 86 : 89
              const outerRadius = isHour ? 96 : 93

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
              r="90"
              fill="none"
              stroke="currentColor"
              strokeWidth="10"
              strokeDasharray={`${2 * Math.PI * 90}`}
              strokeDashoffset={`${2 * Math.PI * 90 * (1 - progressPercentage / 100)}`}
              transform="rotate(-90 96 96)"
              className="text-primary transition-all duration-1000"
              strokeLinecap="round"
            />
          </svg>

          {/* Time display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="text-lg font-bold tracking-wider tabular-nums sm:text-2xl">
              {workTime}
            </div>
            <div className="text-muted-foreground text-xs sm:text-sm">Work Time</div>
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
}
