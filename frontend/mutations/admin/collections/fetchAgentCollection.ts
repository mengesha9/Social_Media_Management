import { AgentCollectionItem } from "@/types/collection"
import { db } from "@squib/db"

export const fetchAgentCollection = async (): Promise<{
  data: AgentCollectionItem[]
  error: string | null
}> => {
  try {
    const data = await db.query.elizaAgentTable.findMany()

    return { data, error: null }
  } catch (error) {
    console.error("Error fetching agent collection:", error)
    return { data: [], error: "Failed to fetch agent collection" }
  }
}
