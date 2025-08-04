"use server"

import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { AGENT_GENERATE_DOCUMENT_SUMMARY_URL } from "@/constants/api"

export async function triggerDocumentSummary(uploadedDocumentIds: string[]) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("Error getting user:", userError)
      return { data: null, error: "User not found" }
    }

    const response = await fetchWithAuthServer(AGENT_GENERATE_DOCUMENT_SUMMARY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userId: user.id,
        uploadedDocuments: uploadedDocumentIds,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Error triggering document summary:", errorText)
      return { data: null, error: "Failed to trigger document summary" }
    }
    return { data: true, error: null }
  } catch (error) {
    console.error("Error triggering document summary:", error)
    return { data: null, error: "Failed to trigger document summary" }
  }
}

export async function triggerDocumentParsing(documentIds: string[]) {
  try {
    console.log(`[TRIGGER PARSING] Starting parsing for ${documentIds.length} documents:`, documentIds)
    
    // Import and call the server action directly (no HTTP call needed)
    const { parseDocumentServer } = await import("./parseDocumentServer")
    
    // Parse each document directly
    const parsePromises = documentIds.map(async (documentId) => {
      try {
        console.log(`[TRIGGER PARSING] Parsing document directly: ${documentId}`)
        const result = await parseDocumentServer(documentId)
        
        if (result.success) {
          console.log(`[TRIGGER PARSING] Successfully parsed ${documentId}:`, result)
        } else {
          console.error(`[TRIGGER PARSING] Failed to parse document ${documentId}:`, result.error)
        }
        
        return result
      } catch (error) {
        console.error(`[TRIGGER PARSING] Error parsing document ${documentId}:`, error)
        return { success: false, error: error instanceof Error ? error.message : "Unknown error" }
      }
    })

    const results = await Promise.all(parsePromises)
    const successCount = results.filter(r => r.success).length
    const errorCount = results.filter(r => !r.success).length
    
    console.log(`[TRIGGER PARSING] Completed parsing: ${successCount} success, ${errorCount} errors`)
    return { error: errorCount > 0 ? `${errorCount} documents failed to parse` : null }
  } catch (error) {
    console.error("[TRIGGER PARSING] Error triggering document parsing:", error)
    return { error: error instanceof Error ? error.message : "Unknown error" }
  }
}