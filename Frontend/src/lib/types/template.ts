import { TemplateType } from "@/lib/enums/template"

export type CategoryType = "Industry" | "People"

export interface CharacterData {
  Lore: string[]
  Adjectives: string[]
  Bio: string[]
  Clients: string[]
  Knowledge: string[]
  LinkedIn: string
  Name: string
  Topics: string[]
  Style: {
    All: string[]
    Chat: string[]
    Post: string[]
  }
  System: string
  MessageExamples: string[]
  PostExamples: string[]
  Website: string
}

export interface ProfileData {
  Data: {
    name: string
  }
}

export type Template = {
  id: string
  name: string
  type: TemplateType
  description: string
  users: number
  details: {
    content: {
      type: "text" | "image" | "video"
      header: string
      text: string
    }[]
  }
  category: CategoryType
  character?: {
    Data: CharacterData
    ProfileData: ProfileData
  }
  hotTemplate?: boolean
}

export type Category = {
  label: CategoryType
  icon: React.ElementType
}
