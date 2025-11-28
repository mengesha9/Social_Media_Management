"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, agentsTable, onboardingTable, eq, InferSelectModel } from "@squib/db"
import { researchBasicInformationSchema } from "@/schemas/onboarding/research-schemas"
import { z } from "zod"
import { partiallyRegenerateCharacter } from "./partiallyRegenerateCharacter"

type BasicInformationInput = z.infer<typeof researchBasicInformationSchema>

export default async function updateBasicInformation(
  data: BasicInformationInput,
  agentId: string
) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId
    )
    if (!agent) {
      return { error: "Agent not found" }
    }

    // Validate input
    const validationResult = researchBasicInformationSchema.safeParse(data)
    if (!validationResult.success) {
      return { error: "Invalid data provided" }
    }

    // Update onboarding table with basic information
    await db
      .update(onboardingTable)
      .set({
        personalOrBrand: validationResult.data.personalOrBrand as "personal" | "brand",
        name: validationResult.data.name,
        shortDescription: validationResult.data.shortDescription,
        background: validationResult.data.background,
        serviceDescription: validationResult.data.serviceDescription,
        location: validationResult.data.location,
        industry: validationResult.data.industry,
        professionalTitle: validationResult.data.professionalTitle,
        companyOrOrganization: validationResult.data.companyOrOrganization,
        yearsOfExperience: validationResult.data.yearsOfExperience,
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.agentId, agentId))

    // Also update the agent name in the agents table to keep them in sync
    await db
      .update(agentsTable)
      .set({
        name: validationResult.data.name,
      })
      .where(eq(agentsTable.id, agentId))

    // Trigger PARTIAL character regeneration in background
    // Only regenerates affected properties (bio, lore, topics, system) - much faster!
    // No scraping, no full regeneration (10-30 sec instead of 2-5 min)
    const regenResult = await partiallyRegenerateCharacter(agentId, ["basicInformation"])
    if (regenResult.error) {
      console.error("Failed to trigger partial regeneration:", regenResult.error)
      // We don't fail the settings update if regeneration fails
      // User's settings are still saved, they just need to manually regenerate
    }

    return { error: null, regenerating: !regenResult.error }
  } catch (error) {
    console.error("Error updating basic information:", error)
    return { error: "Could not update basic information" }
  }
}
