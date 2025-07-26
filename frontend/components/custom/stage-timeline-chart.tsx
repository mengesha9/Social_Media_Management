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
    .map((stage) => {
      // Ensure minimum 1 day for visual representation
      const duration = Math.max(1, Math.ceil(stage.durationDays))

      return {
        stage: stage.stage,
        duration: duration,
        startDate: stage.startDate,
        endDate: stage.endDate,
      }
    })
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())

  // The current stage should always be the last (rightmost) segment chronologically
  const currentStageData = timelineData.map((stage, index) => ({
    ...stage,
    isCurrent: index === timelineData.length - 1,
  }))

  // If no stages, show current stage with 1 day
  if (currentStageData.length === 0) {
    currentStageData.push({
      stage: journey.currentStage,
      duration: 1,
      isCurrent: true,
      startDate: new Date().toISOString(),
      endDate: null,
    })
  }

  const totalDuration = currentStageData.reduce((sum, stage) => sum + stage.duration, 0)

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
      {/* Horizontal Timeline Bar with Brackets */}
      <div className="w-full">
        {/* Brackets and Duration Labels */}
        <div className="relative mb-2 h-8 w-full">
          {timelineData.map((segment, index) => {
            const leftPosition = timelineData
              .slice(0, index)
              .reduce((sum, s) => sum + (s.duration / totalDuration) * 100, 0)
            const widthPercentage = (segment.duration / totalDuration) * 100

            return (
              <div
                key={`bracket-${index}`}
                className="absolute"
                style={{
                  left: `${leftPosition}%`,
                  width: `${widthPercentage}%`,
                  top: "0px",
                }}
              >
                {/* Bracket */}
                <div className="relative h-6 w-full">
                  {/* Left handle */}
                  <div className="absolute top-2 left-[5%] h-4 w-0.5 bg-gray-600 dark:bg-gray-400"></div>
                  {/* Top line */}
                  <div className="absolute top-2 left-[5%] h-0.5 w-[90%] bg-gray-600 dark:bg-gray-400"></div>
                  {/* Right handle */}
                  <div className="absolute top-2 right-[5%] h-4 w-0.5 bg-gray-600 dark:bg-gray-400"></div>
                </div>

                {/* Duration label */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 transform">
                  <span className="rounded border border-gray-300 bg-white px-1 py-0.5 text-xs font-medium text-gray-700 shadow-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300">
                    {segment.duration}d
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Timeline Bar */}
        <div className="relative h-12 w-full overflow-hidden rounded-lg bg-gray-100 shadow-sm dark:bg-gray-800">
          {currentStageData.map((segment, index) => {
            const widthPercentage = (segment.duration / totalDuration) * 100
            const isHovered = hoveredSegment === index

            return (
              <div
                key={index}
                className={`absolute h-full cursor-pointer transition-all duration-200 ${isHovered ? "z-10 scale-y-110 shadow-lg" : "z-0"} ${segment.isCurrent ? "border-6 border-yellow-500" : ""} `}
                style={{
                  left: `${currentStageData.slice(0, index).reduce((sum, s) => sum + (s.duration / totalDuration) * 100, 0)}%`,
                  width: `${widthPercentage}%`,
                  backgroundColor: getSegmentColor(index, segment.isCurrent),
                }}
                onMouseEnter={() => setHoveredSegment(index)}
                onMouseLeave={() => setHoveredSegment(null)}
              >
                {/* Stage label overlay for larger segments */}
                {widthPercentage > 15 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="truncate px-1 text-xs font-medium text-white">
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
          <div className="bg-background border-border mt-4 rounded-lg border p-3 shadow-lg">
            <div className="space-y-1">
              <p className="text-lg font-semibold">{currentStageData[hoveredSegment].stage}</p>
              <p className="text-muted-foreground text-sm">
                <span className="font-medium">Duration:</span>{" "}
                {formatDuration(currentStageData[hoveredSegment].duration)}
              </p>
              <p className="text-muted-foreground text-sm">
                <span className="font-medium">Started:</span>{" "}
                {new Date(currentStageData[hoveredSegment].startDate).toLocaleDateString()}
              </p>
              {currentStageData[hoveredSegment].endDate ? (
                <p className="text-muted-foreground text-sm">
                  <span className="font-medium">Ended:</span>{" "}
                  {new Date(currentStageData[hoveredSegment].endDate).toLocaleDateString()}
                </p>
              ) : (
                <p className="text-sm font-medium text-blue-600">🔵 Current Stage (Active)</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stage Labels Below Timeline - Positioned under each segment */}
      <div className="relative h-20 w-full">
        {currentStageData.map((segment, index) => {
          const leftPosition = currentStageData
            .slice(0, index)
            .reduce((sum, s) => sum + (s.duration / totalDuration) * 100, 0)
          const widthPercentage = (segment.duration / totalDuration) * 100

          return (
            <div
              key={index}
              className="absolute"
              style={{
                left: `${leftPosition}%`,
                width: `${widthPercentage}%`,
              }}
            >
              <div className="flex flex-col items-center gap-1 px-1 text-sm">
                <div
                  className="h-4 w-4 flex-shrink-0 rounded-sm"
                  style={{ backgroundColor: getSegmentColor(index, segment.isCurrent) }}
                />
                <div className="text-center">
                  <p className="truncate text-xs font-medium">{segment.stage}</p>
                  <p className="text-muted-foreground text-xs">
                    {formatDuration(segment.duration)}
                  </p>
                  {segment.isCurrent && (
                    <span className="text-xs font-medium text-blue-600">Current</span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Summary Stats */}
      <div className="text-muted-foreground flex items-center justify-between border-t pt-4 text-sm">
        <span>
          <span className="text-foreground font-medium">{currentStageData.length}</span> stages
        </span>
        <span>
          Total Journey: <span className="text-foreground font-medium">{totalDuration} days</span>
        </span>
        <span>
          Avg per stage:{" "}
          <span className="text-foreground font-medium">
            {Math.round(totalDuration / currentStageData.length)} days
          </span>
        </span>
      </div>
    </div>
  )
}
