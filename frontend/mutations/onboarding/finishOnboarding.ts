"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { configBehaviorSchema } from "@/schemas/onboarding/config-schemas"
import {
  charactersTable,
  db,
  agentsTable,
  eq,
  credentialsTable,
  agentSettingsTable,
  TwitterAgentSettings,
  and,
} from "@squib/db"

export async function finishOnboarding(behaviorConfig: {}) {
  try {
    const validateBehaviorConfig = configBehaviorSchema.safeParse(behaviorConfig)
    if (!validateBehaviorConfig.success) {
      console.error(`[finishOnboarding.ts] Invalid config state: `, validateBehaviorConfig.error)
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

    const [newCredential] = await db
      .insert(credentialsTable)
      .values({
        data: {
          client: "twitter",
          username: user.onboarding.twitterCredentials.username,
          email: user.onboarding.twitterCredentials.email,
          password: user.onboarding.twitterCredentials.password,
        },
        client: "twitter",
      })
      .returning()

    if (!newCredential) {
      return { error: "[finishOnboarding.ts] Failed to create credential" }
    }

    // Find the existing agent for this user and character
    const existingAgent = await db.query.agentsTable.findFirst({
      where: and(eq(agentsTable.userId, user.id), eq(agentsTable.characterId, character.id)),
    })

    if (!existingAgent) {
      return { error: "[finishOnboarding.ts] Agent not found for user and character" }
    }

    // Update the existing agent with the credentials
    await db
      .update(agentsTable)
      .set({
        credentialsId: newCredential.id,
      })
      .where(eq(agentsTable.id, existingAgent.id))

    await db.insert(agentSettingsTable).values({
      agentId: existingAgent.id,
      settings: {
        client: "twitter",
        postBehavior: validateBehaviorConfig.data.postBehavior,
        replyBehavior: validateBehaviorConfig.data.replyBehavior,
        repostBehavior: validateBehaviorConfig.data.repostBehavior,
        quoteBehavior: validateBehaviorConfig.data.quoteBehavior,
        likeBehavior: validateBehaviorConfig.data.likeBehavior,
        maxPostsPerWeek: validateBehaviorConfig.data.postFrequency,
        maxRepliesPerWeek: validateBehaviorConfig.data.replyFrequency,
        maxRepostsPerWeek: validateBehaviorConfig.data.repostFrequency,
        maxQuotesPerWeek: validateBehaviorConfig.data.quoteFrequency,
        maxLikesPerWeek: validateBehaviorConfig.data.likeFrequency,
        timelines: [
          {
            name: "home",
            enabled: true,
          },
          {
            name: "following",
            enabled: true,
          },
        ],
      } as TwitterAgentSettings,
    })

    const { error: updateError } = await supabase.auth.updateUser({
      data: {
        pending_access: 4,
      },
    })
    if (updateError) {
      console.error(`[finishOnboarding.ts] Failed to update user: `, updateError)
      return { error: "Failed to update user" }
    }
    return { error: null }
  } catch (error) {
    console.error(`[finishOnboarding.ts] Failed to finish onboarding: `, error)
    return { error: "Failed to finish onboarding" }
  }
}
