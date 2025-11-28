"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { DownloadIcon, FileTextIcon, FileBarChartIcon, Loader2 } from "lucide-react"
import { exportCalendarCSV, exportCalendarPDF } from "@/fetches/calendar-export"
import { toast } from "@/utils/toast"
import { format, startOfMonth, endOfMonth, addDays, startOfDay, endOfDay } from "date-fns"

interface CalendarExportButtonProps {
  agentId?: string
  platform?: string
  currentDate: Date
  viewMode: "week" | "month"
}

export default function CalendarExportButton({
  agentId,
  platform,
  currentDate,
  viewMode,
}: CalendarExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false)
  const [exportType, setExportType] = useState<"csv" | "pdf" | null>(null)

  // Export ALL scheduled actions - no date range limit
  // This ensures all scheduled actions across multiple weeks/months are exported
  const getDateRange = () => {
    // Don't pass date filters - export everything
    // Backend will handle fetching all scheduled actions
    return {
      startDate: undefined,
      endDate: undefined,
    }
  }

  const handleExport = async (type: "csv" | "pdf") => {
    if (!agentId) {
      toast({
        title: "Export failed",
        description: "Agent ID is required",
        variant: "destructive",
      })
      return
    }

    setIsExporting(true)
    setExportType(type)

    try {
      const { startDate, endDate } = getDateRange()

      if (type === "csv") {
        await exportCalendarCSV({
          agentId,
          startDate,
          endDate,
          platform,
        })
        toast({
          title: "Export successful",
          description: `All scheduled actions exported to CSV`,
        })
      } else {
        await exportCalendarPDF({
          agentId,
          startDate,
          endDate,
          platform,
        })
        toast({
          title: "Export successful",
          description: `All scheduled actions exported to PDF`,
        })
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to export calendar"
      
      // Check if it's the PDF disabled error
      if (errorMessage.includes("jspdf") || errorMessage.includes("501")) {
        toast({
          title: "PDF export unavailable",
          description: "PDF export is currently disabled. Please use CSV export instead.",
          variant: "destructive",
        })
      } else {
        toast({
          title: "Export failed",
          description: errorMessage,
          variant: "destructive",
        })
      }
    } finally {
      setIsExporting(false)
      setExportType(null)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={isExporting || !agentId}
          className="gap-2"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <DownloadIcon className="h-4 w-4" />
              Export
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => handleExport("csv")}
          disabled={isExporting}
          className="gap-2"
        >
          <FileBarChartIcon className="h-4 w-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => handleExport("pdf")}
          disabled={isExporting}
          className="gap-2"
        >
          <FileTextIcon className="h-4 w-4" />
          Export as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

