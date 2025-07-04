"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { configBehaviorSchema } from "@/schemas/onboarding/config-schemas"
import { charactersTable, db, elizaAgentTable, eq } from "@squib/db"
import z from "zod"

export async function finishOnboarding(behaviorConfig: {}) {
  try {
    const validateBehaviorConfig =
      configBehaviorSchema.safeParse(behaviorConfig)
    if (!validateBehaviorConfig.success) {
      console.error(
        `[finishOnboarding.ts] Invalid config state: `,
        validateBehaviorConfig.error
      )
      return { error: "[finishOnboarding.ts] Invalid config state" }
    }

    const { data: user, error: userError } = await getUserInfo({
      withOnboarding: true,
    })
    if (userError || !user) {
      console.error(userError)
      return { error: "[finishOnboarding.ts] User not found" }
    }
    if (!user.onboarding) {
      console.error("User not onboarded")
      return { error: "[finishOnboarding.ts] User not onboarded" }
    }
    if (!user.onboarding.characterId) {
      console.error("[finishOnboarding.ts] Character not created")
      return { error: "Character not created" }
    }
    const supabase = await createClient()

    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, user.onboarding.characterId),
    })
    if (!character) {
      return { error: "[finishOnboarding.ts] Character not found" }
    }
    if (!user.onboarding.twitterCredentials) {
      return { error: "[finishOnboarding.ts] Twitter credentials not found" }
    }

    await db.insert(elizaAgentTable).values({
      userId: user.id,

      name: character.name,
      username: user.onboarding.twitterCredentials.username,

      system: character.system,
      bio: character.bio,
      lore: character.lore,
      adjectives: character.adjectives,
      knowledge: character.knowledge,
      postExamples: character.postExamples,
      messageExamples: character.messageExamples,
      topics: character.topics,
      style: character.style,

      plugins: [
        "@elizaos/plugin-openai",
        "@elizaos/plugin-bootstrap",
        "@elizaos/plugin-sql",
        "@elizaos/plugin-twitter",
      ],

      settings: {
        model: "gpt-4o-mini",
        TWITTER_USERNAME: user.onboarding.twitterCredentials.username,
        TWITTER_PASSWORD: user.onboarding.twitterCredentials.password,
        TWITTER_EMAIL: user.onboarding.twitterCredentials.email,

        POST_LENGTH_CONSTRAINTS: {
          min: user.onboarding.typicalPostLength[0] * 4,
          max: user.onboarding.typicalPostLength[1] * 4,
        },
        REPLY_LENGTH_CONSTRAINTS: {
          min: user.onboarding.typicalReplyLength[0] * 4,
          max: user.onboarding.typicalReplyLength[1] * 4,
        },

        MAX_QUOTES_PER_DAY: validateBehaviorConfig.data.quoteFrequency,
        MAX_LIKES_PER_DAY: validateBehaviorConfig.data.likeFrequency,
        MAX_REPOSTS_PER_DAY: validateBehaviorConfig.data.repostFrequency,
        MAX_REPLIES_PER_DAY: validateBehaviorConfig.data.replyFrequency,
        MAX_POSTS_PER_DAY: validateBehaviorConfig.data.postFrequency,

        QUOTE_BEHAVIOR: validateBehaviorConfig.data.quoteBehavior,
        POST_BEHAVIOR: validateBehaviorConfig.data.postBehavior,
        LIKE_BEHAVIOR: validateBehaviorConfig.data.likeBehavior,
        REPOST_BEHAVIOR: validateBehaviorConfig.data.repostBehavior,
        REPLY_BEHAVIOR: validateBehaviorConfig.data.replyBehavior,
      },
    })
    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        pending_access: 4,
      },
    })
    if (updateError) {
      console.error(
        `[finishOnboarding.ts] Failed to update user: `,
        updateError
      )
      return { error: "Failed to update user" }
    }
    return { error: null }
  } catch (error) {
    console.error(`[finishOnboarding.ts] Failed to finish onboarding: `, error)
    return { error: "Failed to finish onboarding" }
  }
}
