import { charactersTable } from "@/db/schema/character/character-schema"
import { templatesTable } from "@/db/schema/template/template-schema"
import { InferSelectModel } from "drizzle-orm"

export type CategoryType = "Industry" | "People"

export interface CharacterData {
  lore: string[]
  adjectives: string[]
  bio: string[]
  clients: string[]
  knowledge: string[]
  linkedin: string
  name: string
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
  system: string
  messageExamples: string[]
  postExamples: string[]
  website: string
}

export interface ProfileData {
  Data: {
    name: string
  }
}

export interface TemplateDetailContent {
  type: string
  header: string
  text: string
}

export interface TemplateDetails {
  content: TemplateDetailContent[]
}

// Modify the character to accept string (ID) or full object
type TemplateBase = Omit<
  InferSelectModel<typeof templatesTable>,
  "character"
> & {
  character: string | InferSelectModel<typeof charactersTable>
  users?: number
  details?: TemplateDetails
}

export type Template = TemplateBase

export type Category = {
  label: CategoryType
  icon: React.ElementType
}
