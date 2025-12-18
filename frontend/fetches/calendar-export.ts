"use client"

import { trpc } from "@/lib/trpc/client"

type ExportCalendarParams = {
  agentId: string
  startDate?: Date
  endDate?: Date
  platform?: string
}

/**
 * Helper function to convert base64 to blob and trigger download
 */
function downloadBase64File(base64Data: string, filename: string, contentType: string): void {
  // Convert base64 to binary string
  const binaryString = atob(base64Data)
  const bytes = new Uint8Array(binaryString.length)
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i)
  }

  // Create blob and trigger download
  const blob = new Blob([bytes], { type: contentType })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.URL.revokeObjectURL(url)
}

/**
 * Export calendar entries as CSV
 * Triggers browser download automatically
 */
export async function exportCalendarCSV(params: ExportCalendarParams): Promise<void> {
  if (!params.agentId) {
    throw new Error("Agent ID is required for export")
  }

  const result = await trpc.calendar.exportCsv.query({
    agentId: params.agentId,
    startDate: params.startDate?.toISOString(),
    endDate: params.endDate?.toISOString(),
    platform: params.platform as "twitter" | "linkedin" | "reddit" | undefined,
  })

  downloadBase64File(result.data, result.filename, result.contentType)
}

/**
 * Export calendar entries as PDF
 * Note: Backend may return NOT_IMPLEMENTED if jspdf is not available
 */
export async function exportCalendarPDF(params: ExportCalendarParams): Promise<void> {
  if (!params.agentId) {
    throw new Error("Agent ID is required for export")
  }

  const result = await trpc.calendar.exportPdf.query({
    agentId: params.agentId,
    startDate: params.startDate?.toISOString(),
    endDate: params.endDate?.toISOString(),
    platform: params.platform as "twitter" | "linkedin" | "reddit" | undefined,
  })

  downloadBase64File(result.data, result.filename, result.contentType)
}
