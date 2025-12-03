"use client"

import { CALENDAR_EXPORT_CSV_URL, CALENDAR_EXPORT_PDF_URL } from "@/constants/api"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

type ExportCalendarParams = {
  agentId: string
  startDate?: Date
  endDate?: Date
  platform?: string
}

/**
 * Export calendar entries as CSV
 * Triggers browser download automatically
 */
export async function exportCalendarCSV(params: ExportCalendarParams): Promise<void> {
  if (!params.agentId) {
    throw new Error("Agent ID is required for export")
  }

  const searchParams = new URLSearchParams({
    agentId: params.agentId,
  })

  if (params.startDate) {
    searchParams.set("startDate", params.startDate.toISOString())
  }

  if (params.endDate) {
    searchParams.set("endDate", params.endDate.toISOString())
  }

  if (params.platform) {
    searchParams.set("platform", params.platform)
  }

  const response = await fetchWithAuthClient(
    `${CALENDAR_EXPORT_CSV_URL}?${searchParams.toString()}`,
    {
      method: "GET",
    },
  )

  if (!response.ok) {
    // Try to get error message from JSON response
    const contentType = response.headers.get("content-type")
    let errorMessage = "Failed to export calendar to CSV"

    if (contentType?.includes("application/json")) {
      const error = await response.json().catch(() => ({}))
      errorMessage = error?.error || errorMessage
    } else {
      const text = await response.text().catch(() => "")
      if (text) errorMessage = text
    }

    throw new Error(errorMessage)
  }

  // Get the blob and trigger download
  const blob = await response.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `calendar-export-${new Date().toISOString().split("T")[0]}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

/**
 * Export calendar entries as PDF
 * Note: Backend may return 501 if jspdf is not available
 */
export async function exportCalendarPDF(params: ExportCalendarParams): Promise<void> {
  if (!params.agentId) {
    throw new Error("Agent ID is required for export")
  }

  const searchParams = new URLSearchParams({
    agentId: params.agentId,
  })

  if (params.startDate) {
    searchParams.set("startDate", params.startDate.toISOString())
  }

  if (params.endDate) {
    searchParams.set("endDate", params.endDate.toISOString())
  }

  if (params.platform) {
    searchParams.set("platform", params.platform)
  }

  const response = await fetchWithAuthClient(
    `${CALENDAR_EXPORT_PDF_URL}?${searchParams.toString()}`,
    {
      method: "GET",
    },
  )

  if (!response.ok) {
    // Try to get error message from JSON response
    const contentType = response.headers.get("content-type")
    let errorMessage = "Failed to export calendar to PDF"

    if (contentType?.includes("application/json")) {
      const error = await response.json().catch(() => ({}))
      errorMessage = error?.error || errorMessage
    } else {
      const text = await response.text().catch(() => "")
      if (text) errorMessage = text
    }

    throw new Error(errorMessage)
  }

  // Get the blob and trigger download
  const blob = await response.blob()
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `calendar-export-${new Date().toISOString().split("T")[0]}.pdf`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}
