"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import { db, eq, onboardingTable } from "@squib/db"
import { z } from "zod"

export async function startTrainingNewCharacter(
  formData: z.infer<typeof researchFullSchema>
) {
  try {
    const parsed = researchFullSchema.safeParse(formData)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }
    const { data: user, error: userError } = await getUserInfo({
      includeOnboarding: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }
    const typedCorrectly = {
      ...parsed.data,
      overallGoals: parsed.data.overallGoals as (
        | "brand awareness"
        | "sales"
        | "funnel"
        | "account growth"
      )[],
    }
    if (user.onboarding) {
      await db
        .update(onboardingTable)
        .set({
          ...typedCorrectly,
        })
        .where(eq(onboardingTable.userId, user.id))

      // we will have a diff refinement flow later for updates, but for now,
      // we do nothing here
      return { data: "123", error: null }
    } else {
      await db.insert(onboardingTable).values({
        ...typedCorrectly,
        userId: user.id,
      })
      // here we would kick off the refinement job and return the id to the browser
      // so that it can be tracked
      const id = "123"
      return { data: id, error: null }
    }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to start training new character" }
  }
}
