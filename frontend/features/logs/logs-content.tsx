"use client"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"
import ErrorItem from "@/features/NEW_analytics/body/errors/error-item"
import { createClient } from "@/lib/supabase/client"
import { AgentErrorInfo } from "@/types/agent"
import { AlertTriangle, CheckCircleIcon, FilterIcon } from "lucide-react"
import { useEffect, useState } from "react"

interface LogsContentProps {
  agentId: string
  agentName: string
  userId: string
  showAgentHeader: boolean
  searchQuery: string
  selectedLevels: ("error" | "warn" | "info" | "other")[]
}

export default function LogsContent({
  agentId,
  agentName,
  userId,
  showAgentHeader,
  searchQuery,
  selectedLevels,
}: LogsContentProps) {
  const [logs, setLogs] = useState<AgentErrorInfo[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorCount, setErrorCount] = useState(0)

  useEffect(() => {
    fetchLogs()

    // Set up realtime subscription for new errors
    const supabase = createClient()
    const channel = supabase
      .channel(`agent-user-logs-${agentId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "agents",
          table: "agent_user_logs",
          filter: `agent_id=eq.${agentId}`,
        },
        (payload) => {
          // Map database column names (snake_case) to TypeScript interface (camelCase)
          const rawError = payload.new as any
          const newError: AgentErrorInfo = {
            id: rawError.id,
            agentId: rawError.agent_id,
            level: rawError.level,
            data: rawError.data,
            createdAt: new Date(rawError.created_at),
          }

          // Check if the new error matches the current filters
          if (selectedLevels.length > 0 && selectedLevels.length < 4) {
            if (!selectedLevels.includes(newError.level as "error" | "warn" | "info" | "other")) {
              return
            }
          }

          // Check if it matches the search query
          if (searchQuery) {
            const searchLower = searchQuery.toLowerCase()
            const message = newError.data?.message?.toLowerCase() || ""
            const context = JSON.stringify(newError.data).toLowerCase()
            if (!message.includes(searchLower) && !context.includes(searchLower)) {
              return
            }
          }

          // Prepend the new error to the logs array
          setLogs((prev) => [newError, ...prev])

          // Increment error count if it's an error level
          if (newError.level === "error") {
            setErrorCount((prev) => prev + 1)
          }
        },
      )
      .subscribe()

    return () => {
      channel.unsubscribe()
    }
  }, [agentId, selectedLevels, searchQuery])

  const fetchLogs = async () => {
    setIsLoading(true)

    try {
      // Use the API endpoint to fetch logs
      const url = new URL("/api/errors", window.location.origin)
      url.searchParams.set("agentId", agentId)

      // Apply level filter
      if (selectedLevels.length > 0 && selectedLevels.length < 4) {
        url.searchParams.set("severity", selectedLevels.join(","))
      }

      const res = await fetch(url, {
        method: "GET",
      })

      if (!res.ok) {
        throw new Error("Failed to fetch logs")
      }

      const { data, error } = await res.json()

      if (error || !data) {
        console.error("Error fetching logs:", error || "No data")
        setLogs([])
      } else {
        // The API returns errors in the data.errors array
        const transformedLogs: AgentErrorInfo[] = data.errors || []

        // Apply search filter client-side if needed
        let filteredLogs = transformedLogs
        if (searchQuery) {
          const searchLower = searchQuery.toLowerCase()
          filteredLogs = transformedLogs.filter((log) => {
            const message = log.data?.message?.toLowerCase() || ""
            const context = JSON.stringify(log.data).toLowerCase()
            return message.includes(searchLower) || context.includes(searchLower)
          })
        }

        setLogs(filteredLogs)

        // Count errors for badge
        const errors = filteredLogs.filter((log) => log.level === "error")
        setErrorCount(errors.length)
      }
    } catch (err) {
      console.error("Error fetching logs:", err instanceof Error ? err.message : err)
      setLogs([])
    } finally {
      setIsLoading(false)
    }
  }

  // Logs are already filtered in fetchLogs
  const filteredLogs = logs

  if (isLoading) {
    return (
      <div className="bg-background-elevated rounded-lg border p-4 sm:p-6">
        {showAgentHeader && (
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold sm:text-lg">
              {agentName}
              {errorCount > 0 && (
                <span className="bg-destructive/10 text-destructive rounded-full px-2 py-0.5 text-xs font-medium">
                  {errorCount} errors
                </span>
              )}
            </h3>
          </div>
        )}
        <div className="flex items-center justify-center py-8 sm:py-12">
          <AnimatedLogoOutline className="h-16 w-16 sm:h-20 sm:w-20" strokeWidth="8px" />
        </div>
      </div>
    )
  }

  return (
    <div className="bg-background-elevated rounded-lg border">
      {showAgentHeader && (
        <div className="border-b px-4 py-3 sm:px-6 sm:py-4">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold sm:text-lg">
            {agentName}
            {errorCount > 0 && (
              <span className="bg-destructive/10 text-destructive flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
                <AlertTriangle className="size-3" />
                {errorCount} {errorCount === 1 ? "error" : "errors"}
              </span>
            )}
          </h3>
        </div>
      )}

      <div className="p-4 sm:p-6">
        {filteredLogs.length > 0 ? (
          <div className="flex flex-col gap-3 sm:gap-4">
            {filteredLogs.map((log) => (
              <ErrorItem key={log.id} error={log} />
            ))}
          </div>
        ) : (
          <NoLogsMessage hasActiveFilters={selectedLevels.length < 4 || searchQuery.length > 0} />
        )}
      </div>
    </div>
  )
}

const NoLogsMessage = ({ hasActiveFilters }: { hasActiveFilters: boolean }) => {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-3 py-8 sm:gap-4 sm:py-12">
      {hasActiveFilters ? (
        <>
          <FilterIcon className="text-muted-foreground size-10 sm:size-12" />
          <div className="text-center">
            <p className="text-muted-foreground mb-1 text-base sm:text-lg">
              No logs match your filters
            </p>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Try adjusting your filters to see more logs.
            </p>
          </div>
        </>
      ) : (
        <>
          <CheckCircleIcon className="text-muted-foreground size-10 sm:size-12" />
          <div className="text-center">
            <p className="text-muted-foreground mb-1 text-base sm:text-lg">No logs found</p>
            <p className="text-muted-foreground text-xs sm:text-sm">
              Your agent has no logs recorded yet.
            </p>
          </div>
        </>
      )}
    </div>
  )
}
