"use server"

import {
  agentsTable,
  charactersTable,
  db,
  onboardingProcessTable,
  usersTable,
} from "@squib/db"
import { InferSelectModel } from "drizzle-orm"

type UserCollection = InferSelectModel<typeof usersTable>
type ProcessCollection = InferSelectModel<typeof onboardingProcessTable>
type CharacterCollection = InferSelectModel<typeof charactersTable>
type AgentCollection = InferSelectModel<typeof agentsTable>

export const fetchCollections = async (): Promise<{
  data: {
    users: UserCollection[]
    processes: ProcessCollection[]
    characters: CharacterCollection[]
    agents: AgentCollection[]
  }
  error: string | null
}> => {
  try {
    const [users, processes, characters, agents] = await Promise.all([
      db.query.usersTable.findMany(),
      db.query.onboardingProcessTable.findMany(),
      db.query.charactersTable.findMany(),
      db.query.agentsTable.findMany(),
    ])

    return { data: { users, processes, characters, agents }, error: null }
  } catch (error) {
    console.error("Error fetching collections:", error)
    return {
      data: { users: [], processes: [], characters: [], agents: [] },
      error: "Failed to fetch collections",
    }
  }
}
