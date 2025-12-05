"use client"

import { Card } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import { useEffect, useState } from "react"

interface AssignmentStats {
  byStatus: Array<{
    status: string
    assignment_type: string | null
    count: string
  }>
  totalMeetings: number
  assignedMeetings: number
}

export function AssignmentStatsWidget() {
  const [stats, setStats] = useState<AssignmentStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchStats()
  }, [])

  const fetchStats = async () => {
    try {
      const response = await fetch("/api/admin/crm/meeting-assignments/stats")
      const data = await response.json()
      if (data.success) {
        setStats(data.data)
      }
    } catch (error) {
      console.error("Failed to fetch assignment stats:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <Card className="p-4">
        <Loader2 className="h-4 w-4 animate-spin" />
      </Card>
    )
  }

  if (!stats) return null

  const getStatusCount = (status: string, type?: string) => {
    const stat = stats.byStatus.find(
      (s) => s.status === status && (!type || s.assignment_type === type),
    )
    return parseInt(stat?.count || "0")
  }

  const pendingCount = getStatusCount("pending")
  const autoAssignedCount = getStatusCount("assigned", "auto")
  const manualAssignedCount = getStatusCount("assigned", "manual")
  const dismissedCount = getStatusCount("dismissed")
  const coverageRate =
    stats.totalMeetings > 0 ? Math.round((stats.assignedMeetings / stats.totalMeetings) * 100) : 0

  return (
    <Card className="p-4">
      <div className="flex space-x-6 text-sm">
        <div className="text-center">
          <p className="text-muted-foreground">Pending</p>
          <p className="text-secondary-foreground text-2xl font-bold">{pendingCount}</p>
        </div>
        <div className="text-center">
          <p className="text-muted-foreground">Auto-Assigned</p>
          <p className="text-secondary-foreground text-2xl font-bold">{autoAssignedCount}</p>
        </div>
        <div className="text-center">
          <p className="text-muted-foreground">Manual</p>
          <p className="text-secondary-foreground text-2xl font-bold">{manualAssignedCount}</p>
        </div>
        <div className="text-center">
          <p className="text-muted-foreground">Coverage</p>
          <p className="text-secondary-foreground text-2xl">{coverageRate}%</p>
        </div>
      </div>
    </Card>
  )
}
