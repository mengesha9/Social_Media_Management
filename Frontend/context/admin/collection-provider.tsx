"use client"

import { agentsTable, charactersTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { createContext, ReactNode, useContext, useState } from "react"
import { onboardingProcessTable } from "../../../packages/db/src/schema/user/user-schema"

export type CollectionSlug =
  | "user-collection"
  | "character-collection"
  | "agent-collection"
  | "process-collection"

export type CollectionState = {
  "user-collection": UserCollectionItem[] | null
  "character-collection": CharacterCollectionItem[] | null
  "agent-collection": AgentCollectionItem[] | null
  "process-collection": ProcessCollectionItem[] | null
}

interface CollectionContextType {
  activeCollection: CollectionSlug
  setActiveCollection: (activeCollection: CollectionSlug) => void

  collections: CollectionState
  setCollections: (collections: CollectionState) => void

  openSheet: (sheet: CollectionSlug) => void
  closeSheet: () => void
  showSheet: boolean
  activeSheet: CollectionSlug | null

  userSheet: UserCollectionItem | null
  processSheet: ProcessCollectionItem | null
  characterSheet: CharacterCollectionItem | null
  agentSheet: AgentCollectionItem | null
  setUserSheet: (userSheet: UserCollectionItem | null) => void
  setProcessSheet: (processSheet: ProcessCollectionItem | null) => void
  setCharacterSheet: (characterSheet: CharacterCollectionItem | null) => void
  setAgentSheet: (agentSheet: AgentCollectionItem | null) => void

  selectedUserIds: string[]
  setSelectedUserIds: (selectedUserIds: string[]) => void
}

const CollectionContext = createContext<CollectionContextType>(
  {} as CollectionContextType
)

export type CharacterCollectionItem = InferSelectModel<typeof charactersTable>
export type AgentCollectionItem = InferSelectModel<typeof agentsTable>
export type UserCollectionItem = InferSelectModel<typeof usersTable>
export type ProcessCollectionItem = InferSelectModel<
  typeof onboardingProcessTable
>

export const CollectionProvider = ({ children }: { children: ReactNode }) => {
  // Collection Page Management
  const [activeCollection, setActiveCollection] =
    useState<CollectionSlug>("user-collection")

  // Collections Display Management
  const [collections, setCollections] = useState<CollectionState>({
    "user-collection": null,
    "character-collection": null,
    "agent-collection": null,
    "process-collection": null,
  })

  // Sheet Management
  const [showSheet, setShowSheet] = useState(false)
  const [activeSheet, setActiveSheet] = useState<CollectionSlug | null>(null)

  // Sheet Items
  const [userSheet, setUserSheet] = useState<UserCollectionItem | null>(null)
  const [agentSheet, setAgentSheet] = useState<AgentCollectionItem | null>(null)
  const [characterSheet, setCharacterSheet] =
    useState<CharacterCollectionItem | null>(null)
  const [processSheet, setProcessSheet] =
    useState<ProcessCollectionItem | null>(null)

  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])

  const openSheet = (sheetInfo: CollectionSlug) => {
    setActiveSheet(sheetInfo)
    setShowSheet(true)
  }

  const closeSheet = () => {
    setShowSheet(false)
    setActiveSheet(null)
    setUserSheet(null)
    setAgentSheet(null)
    setCharacterSheet(null)
    setProcessSheet(null)
  }

  return (
    <CollectionContext.Provider
      value={{
        activeCollection,
        setActiveCollection,

        collections,
        setCollections,

        openSheet,
        closeSheet,
        showSheet,
        activeSheet,

        userSheet,
        processSheet,
        characterSheet,
        agentSheet,
        setUserSheet,
        setProcessSheet,
        setCharacterSheet,
        setAgentSheet,

        selectedUserIds,
        setSelectedUserIds,
      }}
    >
      {children}
    </CollectionContext.Provider>
  )
}

export function useCollection() {
  const context = useContext(CollectionContext)
  if (!context) {
    throw new Error("useCollection must be used within a CollectionProvider")
  }
  return context
}
