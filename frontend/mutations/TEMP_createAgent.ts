"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { charactersTable, db, elizaAgentTable, eq } from "@squib/db"

export const TEMP_createAgent = async () => {
  const { data: user, error } = await getUserInfo({ withOnboarding: true })
  if (error || !user) {
    return {
      error: error || "User not found",
    }
  }

  const character = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, user.id),
  })

  if (!character) {
    return {
      error: "Character not found",
    }
  }

  await db.insert(elizaAgentTable).values({
    name: character.name,
    userId: user.id,
    system: character.system,
    bio: character.bio,
    messageExamples: character.messageExamples,
    postExamples: character.postExamples,
    topics: character.topics,
    adjectives: character.adjectives,
    knowledge: character.knowledge,
    style: character.style,

    plugins: ["@elizaos/plugin-twitter"],

    settings: {
      model: "gpt-4o-mini",
      TWITTER_USERNAME: "dominic_clerici",
      TWITTER_PASSWORD: character,
      TWITTER_EMAIL: character.email,
    },
  })

  revalidatePath("/dashboard")
}
