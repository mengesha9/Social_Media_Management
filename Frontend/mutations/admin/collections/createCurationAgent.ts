"use server"

import { db } from "@squib/db"
import { charactersTable } from "@squib/db/src/schema/character/character-schema"
import { elizaAgentTable } from "@squib/db/src/schema/eliza/eliza-schema"
import { InferSelectModel } from "drizzle-orm"

type Character = InferSelectModel<typeof charactersTable>
type ElizaAgentPlugin =
  | "@elizaos/plugin-openai"
  | "@elizaos/plugin-bootstrap"
  | "@elizaos/plugin-sql"
  | "@elizaos/plugin-twitter"

interface CreateCurationAgentParams {
  characterData: Character
  userId?: string | null
}

export async function createCurationAgent({
  characterData,
  userId = null,
}: CreateCurationAgentParams): Promise<{
  success: boolean
  agentId?: string
  error?: string
}> {
  try {
    // Map character data to agent fields
    const agentData = {
      name: characterData.name,
      username: characterData.username,
      system: characterData.system,
      bio: characterData.bio,
      messageExamples: characterData.messageExamples,
      postExamples: characterData.postExamples,
      topics: characterData.topics,
      adjectives: characterData.adjectives,
      knowledge: characterData.knowledge.map(item => ({ path: item, shared: false })),
      style: characterData.style,
      userId: userId || characterData.userId,
      enabled: false,
      plugins: ["@elizaos/plugin-openai", "@elizaos/plugin-bootstrap", "@elizaos/plugin-twitter"] as ElizaAgentPlugin[],
      settings: {
        model: "gpt-4",
        TWITTER_USERNAME: characterData.credentials?.twitter?.username || "",
        TWITTER_PASSWORD: characterData.credentials?.twitter?.password || "",
        TWITTER_EMAIL: characterData.credentials?.twitter?.email || "",
        TWITTER_POST_INTERVAL_MIN: 3600,
        TWITTER_POST_INTERVAL_MAX: 7200,
        MAX_POSTS_PER_DAY: 5,
        MAX_QUOTES_PER_DAY: 10,
        MAX_LIKES_PER_DAY: 50,
        MAX_REPOSTS_PER_DAY: 20,
        MAX_REPLIES_PER_DAY: 100,
        POST_BEHAVIOR: "auto" as const,
        QUOTE_BEHAVIOR: "auto" as const,
        LIKE_BEHAVIOR: "auto" as const,
        REPOST_BEHAVIOR: "auto" as const,
        REPLY_BEHAVIOR: "auto" as const,
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    // Insert the new agent
    const [newAgent] = await db
      .insert(elizaAgentTable)
      .values(agentData)
      .returning({ id: elizaAgentTable.id })

    return { 
      success: true, 
      agentId: newAgent.id 
    }
  } catch (error) {
    console.error("Failed to create agent from character data:", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}
