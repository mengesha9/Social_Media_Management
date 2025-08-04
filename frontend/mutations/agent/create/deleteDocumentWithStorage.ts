"use server"

import { createClient } from "@/lib/supabase/server"
import { documentUploadsTable, memoriesTable, db, eq, and, arrayContains } from "@squib/db"

export async function deleteDocumentWithStorage(documentId: string) {
  try {
    // First get the document record to get the paths
    const document = await db.query.documentUploadsTable.findFirst({
      where: eq(documentUploadsTable.id, documentId),
    })

    if (!document) {
      return { error: "Document not found" }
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
      console.error("Error deleting document from storage:", storageError)
      // Continue with database deletion even if storage deletion fails
    }

    // Delete associated memories before deleting the document
    // Generate the source tag that would have been used for this document
    const sourceTag = `source:${document.name.toLowerCase().replace(/\s+/g, '_')}`
    
    try {
      // Delete memories that have the source tag for this document
      const deletedMemories = await db
        .delete(memoriesTable)
        .where(
          and(
            eq(memoriesTable.agentId, document.agentId!),
            eq(memoriesTable.action, "knowledge"),
            eq(memoriesTable.platform, "document"),
            arrayContains(memoriesTable.tags, [sourceTag])
          )
        )
        .returning({ id: memoriesTable.id })

      console.log(`Deleted ${deletedMemories.length} document memories for "${document.name}"`)
    } catch (memoryError) {
      console.error("Error deleting document memories:", memoryError)
      // Continue with document deletion even if memory cleanup fails
    }

    // Delete the database record
    await db.delete(documentUploadsTable).where(eq(documentUploadsTable.id, documentId))

    return { error: null }
  } catch (error) {
    console.error("Error deleting document:", error)
    return { error: error instanceof Error ? error.message : "Unknown error" }
  }
}