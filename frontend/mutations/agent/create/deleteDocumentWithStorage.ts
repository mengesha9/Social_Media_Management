"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import validateAgentAccess from "@/lib/utils/validateAgentAccess"
import { and, arrayContains, db, documentUploadsTable, eq, memoriesTable } from "@squib/db"

export async function deleteDocumentWithStorage(documentId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgencyRole: true })
    if (userError || !user) {
      return { error: "User not found" }
    }

    // First get the document record to get the paths
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      return { error: "Document not found" }
    }

    if (!document.agentId) {
      return { error: "Document has no associated agent" }
    }

    // Validate agency access - requires admin role to modify knowledge
    const hasAccess = await validateAgentAccess(document.agentId, user.id, "admin")
    if (!hasAccess) {
      return { error: "Unauthorized: You do not have permission to modify this agent's knowledge" }
    }

    const supabase = await createClient()

    // Delete files from storage
    const filesToDelete = [document.path]
    if (document.parsedPath) {
      filesToDelete.push(document.parsedPath)
    }

    const { error: storageError } = await supabase.storage
      .from("agent-create-files")
      .remove(filesToDelete)

    if (storageError) {
      // Continue with database deletion even if storage deletion fails
    }

    // Delete associated memories before deleting the document
    // Generate the source tag that would have been used for this document
    const sourceTag = `source:${document.name.toLowerCase().replace(/\s+/g, "_")}`

    try {
      // Delete memories that have the source tag for this document
      const deletedMemories = await db
        .delete(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, document.agentId!),
            eq(memoriesTable.action, "knowledge"),
            eq(memoriesTable.platform, "document"),
            arrayContains(memoriesTable.tags, [sourceTag]),
          ),
        )
        .returning({ id: memoriesTable.id })
    } catch (memoryError) {
      // Continue with document deletion even if memory cleanup fails
    }

    // Delete the database record
    await db.delete(documentUploadsTable).where(eq(documentUploadsTable.id, documentId))

    return { error: null }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Unknown error" }
  }
}
