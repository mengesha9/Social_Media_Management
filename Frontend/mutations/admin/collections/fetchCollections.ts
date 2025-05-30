"use server"

import {
  AgentCollectionItem,
  CharacterCollectionItem,
  ProcessCollectionItem,
  UserCollectionItem,
} from "@/types/collection"
import { db } from "@squib/db"

export const fetchCollections = async (): Promise<{
  data: {
    users: UserCollectionItem[]
    processes: ProcessCollectionItem[]
    characters: CharacterCollectionItem[]
    agents: AgentCollectionItem[]
  }
  error: string | null
}> => {
  try {
    const [users, processes, characters, agents] = await Promise.all([
      db.query.usersTable.findMany(),
      db.query.processTable.findMany({
        with: {
          agent: true,
          business: true,
          user: true,
        },
      }),
      db.query.charactersTable.findMany({
        with: {
          user: true,
        },
      }),
      db.query.elizaAgentTable.findMany(),
    ])

    console.log("characters: ", characters)

    return {
      data: {
        users,
        processes: processes as ProcessCollectionItem[],
        characters: characters as CharacterCollectionItem[],
        agents,
      },
      error: null,
    }
  } catch (error) {
    console.error("Error fetching collections:", error)
    return {
      data: { users: [], processes: [], characters: [], agents: [] },
      error: "Failed to fetch collections",
    }
  }
}
