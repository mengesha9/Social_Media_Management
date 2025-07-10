"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { configBehaviorSchema } from "@/schemas/onboarding/config-schemas"
import { charactersTable, db, agentsTable, eq } from "@squib/db"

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

    await db.insert(agentsTable).values({
      userId: user.id,
      characterId: character.id,
      name: character.name,
      client: "twitter",
      status: "stopped",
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
