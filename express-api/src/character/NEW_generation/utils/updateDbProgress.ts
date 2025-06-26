import {
  db,
  eq,
  GenerationStepData,
  onboardingTable,
  RefinementProgressObject,
} from "@squib/db"

export default async function updateDbProgress(
  progressObject: GenerationStepData | RefinementProgressObject,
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
