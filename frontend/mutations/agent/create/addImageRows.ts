"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, imageUploadsTable, agentsTable, InferSelectModel } from "@squib/db"

export async function addImageRows(
  imageRows: { name: string; path: string; size: number }[],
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

    const insertedRows = (await db
      .insert(imageUploadsTable)
      .values(
        imageRows.map((image) => ({
          name: image.name,
          path: image.path,
          size: image.size,
          agentId: foundAgent.id,
        })),
      )
      .returning({
        id: imageUploadsTable.id,
        name: imageUploadsTable.name,
        path: imageUploadsTable.path,
        size: imageUploadsTable.size,
      })) as {
      id: string
      name: string
      path: string
      signedUrl?: string | undefined
      size: number
    }[]

    return { data: insertedRows, error: null }
  } catch (error) {
    console.error("Error adding image rows:", error)
    return { data: null, error: "Error adding image rows" }
  }
}
