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

export type Template = InferSelectModel<typeof templatesTable> & {
  character: InferSelectModel<typeof charactersTable>
}

export type Category = {
  label: CategoryType
  icon: React.ElementType
}
