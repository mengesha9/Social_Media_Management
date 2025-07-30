"use client"

import { DailyReportCard } from "./daily-report-card"
// import { useState, useEffect } from "react"
// import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
// import { REPORTS_AGENT_LATEST_URL } from "@/constants/api"

interface DailyReportCardClientProps {
  agentId: string
  agentName?: string
  isDraft?: boolean
}

// interface DailyReport {
//   id: string
//   agentId: string
//   reportDate: string
//   culturalReport: string
//   feedReport: string
//   sentimentReport: string
// }

export function DailyReportCardClient({ agentId, agentName, isDraft = false }: DailyReportCardClientProps) {
  // Commented out state for fetching reports
  // const [report, setReport] = useState<DailyReport | null>(null)
  // const [loading, setLoading] = useState(true)
  // const [error, setError] = useState<string | null>(null)

  // Commented out fetching logic
  // useEffect(() => {
  //   // Only fetch if we have a valid agentId and agent is not a draft
  //   if (agentId && !isDraft) {
  //     fetchLatestReport()
  //   } else {
  //     setLoading(false)
  //     // Set empty report for draft agents
  //     if (isDraft) {
  //       setReport(null)
  //     }
  //   }
  // }, [agentId, isDraft])

  // // Listen for report generation events
  // useEffect(() => {
  //   if (!agentId || isDraft) return

  //   const handleReportGenerated = (event: CustomEvent) => {
  //     // Check if the event is for this agent
  //     if (event.detail.agentId === agentId) {
  //       console.log("Report generated for this agent, refreshing...")
  //       fetchLatestReport()
  //     }
  //   }

  //   window.addEventListener("daily-report-generated" as any, handleReportGenerated)
    
  //   return () => {
  //     window.removeEventListener("daily-report-generated" as any, handleReportGenerated)
  //   }
  // }, [agentId, isDraft])

  // const fetchLatestReport = async () => {
  //   try {
  //     setLoading(true)
  //     setError(null)
      
  //     const response = await fetchWithAuthClient(REPORTS_AGENT_LATEST_URL(agentId))
      
  //     if (!response.ok) {
  //       throw new Error(`HTTP error! status: ${response.status}`)
  //     }
      
  //     const data = await response.json()
  //     // Set report to null if no report exists (API returns { report: null })
  //     setReport(data.report || null)
  //   } catch (err: any) {
  //     setError("Failed to load daily report")
  //     console.error("Error fetching daily report:", err)
  //   } finally {
  //     setLoading(false)
  //   }
  // }

  // // Calculate hours worked from report metadata or default to 0
  // const hoursWorked = 0 // TODO: Calculate from actual agent activity data

  // No longer showing loading state
  // if (loading) {
  //   return (
  //     <div className="bg-card rounded-lg border p-4 animate-pulse">
  //       <div className="h-4 bg-muted rounded w-24 mb-4" />
  //       <div className="h-8 bg-muted rounded w-32 mb-4" />
  //       <div className="space-y-2">
  //         <div className="h-4 bg-muted rounded w-full" />
  //         <div className="h-4 bg-muted rounded w-full" />
  //         <div className="h-4 bg-muted rounded w-full" />
  //       </div>
  //     </div>
  //   )
  // }

  // No longer showing error state
  // if (error) {
  //   return (
  //     <div className="bg-card rounded-lg border p-4">
  //       <p className="text-sm text-destructive">{error}</p>
  //     </div>
  //   )
  // }

  // Always show "Coming soon" reports
  const reports = [
    {
      id: "cultural",
      title: "Cultural Report",
      content: "Coming soon"
    },
    {
      id: "feed",
      title: "Feed Report",
      content: "Coming soon"
    },
    {
      id: "sentiment",
      title: "Sentiment Report",
      content: "Coming soon"
    }
  ]

  return (
    <DailyReportCard
      reports={reports}
      agentId={agentId}
      agentName={agentName || "Unknown Agent"}
      isDraft={isDraft}
    />
  )
}