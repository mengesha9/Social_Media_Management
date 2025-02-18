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

export type Template = {
  id: string
  name: string
  character?: CharacterData
  createdAt: Date
  updatedAt: Date
  description: string
  type: string
  category: CategoryType
  isHot: boolean
}

export type Category = {
  label: CategoryType
  icon: React.ElementType
}
