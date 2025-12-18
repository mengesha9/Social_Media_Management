import { Router } from "express"

const router = Router()

// DEPRECATED: All calendar routes migrated to tRPC (see express-api/src/trpc/routers/calendar-router.ts)
// All routes below are commented out as they are now handled by tRPC

// GET /calendar/entries?agentId=xxx&startDate=xxx&endDate=xxx&platform=xxx&type=xxx&status=xxx
// router.get("/entries", async (req, res) => {
/* eslint-disable */
/* const {
    agentId,
    startDate,
    endDate,
    platform,
    type,
    status,
    limit: limitQuery,
    offset: offsetQuery,
    includeCount,
  } = req.query

  if (!agentId) {
    return res.status(400).json({ error: "agentId is required" })
  }

  try {
    const conditions: SQL<unknown>[] = [eq(actionsTable.agentId, String(agentId))]
    const limitNumber = Number(limitQuery ?? "500")
    const offsetNumber = Number(offsetQuery ?? "0")
    const limit = Number.isFinite(limitNumber) ? Math.min(Math.max(limitNumber, 1), 1000) : 500
    const offset = Number.isFinite(offsetNumber) ? Math.max(offsetNumber, 0) : 0
    const shouldIncludeCount = String(includeCount ?? "false") === "true"

    if (startDate) {
      const start = new Date(String(startDate))
      if (!isNaN(start.getTime())) {
        conditions.push(
          or(
            and(isNotNull(actionsTable.postAt), gte(actionsTable.postAt, start)),
            and(isNull(actionsTable.postAt), gte(actionsTable.createdAt, start)),
          ) as SQL<unknown>,
        )
      }
    }

    if (endDate) {
      const end = new Date(String(endDate))
      if (!isNaN(end.getTime())) {
        // Include actions up to end of day
        end.setHours(23, 59, 59, 999)
        conditions.push(
          or(
            and(isNotNull(actionsTable.postAt), lte(actionsTable.postAt, end)),
            and(isNull(actionsTable.postAt), lte(actionsTable.createdAt, end)),
          ) as SQL<unknown>,
        )
      }
    }

    if (platform) {
      const platformValue = String(platform).toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    if (type) {
      const types = String(type)
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
      if (types.length > 0) {
        conditions.push(inArray(actionsTable.type, types as any))
      }
    }

    if (status) {
      const statuses = String(status)
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      if (statuses.length > 0) {
        conditions.push(inArray(actionsTable.status, statuses as any))
      }
    }

    // IMPORTANT: Filter "Actions to Schedule" to exclude auto-scheduled actions
    // - Agent-generated pending: status="pending", postAt=null (should appear in "Actions to Schedule")
    // - Auto-scheduled pending: status="pending", postAt=set (should NOT appear in "Actions to Schedule")
    // - When fetching "pending" status WITHOUT date range, exclude actions with postAt set
    //   This is the "Actions to Schedule" use case - only show unscheduled pending actions
    if (status && !startDate && !endDate) {
      const statuses = String(status)
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      // If fetching "pending" status without date range (Actions to Schedule), exclude auto-scheduled
      if (statuses.includes("pending") && statuses.length === 1) {
        conditions.push(isNull(actionsTable.postAt))
      }
    }

    // For calendar view: if fetching "scheduled" or "pending" with date range,
    // only show actions that have a postAt timestamp (assigned to time slots)
    // This ensures auto-scheduled "pending" actions with postAt appear in calendar
    if (startDate && endDate && status) {
      const statuses = String(status)
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
      // If fetching scheduled/pending actions for calendar with date range, require postAt
      if (statuses.some((s) => s === "scheduled" || s === "pending")) {
        conditions.push(isNotNull(actionsTable.postAt))
      }
    }

    const filteredConditions = conditions.filter(Boolean) as SQL<unknown>[]
    const whereClause = and(...filteredConditions)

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
      .where(whereClause)
      .orderBy(asc(actionsTable.postAt), desc(actionsTable.createdAt))
      .limit(limit)
      .offset(offset)

    let totalCount: number | undefined
    if (shouldIncludeCount) {
      const countResult = await db.select({ value: count() }).from(actionsTable).where(whereClause)
      totalCount = Number(countResult[0]?.value ?? 0)
    }

    const entries = actionRows.map((row) => ({
      ...row.action,
      classification: row.classification ?? undefined,
    }))

    res.json({ data: entries, count: entries.length, totalCount })
  } catch (error) {
    logger.error("Error fetching calendar entries", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to fetch calendar entries" })
  }
  }) */
/* eslint-enable */

// PUT /calendar/entries/:id - Edit/reschedule an entry
// router.put("/entries/:id", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params
  const { postAt, status, data } = req.body

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  try {
    const updateData: Partial<InferSelectModel<typeof actionsTable>> = {
      updatedAt: new Date(),
    }

    if (postAt !== undefined) {
      if (postAt === null) {
        updateData.postAt = null
      } else {
        const scheduledDate = new Date(postAt)
        if (!isNaN(scheduledDate.getTime())) {
          updateData.postAt = scheduledDate
        }
      }
    }

    if (status) {
      const validStatuses = ["rejected", "pending", "scheduled", "approved", "failed", "flagged"]
      if (validStatuses.includes(status)) {
        updateData.status = status as any
      }
    }

    if (data !== undefined) {
      updateData.data = data
    }

    const [updated] = await db
      .update(actionsTable)
      .set(updateData)
      .where(eq(actionsTable.id, id))
      .returning()

    if (!updated) {
      return res.status(404).json({ error: "Action not found" })
    }

    logger.info("Calendar entry updated", {
      actionId: id,
      updates: Object.keys(updateData),
    })

    res.json({ data: updated, message: "Entry updated successfully" })
  } catch (error) {
    logger.error("Error updating calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to update calendar entry" })
  }
  }) */
/* eslint-enable */

// DELETE /calendar/entries/:id - Delete an entry
// router.delete("/entries/:id", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  try {
    const [deleted] = await db.delete(actionsTable).where(eq(actionsTable.id, id)).returning()

    if (!deleted) {
      return res.status(404).json({ error: "Action not found" })
    }

    logger.info("Calendar entry deleted", { actionId: id })

    res.json({ message: "Entry deleted successfully" })
  } catch (error) {
    logger.error("Error deleting calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to delete calendar entry" })
  }
  }) */
/* eslint-enable */

// POST /calendar/entries/:id/generate - Generate content for a placeholder action
// router.post("/entries/:id/generate", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  try {
    // Get the action
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      return res.status(404).json({ error: "Action not found" })
    }

    // Check if it's a placeholder
    const actionData = action.data as any
    if (!isPlaceholderAction(actionData)) {
      return res.status(400).json({ error: "Action is not a placeholder. Content already exists." })
    }

    // Get agent info to pass to sigma-engine
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, action.agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    const platform = action.client as AgentClient
    const subreddit = platform === "reddit" ? "auto" : undefined

    logger.info("Generating content for placeholder action", {
      actionId: id,
      agentId: action.agentId,
      platform,
    })

    // Call sigma-engine to generate content
    const result = await callSigmaCreatePost(action.agentId, platform, id, subreddit)

    if (!result.success) {
      logger.error("Failed to trigger post generation", {
        actionId: id,
        error: result.error,
      })
      return res.status(500).json({
        error: result.error || "Failed to trigger post generation",
      })
    }

    logger.info("Post generation triggered successfully", { actionId: id })

    // Return immediately - sigma-engine will update the action asynchronously
    res.json({
      message: "Post generation started",
      actionId: id,
    })
  } catch (error) {
    logger.error("Error generating content for placeholder", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to generate content" })
  }
  }) */
/* eslint-enable */

// POST /calendar/clear - Clear scheduled entries for an agent
// router.post("/clear", async (req, res) => {
/* eslint-disable */
/* const { agentId, platform, startDate, endDate } = req.body

  if (!agentId) {
    return res.status(400).json({ error: "agentId is required" })
  }

  try {
    // Build conditions to find scheduled actions to clear from actions table
    // IMPORTANT: Only delete "scheduled" status actions, NOT "pending"
    // - Auto-scheduling creates actions with status="pending" + postAt (awaiting approval)
    // - Manual scheduling from UI sets status="scheduled" + postAt (approved and scheduled)
    // - Pending actions with postAt might be from other sources, so we preserve them
    // - Only "scheduled" status actions are safe to delete as they're from auto-scheduling or manual scheduling
    const conditions: SQL<unknown>[] = [
      eq(actionsTable.agentId, agentId),
      // ONLY clear "scheduled" status actions - these are approved and scheduled
      // Do NOT delete "pending" actions as they may come from other sources
      eq(actionsTable.status, "scheduled"),
      // Must have a postAt timestamp (scheduled for calendar)
      isNotNull(actionsTable.postAt),
      // Only clear future scheduled actions (not past)
      gte(actionsTable.postAt, new Date()),
    ]

    if (platform) {
      const platformValue = String(platform).toLowerCase() as AgentClient
      if (agentClientEnum.enumValues.includes(platformValue)) {
        conditions.push(eq(actionsTable.client, platformValue))
      }
    }

    if (startDate) {
      const start = new Date(startDate)
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt, start))
      }
    }

    if (endDate) {
      const end = new Date(endDate)
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt, end))
      }
    }

    const filteredConditions = conditions.filter(Boolean) as SQL<unknown>[]
    const whereClause = and(...filteredConditions)

    // First, get all action IDs that will be deleted to clean up related data
    const actionsToDelete = await db
      .select({ id: actionsTable.id })
      .from(actionsTable)
      .where(whereClause)

    let deletedCount = 0

    if (actionsToDelete.length > 0) {
      const actionIds = actionsToDelete.map((a) => a.id)

      // Delete related action classifications first (to avoid foreign key constraints)
      // Note: actionClassificationsTable has onDelete: cascade, but we delete explicitly for safety
      if (actionIds.length > 0) {
        await db
          .delete(actionClassificationsTable)
          .where(inArray(actionClassificationsTable.actionId, actionIds))
      }

      // Then delete the actions from the actions table
      // This permanently removes scheduled actions from the database
      const deletedActions = await db
        .delete(actionsTable)
        .where(whereClause)
        .returning({ id: actionsTable.id })

      deletedCount = deletedActions.length
    }

    logger.info("Calendar cleared - deleted scheduled actions from actions table", {
      agentId,
      platform,
      deletedCount,
      actionIds: actionsToDelete.map((r) => r.id).slice(0, 10), // Log first 10 IDs for debugging
    })

    res.json({
      message: "Calendar cleared successfully",
      clearedCount: deletedCount,
    })
  } catch (error) {
    logger.error("Error clearing calendar", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to clear calendar" })
  }
  }) */
/* eslint-enable */

// POST /calendar/entries/:id/approve - Approve an entry (pending → approved)
// router.post("/entries/:id/approve", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  try {
    const [action] = await db.select().from(actionsTable).where(eq(actionsTable.id, id)).limit(1)

    if (!action) {
      return res.status(404).json({ error: "Action not found" })
    }

    if (action.status !== "pending") {
      return res
        .status(400)
        .json({ error: `Action is not pending (current status: ${action.status})` })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "approved",
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry approved", { actionId: id })

    res.json({ data: updated, message: "Entry approved successfully" })
  } catch (error) {
    logger.error("Error approving calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to approve calendar entry" })
  }
  }) */
/* eslint-enable */

// POST /calendar/entries/:id/reject - Reject an entry (pending → rejected)
// router.post("/entries/:id/reject", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params
  const { reason } = req.body

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  try {
    const [action] = await db.select().from(actionsTable).where(eq(actionsTable.id, id)).limit(1)

    if (!action) {
      return res.status(404).json({ error: "Action not found" })
    }

    if (action.status !== "pending") {
      return res
        .status(400)
        .json({ error: `Action is not pending (current status: ${action.status})` })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "rejected",
        rejectionReason: reason || null,
        postAt: null,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry rejected", { actionId: id, reason })

    res.json({ data: updated, message: "Entry rejected successfully" })
  } catch (error) {
    logger.error("Error rejecting calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to reject calendar entry" })
  }
  }) */
/* eslint-enable */

// POST /calendar/entries/:id/schedule - Schedule an approved entry (approved → scheduled)
// router.post("/entries/:id/schedule", async (req, res) => {
/* eslint-disable */
/* const { id } = req.params
  const { postAt } = req.body

  if (!id) {
    return res.status(400).json({ error: "Action ID is required" })
  }

  if (!postAt) {
    return res.status(400).json({ error: "postAt is required" })
  }

  try {
    const scheduledDate = new Date(postAt)
    if (isNaN(scheduledDate.getTime())) {
      return res.status(400).json({ error: "Invalid postAt date" })
    }

    const [action] = await db.select().from(actionsTable).where(eq(actionsTable.id, id)).limit(1)

    if (!action) {
      return res.status(404).json({ error: "Action not found" })
    }

    if (action.status !== "approved" && action.status !== "pending") {
      return res
        .status(400)
        .json({ error: `Action must be approved or pending (current status: ${action.status})` })
    }

    const [updated] = await db
      .update(actionsTable)
      .set({
        status: "scheduled",
        postAt: scheduledDate,
        updatedAt: new Date(),
      })
      .where(eq(actionsTable.id, id))
      .returning()

    logger.info("Calendar entry scheduled", { actionId: id, postAt: scheduledDate })

    res.json({ data: updated, message: "Entry scheduled successfully" })
  } catch (error) {
    logger.error("Error scheduling calendar entry", {
      id,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to schedule calendar entry" })
  }
  }) */
/* eslint-enable */

// GET /calendar/export/csv?agentId=xxx&startDate=xxx&endDate=xxx&platform=xxx
// router.get("/export/csv", async (req, res) => {
/* eslint-disable */
/* const { agentId, startDate, endDate, platform } = req.query

  if (!agentId) {
    return res.status(400).json({ error: "agentId is required" })
  }

  try {
    const conditions = [eq(actionsTable.agentId, String(agentId))]

    // Date filters are optional - if not provided, export all scheduled actions
    if (startDate) {
      const start = new Date(String(startDate))
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt ?? actionsTable.createdAt, start))
      }
    }

    if (endDate) {
      const end = new Date(String(endDate))
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt ?? actionsTable.createdAt, end))
      }
    }

    // Only export actions that have a postAt (scheduled actions)
    // This ensures we only export actions that are actually scheduled
    conditions.push(isNotNull(actionsTable.postAt))

    if (platform) {
      const platformValue = String(platform).toLowerCase() as AgentClient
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
    // No limit() - export all matching records

    // Helper function to format dates in readable format
    const formatDate = (date: Date | null | undefined): string => {
      if (!date) return ""
      try {
        const d = new Date(date)
        if (isNaN(d.getTime())) return ""

        // Format: "Nov 22, 2025 7:39 AM"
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
      const action = row.action
      const classification = row.classification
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
      // Only include note if it's not a placeholder action and note doesn't contain placeholder text
      if (data?.note && !data?.placeholder) {
        const note = String(data.note)
        // Skip any placeholder-related notes - keep empty if it's a placeholder note
        const isPlaceholderNote =
          note.includes("Auto-schedule") ||
          note.includes("placeholder") ||
          note.includes("target to be discovered") ||
          note.includes("Auto-scheduled engagement")

        if (!isPlaceholderNote && note.trim()) {
          tag = note
        }
      }

      csvRows.push([
        action.client,
        action.type,
        action.status,
        formatDate(action.postAt),
        formatDate(action.createdAt),
        classification?.postType || "",
        classification?.intent || "",
        classification?.contentTheme || "",
        tag.replace(/"/g, '""'), // Escape quotes for CSV
        content.replace(/"/g, '""'), // Escape quotes for CSV
      ])
    }

    const csv = csvRows.map((row) => row.map((cell) => `"${String(cell)}"`).join(",")).join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename="calendar-export-${Date.now()}.csv"`)
    res.send(csv)
  } catch (error) {
    logger.error("Error exporting calendar to CSV", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to export calendar to CSV" })
  }
  }) */
/* eslint-enable */

// GET /calendar/export/pdf?agentId=xxx&startDate=xxx&endDate=xxx&platform=xxx
// router.get("/export/pdf", async (req, res) => {
/* eslint-disable */
/* const { agentId, startDate, endDate, platform } = req.query

  if (!agentId) {
    return res.status(400).json({ error: "agentId is required" })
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
      return res.status(501).json({
        error:
          "PDF export requires jspdf and jspdf-autotable packages. Please install them: pnpm add jspdf jspdf-autotable",
      })
    }

    const conditions = [eq(actionsTable.agentId, String(agentId))]

    // Date filters are optional - if not provided, export all scheduled actions
    if (startDate) {
      const start = new Date(String(startDate))
      if (!isNaN(start.getTime())) {
        conditions.push(gte(actionsTable.postAt ?? actionsTable.createdAt, start))
      }
    }

    if (endDate) {
      const end = new Date(String(endDate))
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999)
        conditions.push(lte(actionsTable.postAt ?? actionsTable.createdAt, end))
      }
    }

    if (platform) {
      const platformValue = String(platform).toLowerCase() as AgentClient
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

    // Helper function to format dates in readable format
    const formatDate = (date: Date | null | undefined): string => {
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

    // Prepare data for PDF table
    const tableData = actionRows.map((row) => {
      const action = row.action
      const classification = row.classification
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

      return [
        action.client,
        action.type,
        action.status,
        formatDate(action.postAt),
        formatDate(action.createdAt),
        classification?.postType || "",
        classification?.intent || "",
        classification?.contentTheme || "",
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
    doc.text(`Exported: ${formatDate(exportDate)}`, 14, 22)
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

    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `attachment; filename="calendar-export-${Date.now()}.pdf"`)
    res.send(pdfBuffer)
  } catch (error) {
    logger.error("Error exporting calendar to PDF", {
      agentId,
      error: error instanceof Error ? error.message : error,
    })
    res.status(500).json({ error: "Failed to export calendar to PDF" })
  }
  }) */
// })
/* eslint-enable */

export default router
