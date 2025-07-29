"use client"

import { useState, memo, useEffect } from "react"
import { ChevronDownIcon, InfoIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

import { cn } from "@/utils/ui/utils"
import ReactMarkdown from "react-markdown"
import { useAgentTime } from "@/hooks/use-agent-time"

interface Report {
  id: string
  title: string
  content: string
}

interface DailyReportCardProps {
  reports?: Report[]
  agentId: string
  agentName: string
  isDraft?: boolean
}

// Simple markdown renderer component
function MarkdownContent({ content }: { content: string }) {
  return (
    <div className="prose prose-sm dark:prose-invert max-w-none">
      <ReactMarkdown
        components={{
          // Custom styling for markdown elements
          p: ({ children, ...props }) => <p className="mb-2 text-xs sm:text-sm" {...props}>{children}</p>,
          ul: ({ children, ...props }) => <ul className="ml-4 list-disc space-y-1" {...props}>{children}</ul>,
          li: ({ children, ...props }) => <li className="text-xs sm:text-sm" {...props}>{children}</li>,
          strong: ({ children, ...props }) => <strong className="font-semibold text-foreground" {...props}>{children}</strong>,
          h1: ({ children, ...props }) => <h1 className="text-sm font-semibold mb-1" {...props}>{children}</h1>,
          h2: ({ children, ...props }) => <h2 className="text-xs sm:text-sm font-semibold mb-1" {...props}>{children}</h2>,
          h3: ({ children, ...props }) => <h3 className="text-xs sm:text-sm font-medium mb-1" {...props}>{children}</h3>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export const DailyReportCard = memo(function DailyReportCard({ reports = [], agentId, agentName, isDraft = false }: DailyReportCardProps) {
  const [expandedReports, setExpandedReports] = useState<Set<string>>(new Set())
  const [hasError, setHasError] = useState(false)

  try {
    // Use real-time data from the custom hook
    const { weeklyHours: displayHours } = useAgentTime({ 
      agentId, 
      isDraft 
    })

    // Reset error state if hook works successfully
    useEffect(() => {
      if (hasError) {
        console.log('[DailyReportCard] Time tracking recovered, clearing error state')
        setHasError(false)
      }
    }, [displayHours, hasError])

    const defaultReports: Report[] = [
      { id: "cultural", title: "Cultural Report", content: "No cultural analysis available yet." },
      { id: "feed", title: "Feed Report", content: "No feed analysis available yet." },
      { id: "sentiment", title: "Sentiment Report", content: "No sentiment analysis available yet." }
    ]

    const displayReports = reports.length > 0 ? reports : defaultReports

    const toggleReport = (reportId: string) => {
      setExpandedReports(prev => {
        const next = new Set(prev)
        if (next.has(reportId)) {
          next.delete(reportId)
        } else {
          next.add(reportId)
        }
        return next
      })
    }

    return (
      <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col">
        <div className="flex items-start justify-between mb-3 sm:mb-4">
          <h3 className="font-semibold text-sm sm:text-base">Daily Report</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <InfoIcon className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent variant="outline" side="bottom" sideOffset={8}>
              Daily reports provide insights into your agent's<br />
              performance and behavior patterns.
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-baseline gap-1.5 sm:gap-2 mb-3 sm:mb-4">
          <span className="text-xl sm:text-2xl font-bold">
            {displayHours < 1 
              ? displayHours.toFixed(2) 
              : displayHours.toFixed(1)}h
          </span>
          <span className="text-xs sm:text-sm text-muted-foreground">hours worked this week</span>
        </div>

        <div className="flex-1 overflow-hidden">
          <div className="space-y-1.5 sm:space-y-2 overflow-y-auto max-h-full pr-1 sm:pr-2">
            {displayReports.map((report) => {
              const isExpanded = expandedReports.has(report.id)
              
              return (
                <div key={report.id} className="border-t pt-1.5 sm:pt-2">
                  <button
                    onClick={() => toggleReport(report.id)}
                    className="w-full flex items-center justify-between text-left hover:bg-accent rounded px-1.5 sm:px-2 py-1 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-medium">{report.title}</span>
                    <ChevronDownIcon
                      className={cn(
                        "h-3.5 sm:h-4 w-3.5 sm:w-4 text-muted-foreground transition-transform",
                        isExpanded && "rotate-180"
                      )}
                    />
                  </button>
                  
                  {isExpanded && (
                    <div className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs sm:text-sm text-muted-foreground">
                      <MarkdownContent content={report.content} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  } catch (error) {
    console.error('[DailyReportCard] Error getting agent time:', error)
    
    // Set error state if not already set
    if (!hasError) {
      setHasError(true)
    }

    // Fallback UI when time tracking fails
    const defaultReports: Report[] = [
      { id: "cultural", title: "Cultural Report", content: "No cultural analysis available yet." },
      { id: "feed", title: "Feed Report", content: "No feed analysis available yet." },
      { id: "sentiment", title: "Sentiment Report", content: "No sentiment analysis available yet." }
    ]

    const displayReports = reports.length > 0 ? reports : defaultReports

    const toggleReport = (reportId: string) => {
      setExpandedReports(prev => {
        const next = new Set(prev)
        if (next.has(reportId)) {
          next.delete(reportId)
        } else {
          next.add(reportId)
        }
        return next
      })
    }

    return (
      <div className="bg-card rounded-lg border p-3 sm:p-4 h-full flex flex-col">
        <div className="flex items-start justify-between mb-3 sm:mb-4">
          <h3 className="font-semibold text-sm sm:text-base">Daily Report</h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="text-muted-foreground hover:text-foreground transition-colors">
                <InfoIcon className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent variant="outline" side="bottom" sideOffset={8}>
              Time tracking data unavailable.<br />
              Please refresh the page to retry.
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-baseline gap-1.5 sm:gap-2 mb-3 sm:mb-4">
          <span className="text-xl sm:text-2xl font-bold text-muted-foreground">
            --h
          </span>
          <span className="text-xs sm:text-sm text-muted-foreground">hours worked this week</span>
        </div>

        <div className="flex-1 overflow-hidden">
          <div className="space-y-1.5 sm:space-y-2 overflow-y-auto max-h-full pr-1 sm:pr-2">
            {displayReports.map((report) => {
              const isExpanded = expandedReports.has(report.id)
              
              return (
                <div key={report.id} className="border-t pt-1.5 sm:pt-2">
                  <button
                    onClick={() => toggleReport(report.id)}
                    className="w-full flex items-center justify-between text-left hover:bg-accent rounded px-1.5 sm:px-2 py-1 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-medium">{report.title}</span>
                    <ChevronDownIcon
                      className={cn(
                        "h-3.5 sm:h-4 w-3.5 sm:w-4 text-muted-foreground transition-transform",
                        isExpanded && "rotate-180"
                      )}
                    />
                  </button>
                  
                  {isExpanded && (
                    <div className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-xs sm:text-sm text-muted-foreground">
                      <MarkdownContent content={report.content} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }
})