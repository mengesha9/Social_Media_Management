import {
  agentsTable,
  charactersTable,
  onboardingProcessTable,
  usersTable,
} from "@squib/db"
import { InferSelectModel } from "drizzle-orm"

// Collection Items
export type CharacterCollectionItem = InferSelectModel<typeof charactersTable>
export type AgentCollectionItem = InferSelectModel<typeof agentsTable>
export type UserCollectionItem = InferSelectModel<typeof usersTable>
export type ProcessCollectionItem = InferSelectModel<
  typeof onboardingProcessTable
>

// Collection Slugs
export type CollectionSlug =
  | "user-collection"
  | "character-collection"
  | "agent-collection"
  | "process-collection"

// Collection State
export type CollectionState = {
  "user-collection": UserCollectionItem[] | null
  "character-collection": CharacterCollectionItem[] | null
  "agent-collection": AgentCollectionItem[] | null
  "process-collection": ProcessCollectionItem[] | null
}

// Collection Data
export type CollectionData = {
  isLoading: boolean
  activeCollection: CollectionSlug
  data: CollectionState
}

// Sheet Data
export type SheetData = {
  data:
    | UserCollectionItem
    | AgentCollectionItem
    | CharacterCollectionItem
    | ProcessCollectionItem
    | null
  open: boolean
  slug: CollectionSlug | null
}
