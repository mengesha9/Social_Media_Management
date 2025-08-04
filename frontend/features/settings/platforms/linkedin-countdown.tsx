"use client"

import { differenceInDays } from "date-fns"
import { InfoIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/utils/ui/utils"

interface LinkedInCountdownProps {
  updatedAt: Date
}

export function LinkedInCountdown({ updatedAt }: LinkedInCountdownProps) {
  const REAUTHENTICATION_PERIOD_DAYS = 60
  const now = new Date()
  const daysSinceUpdate = differenceInDays(now, updatedAt)
  const daysRemaining = Math.max(0, REAUTHENTICATION_PERIOD_DAYS - daysSinceUpdate)

  const isExpired = daysRemaining === 0
  const isWarning = daysRemaining <= 7 && daysRemaining > 0

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5">
            <span 
              className={cn(
                "text-sm font-medium",
                isExpired && "text-red-600 dark:text-red-400",
                isWarning && "text-yellow-600 dark:text-yellow-400",
                !isExpired && !isWarning && "text-muted-foreground"
              )}
            >
              {isExpired ? "Expired" : `${daysRemaining} days`}
            </span>
            <InfoIcon className="h-3.5 w-3.5 text-muted-foreground" />
          </div>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <p className="text-sm">
            LinkedIn requires reauthentication every 60 days to maintain access. 
            {isExpired 
              ? " Your access has expired. Please reauthenticate to continue using this account."
              : ` You have ${daysRemaining} days remaining before reauthentication is required.`
            }
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}