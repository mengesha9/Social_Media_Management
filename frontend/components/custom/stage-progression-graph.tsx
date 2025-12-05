"use client"

import { Badge } from "@/components/ui/badge"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"
import { Calendar, Circle, Clock } from "lucide-react"

interface StageProgressionGraphProps {
  journey: ContactLifecycleJourney
}

export function StageProgressionGraph({ journey }: StageProgressionGraphProps) {
  // If no history, show current stage only with duration
  if (journey.history.length === 0) {
    const currentStageDuration = journey.stageDurations.find(
      (d) => d.stage === journey.currentStage,
    )

    return (
      <div className="p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="border-border bg-muted/20 flex flex-col items-center gap-3 rounded-lg border p-4">
            <div className="flex items-center gap-2">
              <Circle className="h-6 w-6 fill-blue-500 text-blue-500" />
              <Badge variant="default" className="bg-blue-500 px-3 py-1 text-lg hover:bg-blue-600">
                {journey.currentStage}
              </Badge>
            </div>
            <div className="text-muted-foreground text-center text-sm">
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>{currentStageDuration?.durationDays || 0} days in this stage</span>
              </div>
              {currentStageDuration && (
                <div className="mt-1 flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  <span>Since {new Date(currentStageDuration.startDate).toLocaleDateString()}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Get unique stages from history in chronological order (oldest first)
  const stages = journey.history.map((entry) => entry.newStage)
  const uniqueStages = Array.from(new Set(stages))

  const formatDuration = (days: number) => {
    if (days === 0) return "< 1 day"
    if (days === 1) return "1 day"
    if (days < 30) return `${days} days`
    if (days < 365) return `${Math.round(days / 30)} months`
    return `${Math.round(days / 365)} years`
  }

  const formatDateCompact = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    })
  }

  return (
    <div className="p-6">
      {/* Simple Stage List */}
      <div className="space-y-4">
        {uniqueStages.map((stage, index) => {
          const stageDuration = journey.stageDurations.find((d) => d.stage === stage)
          const stageHistory = journey.history.find((h) => h.newStage === stage)
          // Current stage is the one without an end date (still active)
          const isCurrent = stageDuration && !stageDuration.endDate
          const isCompleted = stageDuration && stageDuration.endDate

          return (
            <div key={stage} className="py-2">
              {/* Stage Details */}
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-sm font-medium">{stage}</span>
                  {isCurrent && (
                    <span className="rounded bg-blue-50 px-2 py-1 text-xs text-blue-600">
                      Current Stage
                    </span>
                  )}
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  {/* Duration */}
                  <div>
                    Duration:{" "}
                    {stageDuration ? formatDuration(stageDuration.durationDays) : "Unknown"}
                    {isCurrent &&
                      stageDuration &&
                      ` (active for ${stageDuration.durationDays} days)`}
                  </div>

                  {/* Start Date */}
                  {stageHistory && <div>Started: {formatDateCompact(stageHistory.changedAt)}</div>}

                  {/* End Date */}
                  {stageDuration?.endDate && (
                    <div>Ended: {formatDateCompact(stageDuration.endDate)}</div>
                  )}

                  {/* Notes */}
                  {stageHistory?.notes && (
                    <div className="mt-1 text-xs italic">"{stageHistory.notes}"</div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Summary */}
      <div className="border-border text-muted-foreground mt-6 border-t pt-4 text-xs">
        <div className="space-y-1">
          <div>{journey.totalStageChanges} total stage changes</div>
          <div>{journey.daysSinceFirstStage} days since first stage</div>
          <div>
            {Math.round(journey.daysSinceFirstStage / Math.max(journey.totalStageChanges, 1))} avg
            days per stage
          </div>
        </div>
      </div>
    </div>
  )
}
