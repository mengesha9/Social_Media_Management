"use server"

import { CREATE_NEW_CHARACTER_URL } from "@/constants/api"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { researchFullSchema } from "@/schemas/onboarding/research-schemas"
import { agentsTable, db, eq } from "@squib/db"
import { z } from "zod"

export async function startTrainingNewCharacter(
  formData: z.infer<typeof researchFullSchema>,
  agentId: string,
) {
  try {
    const parsed = researchFullSchema.safeParse(formData)
    if (!parsed.success) {
      return { data: null, error: parsed.error.message }
    }
    const { data: user, error: userError } = await getUserInfo({
      withOnboarding: true,
    })
    if (userError || !user) {
      return { data: null, error: "User not found" }
    }
    if (
      user.onboarding.length > 0 &&
      user.onboarding.some(
        (onboarding) => onboarding.agentId === agentId && onboarding.generationStatus === "running",
      )
    ) {
      return { data: null, error: "You already have a character being trained" }
    }

    await db
      .update(agentsTable)
      .set({
        name: `${parsed.data.name}`,
      })
      .where(eq(agentsTable.id, agentId))

    // now we are going to kick off the refinement job
    const createCharacterResponse = await fetchWithAuthServer(CREATE_NEW_CHARACTER_URL, {
      method: "POST",
      body: JSON.stringify({
        userId: user.id,
        formValues: parsed.data,
        agentId: agentId,
      }),
    })

    if (!createCharacterResponse.ok) {
      const error = await createCharacterResponse.json()
      return { data: null, error: error.error }
    }

    return { data: true, error: null }
  } catch (error) {
    console.error(error)
    return { data: null, error: "Failed to start training new character" }
  }
}
