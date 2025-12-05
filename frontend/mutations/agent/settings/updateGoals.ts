"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { researchGoalsSchema } from "@/schemas/onboarding/research-schemas"
import { agentsTable, db, eq, InferSelectModel, onboardingTable } from "@squib/db"
import { z } from "zod"
import { partiallyRegenerateCharacter } from "./partiallyRegenerateCharacter"

type GoalsInput = z.infer<typeof researchGoalsSchema>

export default async function updateGoals(data: GoalsInput, agentId: string) {
  try {
    const { data: user, error } = await getUserInfo({ withAgents: true })
    if (error || !user) {
      return { error: "Could not get user info" }
    }

    const agent = user.agents.find(
      (agent: InferSelectModel<typeof agentsTable>) => agent.id === agentId,
    )
    if (!agent) {
      return { error: "Agent not found" }
    }

    // Validate input
    const validationResult = researchGoalsSchema.safeParse(data)
    if (!validationResult.success) {
      return { error: "Invalid data provided" }
    }

    // Update onboarding table with goals information
    await db
      .update(onboardingTable)
      .set({
        overallGoals: validationResult.data.overallGoals as (
          | "brand awareness"
          | "sales"
          | "funnel"
          | "account growth"
        )[],
        audienceTarget: validationResult.data.audienceTarget,
        targetFunnel: validationResult.data.targetFunnel,
        accountGrowthGoals: validationResult.data.accountGrowthGoals,
        productDescription: validationResult.data.productDescription,
        productValueProposition: validationResult.data.productValueProposition,
        brandAwarenessFeatures: validationResult.data.brandAwarenessFeatures,
        additionalGoals: validationResult.data.additionalGoals,
        thoughtLeadershipFocus: validationResult.data.thoughtLeadershipFocus,
        professionalObjectives: validationResult.data.professionalObjectives,
        contentStrategy: validationResult.data.contentStrategy,
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.agentId, agentId))

    // Trigger PARTIAL character regeneration in background
    // Only regenerates affected properties (topics, system) - much faster!
    const regenResult = await partiallyRegenerateCharacter(agentId, ["goals"])
    if (regenResult.error) {
      console.error("Failed to trigger partial regeneration:", regenResult.error)
    }

    return { error: null, regenerating: !regenResult.error }
  } catch (error) {
    console.error("Error updating goals:", error)
    return { error: "Could not update goals" }
  }
}
