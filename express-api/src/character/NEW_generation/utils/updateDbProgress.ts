import { db, eq, GenerationStepData, onboardingTable } from "@squib/db"

export default async function updateDbProgress(
  progressObject: GenerationStepData,
  onboardingId: string
) {
  try {
    await db
      .update(onboardingTable)
      .set({ generationStepData: progressObject })
      .where(eq(onboardingTable.id, onboardingId))
  } catch (error) {
    console.error("Failed to update database progress:", error)
  }
}
