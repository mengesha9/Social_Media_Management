"use client"

import React, { useState } from "react"
import { ContactLifecycleJourney } from "@/fetches/crm/getContactLifecycleHistory"

interface StageTimelineChartProps {
  journey: ContactLifecycleJourney
}

export function StageTimelineChart({ journey }: StageTimelineChartProps) {
  const [hoveredSegment, setHoveredSegment] = useState<number | null>(null)

  // Prepare data for the horizontal timeline
  const timelineData = journey.stageDurations
    .map(stage => {
      const isCurrentStage = stage.stage === journey.currentStage
      // Ensure minimum 1 day for visual representation
      const duration = Math.max(1, Math.ceil(stage.durationDays))
      
      return {
        stage: stage.stage,
        duration: duration,
        isCurrent: isCurrentStage,
        startDate: stage.startDate,
        endDate: stage.endDate,
      }
    })
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())

  // If no stages, show current stage with 1 day
  if (timelineData.length === 0) {
    timelineData.push({
      stage: journey.currentStage,
      duration: 1,
      isCurrent: true,
      startDate: new Date().toISOString(),
      endDate: null,
    })
  }

  const totalDuration = timelineData.reduce((sum, stage) => sum + stage.duration, 0)

  // Color scheme for segments
  const colors = [
    "#10b981", // green
    "#3b82f6", // blue  
    "#8b5cf6", // purple
    "#f59e0b", // amber
    "#ef4444", // red
    "#06b6d4", // cyan
    "#84cc16", // lime
    "#f97316", // orange
    "#ec4899", // pink
    "#6366f1", // indigo
  ]

  const getSegmentColor = (index: number, isCurrent: boolean) => {
    if (isCurrent) return "#3b82f6" // Always blue for current
    return colors[index % colors.length]
  }

  const formatDuration = (days: number) => {
    if (days === 1) return "1 day"
    if (days < 30) return `${days} days`
    if (days < 365) return `${Math.round(days / 30)} months`
    return `${Math.round(days / 365)} years`
  }

  return (
    <div className="space-y-6">
      {/* Horizontal Timeline Bar */}
      <div className="w-full">
        <div className="relative w-full h-12 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden shadow-sm">
          {timelineData.map((segment, index) => {
            const widthPercentage = (segment.duration / totalDuration) * 100
            const isHovered = hoveredSegment === index
            
            return (
              <div
                key={index}
                className={`
                  absolute h-full transition-all duration-200 cursor-pointer
                  ${isHovered ? 'z-10 scale-y-110 shadow-lg' : 'z-0'}
                  ${segment.isCurrent ? 'animate-pulse' : ''}
                `}
                style={{
                  left: `${timelineData.slice(0, index).reduce((sum, s) => sum + (s.duration / totalDuration) * 100, 0)}%`,
                  width: `${widthPercentage}%`,
                  backgroundColor: getSegmentColor(index, segment.isCurrent),
                }}
                onMouseEnter={() => setHoveredSegment(index)}
                onMouseLeave={() => setHoveredSegment(null)}
              >
                {/* Stage label overlay for larger segments */}
                {widthPercentage > 15 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-white text-xs font-medium truncate px-1">
                      {segment.stage}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Hover Tooltip */}
        {hoveredSegment !== null && (
          <div className="mt-4 p-3 bg-background border border-border rounded-lg shadow-lg">
            <div className="space-y-1">
              <p className="font-semibold text-lg">{timelineData[hoveredSegment].stage}</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Duration:</span> {formatDuration(timelineData[hoveredSegment].duration)}
              </p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium">Started:</span> {new Date(timelineData[hoveredSegment].startDate).toLocaleDateString()}
              </p>
              {timelineData[hoveredSegment].endDate ? (
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium">Ended:</span> {new Date(timelineData[hoveredSegment].endDate).toLocaleDateString()}
                </p>
              ) : (
                <p className="text-sm text-blue-600 font-medium">
                  🔵 Current Stage (Active)
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stage Labels Below Timeline */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {timelineData.map((segment, index) => (
          <div 
            key={index}
            className="flex items-center gap-2 text-sm"
            onMouseEnter={() => setHoveredSegment(index)}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            <div 
              className="w-4 h-4 rounded-sm flex-shrink-0"
              style={{ backgroundColor: getSegmentColor(index, segment.isCurrent) }}
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium truncate">{segment.stage}</p>
              <p className="text-xs text-muted-foreground">{formatDuration(segment.duration)}</p>
            </div>
            {segment.isCurrent && (
              <span className="text-xs text-blue-600 font-medium">Current</span>
            )}
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="flex justify-between items-center text-sm text-muted-foreground border-t pt-4">
        <span>
          <span className="font-medium text-foreground">{timelineData.length}</span> stages
        </span>
        <span>
          Total Journey: <span className="font-medium text-foreground">{totalDuration} days</span>
        </span>
        <span>
          Avg per stage: <span className="font-medium text-foreground">{Math.round(totalDuration / timelineData.length)} days</span>
        </span>
      </div>
    </div>
  )
}