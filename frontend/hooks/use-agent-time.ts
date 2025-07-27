import { useState, useEffect } from "react"
import { useTimeTracking } from "@/context/time-tracking/time-tracking-provider"

interface UseAgentTimeOptions {
  agentId: string
  isDraft?: boolean
}

interface AgentTimeData {
  currentSessionTime: string // HH:MM:SS format
  currentSessionHours: number // decimal hours
  weeklyHours: number // total accumulated + current session
}

export function useAgentTime({ agentId, isDraft = false }: UseAgentTimeOptions): AgentTimeData {
  const { getCurrentSessionTime, getWeeklyHours } = useTimeTracking()
  const [timeData, setTimeData] = useState<AgentTimeData>({
    currentSessionTime: "00:00:00",
    currentSessionHours: 0,
    weeklyHours: 0,
  })

  useEffect(() => {
    if (isDraft) {
      setTimeData({
        currentSessionTime: "00:00:00",
        currentSessionHours: 0,
        weeklyHours: 0,
      })
      return
    }

    const updateTimeData = () => {
      const { time, hours } = getCurrentSessionTime(agentId)
      const weekly = getWeeklyHours(agentId)

      setTimeData({
        currentSessionTime: time,
        currentSessionHours: hours,
        weeklyHours: weekly,
      })
    }

    // Initial update
    updateTimeData()

    // Update every second
    const interval = setInterval(updateTimeData, 1000)

    return () => clearInterval(interval)
  }, [agentId, isDraft, getCurrentSessionTime, getWeeklyHours])

  return timeData
} 