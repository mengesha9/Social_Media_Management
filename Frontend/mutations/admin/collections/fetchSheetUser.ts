"use server"

import { getUserPendingAccess } from "@/mutations/admin/collections/getUserPendingAccess"
import { CollectionSlug } from "@/types/collection"
import {
  agentsTable,
  charactersTable,
  db,
  onboardingProcessTable,
  usersTable,
} from "@squib/db"
import { eq, InferSelectModel } from "drizzle-orm"

// Define the return types for each sheet type
type UserSheetData = {
  user: InferSelectModel<typeof usersTable>
}

type CharacterSheetData = {
  character: InferSelectModel<typeof charactersTable>
}

type AgentSheetData = {
  agent: InferSelectModel<typeof agentsTable>
  user: InferSelectModel<typeof usersTable> | null
  character: InferSelectModel<typeof charactersTable> | null
}

type ProcessSheetData = {
  process: InferSelectModel<typeof onboardingProcessTable>
  user: InferSelectModel<typeof usersTable> | null
  pendingAccess: number | null
}

// Union type for all possible sheet data
type SheetDataResult =
  | UserSheetData
  | CharacterSheetData
  | AgentSheetData
  | ProcessSheetData

// Function overloads for type safety
export async function fetchSheetUser(
  id: string,
  sheetType: "user-collection"
): Promise<{ data: UserSheetData | null; error: string | null }>

export async function fetchSheetUser(
  id: string,
  sheetType: "character-collection"
): Promise<{ data: CharacterSheetData | null; error: string | null }>

export async function fetchSheetUser(
  id: string,
  sheetType: "agent-collection"
): Promise<{ data: AgentSheetData | null; error: string | null }>

export async function fetchSheetUser(
  id: string,
  sheetType: "process-collection"
): Promise<{ data: ProcessSheetData | null; error: string | null }>

// Main implementation
export async function fetchSheetUser(
  id: string,
  sheetType: CollectionSlug
): Promise<{ data: SheetDataResult | null; error: string | null }> {
  try {
    switch (sheetType) {
      case "user-collection": {
        const user = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, id),
        })

        if (!user) {
          return { data: null, error: "User not found" }
        }

        return { data: { user }, error: null }
      }

      case "character-collection": {
        const character = await db.query.charactersTable.findFirst({
          where: eq(charactersTable.id, id),
        })

        if (!character) {
          return { data: null, error: "Character not found" }
        }

        return { data: { character }, error: null }
      }

      case "agent-collection": {
        const agent = await db.query.agentsTable.findFirst({
          where: eq(agentsTable.id, id),
        })

        if (!agent) {
          return { data: null, error: "Agent not found" }
        }

        // Fetch related user and character data
        const [user, character] = await Promise.all([
          db.query.usersTable.findFirst({
            where: eq(usersTable.id, agent.userId),
          }),
          db.query.charactersTable.findFirst({
            where: eq(charactersTable.id, agent.characterId),
          }),
        ])

        return {
          data: {
            agent,
            user: user || null,
            character: character || null,
          },
          error: null,
        }
      }

      case "process-collection": {
        const process = await db.query.onboardingProcessTable.findFirst({
          where: eq(onboardingProcessTable.id, id),
        })

        if (!process) {
          return { data: null, error: "Process not found" }
        }

        // Fetch related user data
        const user = await db.query.usersTable.findFirst({
          where: eq(usersTable.id, process.userId),
        })

        if (!user) {
          return { data: null, error: "User associated with process not found" }
        }

        // Fetch pending access data
        const { data: pendingAccess, error: pendingAccessError } =
          await getUserPendingAccess(user.id)

        if (pendingAccessError) {
          console.warn("Failed to fetch pending access:", pendingAccessError)
        }

        return {
          data: {
            process,
            user,
            pendingAccess: pendingAccess ?? null,
          },
          error: null,
        }
      }

      default: {
        // This should never happen with proper TypeScript usage
        return { data: null, error: `Unsupported sheet type: ${sheetType}` }
      }
    }
  } catch (error) {
    console.error(`Error fetching ${sheetType} sheet:`, error)
    return {
      data: null,
      error: `Failed to fetch ${sheetType.replace("-collection", "")} sheet`,
    }
  }
}
