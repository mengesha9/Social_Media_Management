"use client"

import { PlayIcon, ChartBarIcon, InfoIcon, PauseIcon } from "lucide-react"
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
  agentId: string
  hoursWorked?: number
  isDraft?: boolean
}

export function TimeTrackerCard({
  workTime: initialWorkTime,
  isRunning,
  onStart,
  onStop,
  loading = false,
  agentId,
  hoursWorked = 6.1,
  isDraft = false
}: TimeTrackerCardProps) {
  // State for real-time updates
  const [workTime, setWorkTime] = useState(initialWorkTime)
  const [currentHours, setCurrentHours] = useState(hoursWorked)
  
  // Update time every second when running
  useEffect(() => {
    if (!isRunning) {
      setWorkTime(initialWorkTime)
      setCurrentHours(hoursWorked)
      return
    }
    
    const interval = setInterval(() => {
      // Parse current time and add 1 second
      const parts = workTime.split(':').map(Number)
      const hours = parts[0] || 0
      const minutes = parts[1] || 0
      const seconds = parts[2] || 0
      let totalSeconds = hours * 3600 + minutes * 60 + seconds + 1
      
      const newHours = Math.floor(totalSeconds / 3600)
      const newMinutes = Math.floor((totalSeconds % 3600) / 60)
      const newSeconds = totalSeconds % 60
      
      setWorkTime(`${newHours.toString().padStart(2, '0')}:${newMinutes.toString().padStart(2, '0')}:${newSeconds.toString().padStart(2, '0')}`)
      setCurrentHours(totalSeconds / 3600)
    }, 1000)
    
    return () => clearInterval(interval)
  }, [isRunning, workTime, initialWorkTime, hoursWorked])
  
  // Calculate money saved (example: $50/hour * hours worked)
  const hourlyRate = 50
  const moneySaved = (currentHours * hourlyRate).toFixed(0)
  
  // Calculate progress for 12-hour cycles
  const progressPercentage = ((currentHours % 12) / 12) * 100
  
  return (
    <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col relative">
      <div className="flex items-start justify-between mb-2 sm:mb-auto">
        <h3 className="font-semibold text-sm sm:text-base">Time Sheet</h3>
        <Tooltip>
          <TooltipTrigger asChild>
            <button className="text-muted-foreground hover:text-foreground transition-colors">
              <InfoIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <div className="space-y-1">
              <p className="font-medium">Money Saved This Session</p>
              <p className="text-sm text-muted-foreground">
                ${moneySaved} saved ({currentHours.toFixed(2)}h × ${hourlyRate}/hour)
              </p>
              <p className="text-xs text-muted-foreground">
                Based on average social media manager hourly rate
              </p>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
      
      <div className="flex-1 flex items-center justify-center">
        <div className="relative">
          {/* Clock face with tick marks */}
          <svg className="w-32 h-32 sm:w-48 sm:h-48" viewBox="0 0 192 192">
            {/* Tick marks around the entire circle */}
            {Array.from({ length: 60 }, (_, i) => {
              const angle = (i * 6) - 90; // 6 degrees per tick (360/60)
              const isHour = i % 5 === 0; // Every 5th tick is an hour mark
              const innerRadius = isHour ? 86 : 89;
              const outerRadius = isHour ? 96 : 93;
              
              // Calculate positions and round to avoid hydration mismatches
              const x1 = parseFloat((96 + innerRadius * Math.cos(angle * Math.PI / 180)).toFixed(6));
              const y1 = parseFloat((96 + innerRadius * Math.sin(angle * Math.PI / 180)).toFixed(6));
              const x2 = parseFloat((96 + outerRadius * Math.cos(angle * Math.PI / 180)).toFixed(6));
              const y2 = parseFloat((96 + outerRadius * Math.sin(angle * Math.PI / 180)).toFixed(6));
              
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
              );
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
            <div className="text-lg sm:text-2xl font-bold tabular-nums tracking-wider">{workTime}</div>
            <div className="text-xs sm:text-sm text-muted-foreground">Work Time</div>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-1 -mt-2 sm:-mt-4">
        {!isDraft && (
          <Link
            className={buttonVariants({ variant: "outline", size: "sm", className: "h-7 sm:h-8 text-xs sm:text-sm px-2 sm:px-3" })}
            href={`/dashboard/agents/${agentId}/analytics`}
          >
            <span className="hidden sm:inline">Manage</span>
            <ChartBarIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4 sm:ml-1" />
          </Link>
        )}
        
        <Button
          onClick={isRunning ? onStop : onStart}
          size="sm"
          loading={loading}
          disabled={isDraft}
          className={`gap-1 sm:gap-2 h-7 sm:h-8 text-xs sm:text-sm px-2 sm:px-3 ${!isDraft ? 'ml-auto' : ''}`}
        >
          {isDraft ? (
            <>
              <PlayIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
              Draft
            </>
          ) : isRunning ? (
            <>
              <PauseIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
              Pause
            </>
          ) : (
            <>
              <PlayIcon className="h-3.5 sm:h-4 w-3.5 sm:w-4" />
              <span className="hidden sm:inline">Manage</span>
              <span className="sm:hidden">Start</span>
            </>
          )}
        </Button>
      </div>
    </div>
  )
}