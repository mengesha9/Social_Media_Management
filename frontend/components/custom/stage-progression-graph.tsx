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

  // Get unique stages from history in reverse chronological order (most recent first)
  const stages = journey.history.map(entry => entry.newStage)
  const uniqueStages = Array.from(new Set(stages)).reverse()

  const formatDuration = (days: number) => {
    if (days === 0) return "< 1 day"
    if (days === 1) return "1 day"
    if (days < 30) return `${days} days`
    if (days < 365) return `${Math.round(days / 30)} months`
    return `${Math.round(days / 365)} years`
  }

  return (
    <div className="p-6">
      {/* Stage Timeline */}
      <div className="space-y-6">
        {uniqueStages.map((stage, index) => {
          const isLast = index === uniqueStages.length - 1
          const isCurrent = stage === journey.currentStage
          const stageHistory = journey.history.find(h => h.newStage === stage)
          const stageDuration = journey.stageDurations.find(d => d.stage === stage)
          
          return (
            <div key={stage} className="relative">
              {/* Connection Line */}
              {!isLast && (
                <div className="absolute left-6 top-12 w-0.5 h-16 bg-border"></div>
              )}
              
              {/* Stage Card */}
              <div className={`flex items-start gap-4 p-4 rounded-lg border ${
                isCurrent 
                  ? "border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20" 
                  : "border-border bg-background"
              }`}>
                {/* Stage Icon */}
                <div className="flex-shrink-0 mt-1">
                  {isCurrent ? (
                    <Circle className="h-6 w-6 text-blue-500 fill-blue-500" />
                  ) : (
                    <CheckCircle className="h-6 w-6 text-green-500" />
                  )}
                </div>

                {/* Stage Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge 
                      variant={isCurrent ? "default" : "secondary"}
                      className={isCurrent ? "bg-blue-500 hover:bg-blue-600" : ""}
                    >
                      {stage}
                    </Badge>
                    {isCurrent && (
                      <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                        Current Stage
                      </span>
                    )}
                  </div>

                  {/* Stage Details */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                    {/* Duration */}
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>
                        {stageDuration ? formatDuration(stageDuration.durationDays) : "Unknown duration"}
                        {isCurrent && " (ongoing)"}
                      </span>
                    </div>

                    {/* Start Date */}
                    {stageHistory && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>Started {new Date(stageHistory.changedAt).toLocaleDateString()}</span>
                      </div>
                    )}

                    {/* End Date or Current */}
                    {stageDuration && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        {stageDuration.endDate ? (
                          <>
                            <Calendar className="h-4 w-4" />
                            <span>Ended {new Date(stageDuration.endDate).toLocaleDateString()}</span>
                          </>
                        ) : (
                          <>
                            <Circle className="h-4 w-4 text-blue-500" />
                            <span>Active for {stageDuration.durationDays} days</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Stage Notes if available */}
                  {stageHistory?.notes && (
                    <div className="mt-2 text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                      {stageHistory.notes}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      
      {/* Summary Statistics */}
      <div className="mt-6 pt-4 border-t border-border">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">{journey.totalStageChanges}</span> total stage changes
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">{journey.daysSinceFirstStage}</span> days since first stage
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
            <span className="text-muted-foreground">
              <span className="font-medium text-foreground">
                {Math.round(journey.daysSinceFirstStage / Math.max(journey.totalStageChanges, 1))}
              </span> avg days per stage
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}