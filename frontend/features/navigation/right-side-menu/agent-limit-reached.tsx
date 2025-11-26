"use client"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AlertCircle } from "lucide-react"

interface AgentLimitReachedProps {
  message: string
  currentCount: number
  limit: number
  userPlan: string
}

export default function AgentLimitReached({
  message,
  currentCount,
  limit,
  userPlan,
}: AgentLimitReachedProps) {
  const handleClick = () => {
    if (userPlan === "free") {
      if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true") {
        window.location.href = "/dashboard/agents/checkout-new"
      } else {
        window.location.href = "/dashboard/agents/checkout"
      }
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button disabled={userPlan !== "free"} variant="outline" onClick={handleClick}>
          <AlertCircle className="mr-1 h-4 w-4 text-orange-500" />
          Agent Limit Reached ({currentCount}/{limit})
        </Button>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">
        <p>{message}</p>
      </TooltipContent>
    </Tooltip>
  )
}
