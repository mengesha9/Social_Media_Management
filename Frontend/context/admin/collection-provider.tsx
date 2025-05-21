"use client"

import { agentsTable, charactersTable, usersTable } from "@squib/db"
import { InferSelectModel } from "drizzle-orm"
import { createContext, ReactNode, useContext, useState } from "react"
import { onboardingProcessTable } from "../../../packages/db/src/schema/user/user-schema"

export type CollectionSlug =
  | "user-collection"
  | "character-collection"
  | "agent-collection"
  | "processing-collection"

export type ProcessingStepSlug =
  | "processing"
  | "review-1"
  | "review-2"
  | "dashboard"

export type CollectionState = {
  "user-collection": UserCollectionItem[] | null
  "character-collection": CharacterCollectionItem[] | null
  "agent-collection": AgentCollectionItem[] | null
  "processing-collection": OnboardingProcessItem[] | null
}

interface CollectionContextType {
  activeCollection: CollectionSlug
  setActiveCollection: (activeCollection: CollectionSlug) => void
  collections: CollectionState
  setCollections: (collections: CollectionState) => void
  userSheet: UserCollectionItem | null
  setUserSheet: (userSheet: UserCollectionItem | null) => void
  processingStep: Record<ProcessingStepSlug, boolean>
  setProcessingStep: (
    processingStep: Record<ProcessingStepSlug, boolean>
  ) => void
  processSheet: OnboardingProcessItem | null
  setProcessSheet: (processSheet: OnboardingProcessItem | null) => void
  characterSheet: CharacterCollectionItem | null
  setCharacterSheet: (characterSheet: CharacterCollectionItem | null) => void
  agentSheet: AgentCollectionItem | null
  setAgentSheet: (agentSheet: AgentCollectionItem | null) => void
}

const CollectionContext = createContext<CollectionContextType>(
  {} as CollectionContextType
)

export type OnboardingProcessItem = InferSelectModel<
  typeof onboardingProcessTable
>

export type CharacterCollectionItem = InferSelectModel<typeof charactersTable>
export type AgentCollectionItem = InferSelectModel<typeof agentsTable>
export type UserCollectionItem = InferSelectModel<typeof usersTable>

export const CollectionProvider = ({ children }: { children: ReactNode }) => {
  const [activeCollection, setActiveCollection] =
    useState<CollectionSlug>("user-collection")

  const [userSheet, setUserSheet] = useState<UserCollectionItem | null>(null)
  const [characterSheet, setCharacterSheet] =
    useState<CharacterCollectionItem | null>(null)
  const [agentSheet, setAgentSheet] = useState<AgentCollectionItem | null>(null)
  const [processSheet, setProcessSheet] =
    useState<OnboardingProcessItem | null>(null)

  const [collections, setCollections] = useState<CollectionState>({
    "user-collection": null,
    "character-collection": null,
    "agent-collection": null,
    "processing-collection": null,
  })
  
  const [processingStep, setProcessingStep] = useState<
    Record<ProcessingStepSlug, boolean>
  >({
    processing: false,
    "review-1": false,
    "review-2": false,
    dashboard: false,
  })

  return (
    <CollectionContext.Provider
      value={{
        activeCollection,
        setActiveCollection,
        collections,
        setCollections,
        userSheet,
        setUserSheet,
        processingStep,
        setProcessingStep,
        processSheet,
        setProcessSheet,
        characterSheet,
        setCharacterSheet,
        agentSheet,
        setAgentSheet,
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
