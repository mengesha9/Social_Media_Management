import {
  charactersTable,
  InferSelectModel,
  onboardingTable,
  db,
  eq,
  postFeedbackDisplayTable,
  agentsTable,
} from "@squib/db"
import callLLM from "@squib/llm"
import { z } from "zod"
import logger from "@squib/logger"
import { FeedbackProgressObject, ANTHROPIC_KEY } from ".."
import { OnboardingPostGenerationService } from "./OnboardingPostGenerationService"
import { FullAgent } from "../types/agent"
import { generateMBTI } from ".."

export type FeedbackRow = {
  id: string
  type: "post"
  post: string
  thought: string
  selectedAdjective: string
  topic: string
  isRejected: boolean
  feedback: string | null
}

// Schema for individual feedback action
const feedbackActionSchema = z.object({
  actions: z.array(
    z.object({
      type: z.enum(["add", "remove", "replace"]),
      field: z.enum([
        "bio",
        "lore",
        "postExamples",
        "topics",
        "adjectives",
        "style.all",
        "style.chat",
        "style.post",
        "system",
      ]),
      value: z.string().describe("The value to add, remove, or use as replacement"),
      replaceTarget: z.string().optional().describe("For replace actions, the value to replace"),
      reason: z.string().describe("Why this action addresses the feedback"),
    }),
  ),
  summary: z.string().describe("Brief summary of how these actions address the feedback"),
})

// Schema for applying all actions to character
const applyActionsSchema = z.object({
  bio: z.array(z.string()),
  lore: z.array(z.string()),
  postExamples: z.array(z.string()),
  topics: z.array(z.string()),
  adjectives: z.array(z.string()),
  style: z.object({
    all: z.array(z.string()),
    chat: z.array(z.string()),
    post: z.array(z.string()),
  }),
  system: z.string(),
  summary: z.string().describe("Overall summary of changes made"),
})

export default async function processOnboardingFeedback(
  feedbackData: FeedbackRow[],
  client: string,
  character: InferSelectModel<typeof charactersTable>,
  progressObject: FeedbackProgressObject,
  onboarding: InferSelectModel<typeof onboardingTable>,
  agentId: string,
) {
  try {
    // Filter only rejected posts with feedback
    const rejectedPosts = feedbackData.filter((row) => row.isRejected && row.feedback)

    if (rejectedPosts.length === 0) {
      logger.info("No rejected posts with feedback to process")
      return
    }

    // Step 1: Analyze each feedback item individually
    logger.info(`Analyzing ${rejectedPosts.length} feedback items individually`)

    const allActions: Array<{
      type: "add" | "remove" | "replace"
      field: string
      value: string
      replaceTarget?: string
      reason: string
    }> = []

    // Process each feedback item separately
    for (let i = 0; i < rejectedPosts.length; i++) {
      const rejectedPost = rejectedPosts[i]
      
      const feedbackPrompt = `You are analyzing specific user feedback to generate precise actions for modifying a character file.

Current Character File:
- Name: ${character.name}
- Bio: ${JSON.stringify(character.bio)}
- Lore: ${JSON.stringify(character.lore)}
- Post Examples: ${JSON.stringify(character.postExamples)}
- Topics: ${JSON.stringify(character.topics)}
- Adjectives: ${JSON.stringify(character.adjectives)}
- Style: ${JSON.stringify(character.style)}
- System: ${character.system || "No system prompt set"}

Rejected Post:
Content: "${rejectedPost.post}"
Topic: ${rejectedPost.topic}
Selected Adjective: ${rejectedPost.selectedAdjective}

User Feedback: "${rejectedPost.feedback}"

Based on this specific feedback, generate precise actions to modify the character file. Each action should:
1. Target a specific field in the character file
2. Be either "add" (add new item), "remove" (remove existing item), or "replace" (replace existing item)
3. Include the exact value to add/remove/replace
4. Explain why this action addresses the feedback

For example, if the user says "dont use any hashtags":
- Remove any postExamples that contain hashtags
- Add "Never use hashtags in posts" to style.post
- Remove any style guidelines that encourage hashtag use

Be specific and surgical with your actions. Only create actions that directly address this particular feedback.`

      const actionResult = await callLLM<z.infer<typeof feedbackActionSchema>>(feedbackPrompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "medium",
        maxTokens: 2000,
        temperature: 0.3,
        zodSchema: feedbackActionSchema,
      })

      if (actionResult && actionResult.actions) {
        allActions.push(...actionResult.actions)
      }

      // Update progress
      const progressPercent = ((i + 1) / rejectedPosts.length) * 0.5
      progressObject[0].data[0].progress = Math.min(1, progressPercent * 2)
      progressObject[0].data[1].progress = Math.min(1, progressPercent * 1.8)

      await db
        .update(onboardingTable)
        .set({
          generationStepData: progressObject,
        })
        .where(eq(onboardingTable.id, onboarding.id))
    }

    progressObject[0].data[0].progress = 1
    progressObject[0].data[1].progress = 1

    // Step 2: Apply all actions to character file while avoiding redundancies
    logger.info(`Applying ${allActions.length} actions to character file`)

    const applyActionsPrompt = `You need to apply a series of modification actions to a character file while avoiding redundancies.

Current Character File:
- Name: ${character.name}
- Bio: ${JSON.stringify(character.bio)}
- Lore: ${JSON.stringify(character.lore)}
- Post Examples: ${JSON.stringify(character.postExamples)}
- Topics: ${JSON.stringify(character.topics)}
- Adjectives: ${JSON.stringify(character.adjectives)}
- Style: ${JSON.stringify(character.style)}
- System: ${character.system || "No system prompt set"}

Actions to Apply:
${JSON.stringify(allActions, null, 2)}

Apply all these actions to create the updated character file. Important:
1. Remove duplicates - if multiple actions add the same item, only add it once
2. Resolve conflicts - if one action adds something and another removes it, prioritize the most recent
3. Maintain consistency - ensure the final character file is coherent
4. Preserve core identity - don't remove fundamental aspects unless explicitly instructed
5. For array fields, provide the complete final array after all modifications

Return the complete updated character file with all fields.`

    const updatedCharacterResult = await callLLM<z.infer<typeof applyActionsSchema>>(
      applyActionsPrompt,
      {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "medium",
        maxTokens: 4000,
        temperature: 0.3,
        zodSchema: applyActionsSchema,
      },
    )

    progressObject[1].data[0].progress = 1
    progressObject[1].data[1].progress = 1
    progressObject[1].data[2].progress = 0.23

    await db
      .update(onboardingTable)
      .set({
        generationStepData: progressObject,
      })
      .where(eq(onboardingTable.id, onboarding.id))

    if (!updatedCharacterResult) {
      throw new Error("Failed to apply character improvements")
    }

    const updatedCharacter = {
      ...character,
      bio: updatedCharacterResult.bio,
      lore: updatedCharacterResult.lore,
      postExamples: updatedCharacterResult.postExamples,
      topics: updatedCharacterResult.topics,
      adjectives: updatedCharacterResult.adjectives,
      style: updatedCharacterResult.style,
      system: updatedCharacterResult.system,
      feedbackApplied: [...character.feedbackApplied, updatedCharacterResult.summary],
      previousId: character.id,
    }

    // Create new character version in database
    const [newCharacter] = await db
      .insert(charactersTable)
      .values({
        ...updatedCharacter,
        id: undefined, // Let DB generate new ID
        createdAt: new Date(),
      })
      .returning()

    // Update agent to use new character
    const [updatedAgent] = await db
      .update(agentsTable)
      .set({ characterId: newCharacter.id })
      .where(eq(agentsTable.id, agentId))
      .returning()

    // take briggs test
    if (updatedAgent.userId) {
      logger.info(`Taking briggs test for user ${updatedAgent.userId} and character ${newCharacter.id}`)
      await generateMBTI({ userId: updatedAgent.userId, characterId: newCharacter.id, userName: updatedAgent.name })
    } else {
      logger.error(`Failed to take briggs test: missing userId`)
    }

    progressObject[1].data[2].progress = 1
    progressObject[2].data[0].progress = 0.12

    await db
      .update(onboardingTable)
      .set({
        generationStepData: progressObject,
      })
      .where(eq(onboardingTable.id, onboarding.id))

    // Step 4: Generate 12 new posts with updated character
    logger.info("Generating new posts with updated character")

    const postGenerationService = new OnboardingPostGenerationService()
    const newPosts = await postGenerationService.generatePosts(
      newCharacter,
      updatedAgent as FullAgent,
      12, // Generate 12 posts as requested
      onboarding.typicalPostLength as [number, number],
    )

    // Step 5: Delete old posts and save new ones
    logger.info("Deleting old posts and saving new ones")

    // Delete old post feedback display entries
    await db.delete(postFeedbackDisplayTable).where(eq(postFeedbackDisplayTable.agentId, agentId))

    await db.insert(postFeedbackDisplayTable).values(
      newPosts.map((post) => ({
        agentId: agentId,
        userId: updatedAgent.userId!,
        characterId: newCharacter.id,
        type: "post" as const,
        post: post.post,
        thought: post.thought,
        selectedAdjective: post.selectedAdjective,
        topic: post.selectedTopic,
      })),
    )

    progressObject[2].data[0].progress = 1
    progressObject[2].data[1].progress = 1

    await db
      .update(agentsTable)
      .set({
        characterId: newCharacter.id,
      })
      .where(eq(agentsTable.id, agentId))

    // Update onboarding refinement count
    await db
      .update(onboardingTable)
      .set({
        refinementCount: onboarding.refinementCount + 1,
        generationStepData: progressObject,
        generationStatus: "completed",
        characterId: newCharacter.id,
      })
      .where(eq(onboardingTable.id, onboarding.id))

    logger.info(
      `Feedback processing complete. Generated ${newPosts.length} new posts with updated character.`,
    )
  } catch (error) {
    logger.error("Error processing onboarding feedback:", error)

    throw error
  }
}
