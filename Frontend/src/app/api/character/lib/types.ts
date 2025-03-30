/**
 * Core type definitions for the character system
 */

export interface CharacterData {
  id?: string
  name: string
  plugins: string[]
  clients: string[]
  modelProvider: string
  settings: {
    secrets: Record<string, string | number | boolean>
    voice: {
      model: string
    }
  }
  system: string
  bio: string[]
  lore: string[]
  messageExamples: string[]
  postExamples: string[]
  adjectives: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
    post: string[]
  }
}

export interface Post {
  content: string
  tone: string
  purpose: string
  styleTechniques: string[]
}

export interface PostFeedback {
  post: Post
  metadata: string[]
  feedback: string
}

export interface FormData {
  background: {
    linkedIn: string
  }
  profile: {
    name: string
    bio: string[]
    system: string
    lore: string[]
    postExamples: string[]
  }
  voice: {
    adjectives: string[]
    topics: string[]
    style: string[]
  }
  advance: {
    model: string
  }
}

export interface CharacterEvaluation {
  acceptedPosts: Post[]
  rejectedPosts: Post[]
  improvements: PostFeedback[]
}
