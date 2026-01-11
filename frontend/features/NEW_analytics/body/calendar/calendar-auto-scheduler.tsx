"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import DialogUpgradeAccount from "@/features/dialogs/dialog-upgrade-account"
import { useAgentAnalytics } from "@/features/NEW_analytics/analytics-provider"
import {
  getCadenceSnapshot,
  recomputeCadenceSnapshot,
} from "@/fetches/analytics/getCadenceSnapshot"
import { autoScheduleCalendar, clearCalendarEntries } from "@/fetches/calendar"
import { toast } from "@/utils/toast"
import { CadenceSnapshot } from "@squib/db"
import { formatDistanceToNowStrict } from "date-fns"
import { RefreshCw, Sparkles, Trash2 } from "lucide-react"
import { useEffect, useMemo, useState } from "react"

type SchedulingMode = "authentic" | "engagement_max"

const DURATION_OPTIONS = [
  { label: "1 week", value: "1" },
  { label: "2 weeks", value: "2" },
  { label: "4 weeks", value: "4" },
  { label: "8 weeks", value: "8" },
]

export default function CalendarAutoScheduler() {
  const { agentData, refreshCalendarData, setCalendarData } = useAgentAnalytics()
  const [snapshot, setSnapshot] = useState<CadenceSnapshot | null>(null)
  const [isLoadingSnapshot, setIsLoadingSnapshot] = useState(false)
  const [isRefreshingSnapshot, setIsRefreshingSnapshot] = useState(false)
  const [isAutoScheduling, setIsAutoScheduling] = useState(false)
  const [durationWeeks, setDurationWeeks] = useState<string>("4")
  const [mode, setMode] = useState<SchedulingMode>("authentic")
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false)

  // Engagement-only agents cannot use auto-scheduling (they can't create posts)
  const isEngagementOnly = agentData?.type === "engagement_only"

  useEffect(() => {
    const loadSnapshot = async () => {
      if (!agentData?.id || !agentData?.client) return
      setIsLoadingSnapshot(true)
      try {
        const data = await getCadenceSnapshot(agentData.id, agentData.client)
        setSnapshot(data)
      } catch (error) {
        console.error(error)
        toast({
          title: "Unable to load cadence",
          description: "We couldn't fetch cadence metadata. Try refreshing it.",
          variant: "destructive",
        })
      } finally {
        setIsLoadingSnapshot(false)
      }
    }

    loadSnapshot()
  }, [agentData?.id, agentData?.client])

  const recompute = async () => {
    if (!agentData?.id || !agentData?.client) return null
    setIsRefreshingSnapshot(true)
    try {
      const data = await recomputeCadenceSnapshot(agentData.id, agentData.client)
      setSnapshot(data)
      toast({
        title: "Cadence refreshed",
        description: "Historical cadence has been recalculated.",
      })
      return data
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to refresh cadence",
        description: error instanceof Error ? error.message : "Please try again later.",
        variant: "destructive",
      })
      return null
    } finally {
      setIsRefreshingSnapshot(false)
    }
  }

  const handleAutoSchedule = async () => {
    // Check if agent is engagement_only - AutoCalendar is restricted
    if (isEngagementOnly) {
      setShowUpgradeDialog(true)
      return
    }

    if (!agentData?.id || !agentData?.client) return
    setIsAutoScheduling(true)

    try {
      let cadence = snapshot
      if (!cadence) {
        cadence = await recompute()
      }
      if (!cadence) {
        toast({
          title: "Cadence unavailable",
          description: "Refresh cadence metadata before auto scheduling.",
          variant: "destructive",
        })
        return
      }

      const result = await autoScheduleCalendar({
        agentId: agentData.id,
        durationWeeks: Number(durationWeeks),
        mode,
        platform: agentData.client,
      })

      await refreshCalendarData()

      const totalScheduled = (result?.scheduledCount ?? 0) + (result?.generatedCount ?? 0)
      const placeholderCount = result?.placeholderCount ?? 0

      toast({
        title: "Auto scheduling complete",
        description:
          placeholderCount > 0
            ? `Scheduled ${totalScheduled} items with content. ${placeholderCount} placeholders created - click to generate content.`
            : `Scheduled ${totalScheduled} items.`,
      })
    } catch (error) {
      toast({
        title: "Auto scheduling failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsAutoScheduling(false)
    }
  }

  const handleClearCalendar = async () => {
    if (!agentData?.id || !agentData?.client) return
    setIsClearing(true)

    try {
      setCalendarData((prev) => ({
        ...prev,
        scheduledActions: [], // Immediately clear scheduled actions from UI
      }))

      // Close dialog immediately for better UX
      setIsClearDialogOpen(false)

      // Clear calendar entries on backend
      await clearCalendarEntries({
        agentId: agentData.id,
        platform: agentData.client,
      })

      // Refresh calendar data to ensure consistency with server
      await refreshCalendarData()

      toast({
        title: "Calendar cleared",
        description: "All scheduled entries have been removed from the calendar.",
      })
    } catch (error) {
      // On error, refresh to restore correct state
      await refreshCalendarData()

      toast({
        title: "Failed to clear calendar",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      })
    } finally {
      setIsClearing(false)
    }
  }

  const cadenceSummary = useMemo(() => {
    if (!snapshot) return null
    return {
      avgPosts: snapshot.avgPostsPerWeek.toFixed(1),
      avgReplies: snapshot.avgRepliesPerWeek.toFixed(1),
      avgEngagements: snapshot.avgEngagementsPerWeek.toFixed(1),
      preferredDay: snapshot.preferredDays?.[0]?.day ?? "Unknown",
      lastUpdated: formatDistanceToNowStrict(new Date(snapshot.dataWindow.end), {
        addSuffix: true,
      }),
    }
  }, [snapshot])

  return (
    <div className="bg-card space-y-4 rounded-lg border p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold">Auto Schedule</h3>
          <p className="text-muted-foreground text-xs">
            Use cadence metadata to auto-fill upcoming weeks.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={recompute}
          loading={isRefreshingSnapshot}
          disabled={isLoadingSnapshot}
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium">Timeframe</p>
          <Select value={durationWeeks} onValueChange={setDurationWeeks}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select duration" />
            </SelectTrigger>
            <SelectContent>
              {DURATION_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium">Scheduling mode</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={mode === "authentic" ? "primary" : "outline"}
              size="sm"
              onClick={() => setMode("authentic")}
            >
              Authentic cadence
            </Button>
            <Button
              type="button"
              variant={mode === "engagement_max" ? "primary" : "outline"}
              size="sm"
              onClick={() => setMode("engagement_max")}
            >
              Engagement boost
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          className="w-full"
          onClick={handleAutoSchedule}
          loading={isAutoScheduling}
          disabled={isLoadingSnapshot || isRefreshingSnapshot}
        >
          <Sparkles className="h-4 w-4" />
          Auto Schedule
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          onClick={() => setIsClearDialogOpen(true)}
          disabled={isLoadingSnapshot || isRefreshingSnapshot || isAutoScheduling}
        >
          <Trash2 className="h-4 w-4" />
          Clear Calendar
        </Button>
      </div>

      <AlertDialog open={isClearDialogOpen} onOpenChange={setIsClearDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear Calendar</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to clear all scheduled entries from the calendar? This will
              remove all pending and scheduled actions. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isClearing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleClearCalendar}
              disabled={isClearing}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isClearing ? "Clearing..." : "Clear Calendar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DialogUpgradeAccount
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        featureName="AutoCalendar"
      />
    </div>
  )
}
