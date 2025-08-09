"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, documentUploadsTable, agentsTable, InferSelectModel } from "@squib/db"

export async function addDocumentRows(
  documentRows: { name: string; path: string; size: number; mimeType: string }[],
  agentId: string,
) {
  try {
    const { data: user, error: userError } = await getUserInfo({ withAgents: true })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    const foundAgent = user.agents.find((agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId)
    if (!foundAgent) {
      return { data: null, error: "Agent not found" }
    }

    const insertedRows = await db
      .insert(documentUploadsTable)
      .values(
        documentRows.map((document) => ({
          name: document.name,
          path: document.path,
          size: document.size,
          mimeType: document.mimeType,
          agentId: foundAgent.id,
        })),
      )
      .returning()

    return { data: insertedRows, error: null }
  } catch (error) {
    console.error("Error adding document rows:", error)
    return { data: null, error: "Error adding document rows" }
  }
}