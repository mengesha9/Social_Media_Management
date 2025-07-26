"use client"

import React from "react"
import { Badge } from "@/components/ui/badge"
import { ChevronRight, CheckCircle, Circle, Clock, Calendar } from "lucide-react"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"

interface StageProgressionGraphProps {
  journey: ContactLifecycleJourney
}

export function StageProgressionGraph({ journey }: StageProgressionGraphProps) {
  // If no history, show current stage only with duration
  if (journey.history.length === 0) {
    const currentStageDuration = journey.stageDurations.find(d => d.stage === journey.currentStage)
    
    return (
      <div className="p-6">
        <div className="flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-3 p-4 border border-border rounded-lg bg-muted/20">
            <div className="flex items-center gap-2">
              <Circle className="h-6 w-6 text-blue-500 fill-blue-500" />
              <Badge variant="default" className="bg-blue-500 hover:bg-blue-600 text-lg px-3 py-1">
                {journey.currentStage}
              </Badge>
            </div>
            <div className="text-center text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                <span>
                  {currentStageDuration?.durationDays || 0} days in this stage
                </span>
              </div>
              {currentStageDuration && (
                <div className="flex items-center gap-1 mt-1">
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
  const stages = journey.history.map(entry => entry.newStage)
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
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    })
  }

  return (
    <div className="p-6">
      {/* Simple Stage List */}
      <div className="space-y-4">
        {uniqueStages.map((stage, index) => {
          const stageDuration = journey.stageDurations.find(d => d.stage === stage)
          const stageHistory = journey.history.find(h => h.newStage === stage)
          // Current stage is the one without an end date (still active)
          const isCurrent = stageDuration && !stageDuration.endDate
          const isCompleted = stageDuration && stageDuration.endDate
          
          return (
            <div key={stage} className="py-2">
              {/* Stage Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-sm">
                    {stage}
                  </span>
                  {isCurrent && (
                    <span className="text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded">Current Stage</span>
                  )}
                </div>
                
                <div className="text-xs text-muted-foreground space-y-1">
                  {/* Duration */}
                  <div>
                    Duration: {stageDuration ? formatDuration(stageDuration.durationDays) : "Unknown"}
                    {isCurrent && stageDuration && ` (active for ${stageDuration.durationDays} days)`}
                  </div>
                  
                  {/* Start Date */}
                  {stageHistory && (
                    <div>
                      Started: {formatDateCompact(stageHistory.changedAt)}
                    </div>
                  )}
                  
                  {/* End Date */}
                  {stageDuration?.endDate && (
                    <div>
                      Ended: {formatDateCompact(stageDuration.endDate)}
                    </div>
                  )}
                  
                  {/* Notes */}
                  {stageHistory?.notes && (
                    <div className="mt-1 text-xs italic">
                      "{stageHistory.notes}"
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      
      {/* Summary */}
      <div className="mt-6 pt-4 border-t border-border text-xs text-muted-foreground">
        <div className="space-y-1">
          <div>{journey.totalStageChanges} total stage changes</div>
          <div>{journey.daysSinceFirstStage} days since first stage</div>
          <div>{Math.round(journey.daysSinceFirstStage / Math.max(journey.totalStageChanges, 1))} avg days per stage</div>
        </div>
      </div>
    </div>
  )
}