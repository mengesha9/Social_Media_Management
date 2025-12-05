import { db, documentUploadsTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const { documentId, canUse } = await req.json()

    if (!documentId || typeof canUse !== "boolean") {
      return NextResponse.json({ error: "Missing documentId or canUse" }, { status: 400 })
    }

    // Update the document's canUse status
    await db
      .update(documentUploadsTable)
      .set({
        canUse,
        updated_at: new Date(),
      })
      .where(eq(documentUploadsTable.id, documentId))

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("Error updating document canUse status", {
      error,
      endpoint: "/api/agent/document/toggle-can-use",
      method: "POST",
    })
    return NextResponse.json({ error: "Failed to update document status" }, { status: 500 })
  }
}
