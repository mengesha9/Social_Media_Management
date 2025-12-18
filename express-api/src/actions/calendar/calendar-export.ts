import {
  actionClassificationsTable,
  actionsTable,
  agentClientEnum,
  and,
  db,
  eq,
  gte,
  isNotNull,
  lte,
  type AgentClient,
} from "@squib/db"
import logger from "@squib/logger"
import { exportCalendarSchema } from "@squib/schemas"
import { TRPCContext } from "@squib/trpc"
import { TRPCError } from "@trpc/server"
import { asc, desc, SQL } from "drizzle-orm"
import z from "zod"
import validateAgentAccess from "../../utils/validateAgentAccess"

/**
 * Helper function to format dates in readable format for export
 */
function formatDateForExport(date: Date | null | undefined): string {
  if (!date) return ""
  try {
    const d = new Date(date)
    if (isNaN(d.getTime())) return ""

    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]
    const month = months[d.getMonth()]
    const day = d.getDate()
    const year = d.getFullYear()
    const hours = d.getHours()
    const minutes = d.getMinutes()
    const ampm = hours >= 12 ? "PM" : "AM"
    const displayHours = hours % 12 || 12
    const displayMinutes = minutes.toString().padStart(2, "0")

    return `${month} ${day}, ${year} ${displayHours}:${displayMinutes} ${ampm}`
  } catch {
    return ""
  }
}

/**
 * Helper function to extract content and tag from action data
 */
function extractActionContent(action: any, classification: any) {
  const data = action.data as any

  // Extract full content from data
  let content = ""
  if (data?.content?.text) {
    content = data.content.text
  } else if (data?.content && typeof data.content === "string") {
    content = data.content
  } else if (data?.text) {
    content = data.text
  }

  // Extract tag from action data - only show actual tags, not placeholder notes
  let tag = ""
  if (data?.note && !data?.placeholder) {
    const note = String(data.note)
    const isPlaceholderNote =
      note.includes("Auto-schedule") ||
      note.includes("placeholder") ||
      note.includes("target to be discovered") ||
      note.includes("Auto-scheduled engagement")

    if (!isPlaceholderNote && note.trim()) {
      tag = note
    }
  }

  return {
    content,
    tag,
    postType: classification?.postType || "",
    intent: classification?.intent || "",
    theme: classification?.contentTheme || "",
  }
}

export async function exportCalendarCSV(
  input: z.infer<typeof exportCalendarSchema>,
  ctx: TRPCContext,
) {
  const { agentId, startDate, endDate, platform } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to export calendar",
    })
  }

  // Validate that the user has access to this agent (viewer role sufficient for exporting/reading)
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to export calendar for this agent",
    })
  }

  try {
    const conditions: SQL<unknown>[] = [eq(actionsTable.agentId, agentId)]

    // Date filters are optional - if not provided, export all scheduled actions
    if (startDate) {
      const start = new Date(startDate)
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt ?? actionsTable.createdAt, start))
      }
    }

    if (endDate) {
      const end = new Date(endDate)
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt ?? actionsTable.createdAt, end))
      }
    }

    // Only export actions that have a postAt (scheduled actions)
    conditions.push(isNotNull(actionsTable.postAt))

    if (platform) {
      const platformValue = platform.toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    // Fetch ALL actions without limit to export complete calendar
    const actionRows = await db
      .select({
        action: actionsTable,
        classification: actionClassificationsTable,
      })
      .from(actionsTable)
      .leftJoin(
        actionClassificationsTable,
        eq(actionClassificationsTable.actionId, actionsTable.id),
      )
      .where(and(...conditions))
      .orderBy(asc(actionsTable.postAt), desc(actionsTable.createdAt))

    const csvRows = [
      [
        "Platform",
        "Type",
        "Status",
        "Scheduled At",
        "Created At",
        "Post Type",
        "Intent",
        "Theme",
        "Tag",
        "Content",
      ],
    ]

    for (const row of actionRows) {
      const { content, tag, postType, intent, theme } = extractActionContent(
        row.action,
        row.classification,
      )

      csvRows.push([
        row.action.client,
        row.action.type,
        row.action.status,
        formatDateForExport(row.action.postAt),
        formatDateForExport(row.action.createdAt),
        postType,
        intent,
        theme,
        tag.replace(/"/g, '""'), // Escape quotes for CSV
        content.replace(/"/g, '""'), // Escape quotes for CSV
      ])
    }

    const csv = csvRows.map((row) => row.map((cell) => `"${String(cell)}"`).join(",")).join("\n")

    // Convert to base64
    const csvBuffer = Buffer.from(csv, "utf-8")
    const base64 = csvBuffer.toString("base64")

    return {
      data: base64,
      filename: `calendar-export-${Date.now()}.csv`,
      contentType: "text/csv",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error exporting calendar to CSV", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to export calendar to CSV",
    })
  }
}

export async function exportCalendarPDF(
  input: z.infer<typeof exportCalendarSchema>,
  ctx: TRPCContext,
) {
  const { agentId, startDate, endDate, platform } = input

  if (!ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to export calendar",
    })
  }

  // Validate that the user has access to this agent (viewer role sufficient for exporting/reading)
  const canAccess = await validateAgentAccess(agentId, ctx.userId, "viewer")
  if (!canAccess) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You do not have permission to export calendar for this agent",
    })
  }

  try {
    // Check if jspdf is available
    let jsPDF: any
    let autoTable: any
    try {
      jsPDF = (await import("jspdf")).default
      autoTable = (await import("jspdf-autotable")).default
    } catch (importError) {
      logger.warn("PDF export endpoint called but jspdf is not available.", {
        error: importError instanceof Error ? importError.message : String(importError),
      })
      throw new TRPCError({
        code: "NOT_IMPLEMENTED",
        message:
          "PDF export requires jspdf and jspdf-autotable packages. Please install them: pnpm add jspdf jspdf-autotable",
      })
    }

    const conditions: SQL<unknown>[] = [eq(actionsTable.agentId, agentId)]

    // Date filters are optional - if not provided, export all scheduled actions
    if (startDate) {
      const start = new Date(startDate)
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt ?? actionsTable.createdAt, start))
      }
    }

    if (endDate) {
      const end = new Date(endDate)
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt ?? actionsTable.createdAt, end))
      }
    }

    if (platform) {
      const platformValue = platform.toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    // Only export actions that have a postAt (scheduled actions)
    conditions.push(isNotNull(actionsTable.postAt))

    // Fetch ALL actions without limit to export complete calendar
    const actionRows = await db
      .select({
        action: actionsTable,
        classification: actionClassificationsTable,
      })
      .from(actionsTable)
      .leftJoin(
        actionClassificationsTable,
        eq(actionClassificationsTable.actionId, actionsTable.id),
      )
      .where(and(...conditions))
      .orderBy(asc(actionsTable.postAt), desc(actionsTable.createdAt))

    // Prepare data for PDF table
    const tableData = actionRows.map((row) => {
      const { content, tag, postType, intent, theme } = extractActionContent(
        row.action,
        row.classification,
      )

      return [
        row.action.client,
        row.action.type,
        row.action.status,
        formatDateForExport(row.action.postAt),
        formatDateForExport(row.action.createdAt),
        postType,
        intent,
        theme,
        tag,
        content.substring(0, 200), // Limit content length for PDF readability
      ]
    })

    // Create PDF
    const doc = new jsPDF({ orientation: "landscape", unit: "mm" })

    // Add title
    doc.setFontSize(16)
    doc.text("Calendar Export", 14, 15)
    doc.setFontSize(10)
    const exportDate = new Date()
    doc.text(`Exported: ${formatDateForExport(exportDate)}`, 14, 22)
    doc.text(`Total Actions: ${tableData.length}`, 14, 27)

    // Add table
    autoTable(doc, {
      head: [
        [
          "Platform",
          "Type",
          "Status",
          "Scheduled At",
          "Created At",
          "Post Type",
          "Intent",
          "Theme",
          "Tag",
          "Content",
        ],
      ],
      body: tableData,
      startY: 35,
      styles: { fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [66, 139, 202], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 245, 245] },
      columnStyles: {
        0: { cellWidth: 20 }, // Platform
        1: { cellWidth: 20 }, // Type
        2: { cellWidth: 20 }, // Status
        3: { cellWidth: 30 }, // Scheduled At
        4: { cellWidth: 30 }, // Created At
        5: { cellWidth: 25 }, // Post Type
        6: { cellWidth: 25 }, // Intent
        7: { cellWidth: 25 }, // Theme
        8: { cellWidth: 25 }, // Tag
        9: { cellWidth: 80 }, // Content
      },
      margin: { top: 35 },
    })

    // Generate PDF as buffer
    const pdfOutput = doc.output("arraybuffer")
    const pdfBuffer = Buffer.from(pdfOutput)

    // Convert to base64
    const base64 = pdfBuffer.toString("base64")

    return {
      data: base64,
      filename: `calendar-export-${Date.now()}.pdf`,
      contentType: "application/pdf",
    }
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error
    }

    logger.error("Error exporting calendar to PDF", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: error instanceof Error ? error.message : "Failed to export calendar to PDF",
    })
  }
}
