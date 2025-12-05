"use server"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { researchReferencesSchema } from "@/schemas/onboarding/research-schemas"
import {
  agentsTable,
  db,
  eq,
  InferSelectModel,
  onboardingTable,
  type BusinessFile,
} from "@squib/db"
import { z } from "zod"
import { partiallyRegenerateCharacter } from "./partiallyRegenerateCharacter"

type ReferencesInput = z.infer<typeof researchReferencesSchema>

const isImageFile = (fileName: string): boolean => {
  const extension = fileName.toLowerCase().split(".").pop() || ""
  return ["png", "jpg", "jpeg", "gif"].includes(extension)
}

export default async function updateReferences(data: ReferencesInput, agentId: string) {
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
    const validationResult = researchReferencesSchema.safeParse(data)
    if (!validationResult.success) {
      return { error: "Invalid data provided" }
    }

    // Transform reference files to ensure they have the isImage property
    const transformedReferenceFiles: BusinessFile[] = validationResult.data.referenceFiles.map(
      (file) => {
        if (file instanceof File) {
          return {
            name: file.name,
            path: "", // This will be set after upload
            size: file.size,
            isImage: isImageFile(file.name),
          }
        } else {
          return {
            name: file.name,
            path: file.path,
            size: file.size,
            isImage:
              "isImage" in file && typeof file.isImage === "boolean"
                ? file.isImage
                : isImageFile(file.name),
          }
        }
      },
    )

    // Update onboarding table with references information
    await db
      .update(onboardingTable)
      .set({
        mainTwitterAccount: validationResult.data.mainTwitterAccount,
        otherTwitterAccounts: validationResult.data.otherTwitterAccounts,
        websites: validationResult.data.websites,
        referenceFiles: transformedReferenceFiles,
        linkedinUrl: validationResult.data.linkedinUrl,
        additionalReferencesInfo: validationResult.data.additionalReferencesInfo,
        // LinkedIn-specific fields
        linkedinInfluencers: validationResult.data.linkedinInfluencers,
        peopleToEmulate: validationResult.data.peopleToEmulate,
        competitors: validationResult.data.competitors,
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.agentId, agentId))

    // Trigger PARTIAL character regeneration in background
    // Only regenerates affected properties (knowledge, system) - much faster!
    const regenResult = await partiallyRegenerateCharacter(agentId, ["knowledge"])
    if (regenResult.error) {
      console.error("Failed to trigger partial regeneration:", regenResult.error)
    }

    return { error: null, regenerating: !regenResult.error }
  } catch (error) {
    console.error("Error updating references:", error)
    return { error: "Could not update references" }
  }
}
