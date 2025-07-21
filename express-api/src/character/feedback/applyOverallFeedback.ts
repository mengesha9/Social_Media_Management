import { db, agentsTable, eq, InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"
import { z } from "zod"
import { CharacterFile } from "../NEW_generation/character-file/initial/createInitialCharacterFile"
import callLLM from "@squib/llm"
import generateMBTI from "../brigs/generateMBTI"

const characterUpdateSchema = z.object({
  updatedCharacter: z.object({
    system: z.string(),
    bio: z.array(z.string()),
    lore: z.array(z.string()),
    adjectives: z.array(z.string()),
    knowledge: z.array(z.string()),
    postExamples: z.array(z.string()),
    topics: z.array(z.string()),
    messageExamples: z.array(
      z.array(
        z.object({
          name: z.string(),
          content: z.object({
            text: z.string(),
          }),
        }),
      ),
    ),
    style: z.object({
      all: z.array(z.string()),
      chat: z.array(z.string()),
      post: z.array(z.string()),
    }),
  }),
  changes: z.array(z.string()),
})

async function applyFeedbackToCharacter(
  character: InferSelectModel<typeof charactersTable>,
  feedback: string,
): Promise<{ updatedCharacter: CharacterFile; changes: string[] } | null> {
  const characterFile: CharacterFile = {
    system: character.system || "",
    bio: character.bio || [],
    lore: character.lore || [],
    adjectives: character.adjectives || [],
    knowledge: character.knowledge || [],
    postExamples: character.postExamples || [],
    topics: character.topics || [],
    messageExamples: character.messageExamples || [],
    style: character.style || { all: [], chat: [], post: [] },
  }

  const prompt = `# Task: Apply user feedback to character file
  
  You are updating an AI character's configuration based on user feedback.
  
  ## Current Character File:
  \`\`\`json
  ${JSON.stringify(characterFile, null, 2)}
  \`\`\`
  
  ## Feedback to Apply:
  ${feedback}
  
  ## Guidelines for Updates:
  
  **System Prompt:** Update to reinforce key behavioral changes and constraints
  **Bio:** Add/modify professional background elements that influence posting style
  **Lore:** Include personal experiences that naturally guide content preferences  
  **Adjectives:** Add/remove personality traits that align with desired behavior
  **Knowledge:** Expand/limit expertise areas based on content preferences
  **Post Examples:** Replace examples that violate instructions with better ones
  **Topics:** Add preferred topics, remove problematic ones naturally
  **Style Rules:**
    - **all:** Universal style rules for all content
    - **post:** Specific rules for social media posts
    - **chat:** Specific rules for conversational replies
  
  ## Important Requirements:
  1. **NO NEGATIVE INSTRUCTIONS**: Don't add "do not talk about X" or "avoid Y"
  2. **NATURAL GUIDANCE**: Shape behavior through positive examples and style rules
  3. **MAINTAIN AUTHENTICITY**: Keep the character's core personality intact
  4. **BE SPECIFIC**: Vague rules lead to inconsistent behavior
  
  ## Example Approaches:
  - Instead of "don't talk about crypto", Remove crypto from topics, add "focuses on practical technology applications"
  - Instead of "less technical", Add style rule "uses accessible language for general audiences"
  - Instead of "more humor", Add adjective "witty", update style with "incorporates light humor"
  
  Return the complete updated character file and a list of specific changes made.`

  const maxRetries = 1
  for (let i = 0; i < maxRetries; i++) {
    const response = await callLLM<z.infer<typeof characterUpdateSchema>>(prompt, {
      apiKey: process.env.ANTHROPIC_API_KEY!,
      maxTokens: 6000,
      // this one takes forever sometimes, we give it 3 minutes max.
      maxTimeout: 180000 * (i + 1), // double max timeout if first fails
      zodSchema: characterUpdateSchema,
    })
    if (!response) continue

    return {
      updatedCharacter: response.updatedCharacter,
      changes: response.changes,
    }
  }
  return null
}

export default async function applyOverallFeedback(
  userId: string,
  feedback: string,
  agentId: string,
) {
  console.log(
    `[Apply Overall Feedback] Starting feedback application for user ${userId} and agent ${agentId}`,
  )
  try {
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agentId),
    })
    if (!character) {
      return { error: "Character not found" }
    }
    const applyFeedbackResult = await applyFeedbackToCharacter(character, feedback)
    if (!applyFeedbackResult) {
      return { error: "Failed to update character" }
    }
    const { updatedCharacter, changes } = applyFeedbackResult
    console.log("[Apply Overall Feedback] Changes applied:", changes)

    // final step
    const [newChar] = await db
      .insert(charactersTable)
      .values({
        userId: userId,
        agentId: agentId,
        name: character.name,
        system: updatedCharacter.system,
        bio: updatedCharacter.bio,
        lore: updatedCharacter.lore,
        adjectives: updatedCharacter.adjectives,
        knowledge: updatedCharacter.knowledge,
        postExamples: updatedCharacter.postExamples,
        topics: updatedCharacter.topics,
        messageExamples: updatedCharacter.messageExamples,
        style: updatedCharacter.style,
        previousId: character.id,
        feedbackApplied: changes,
      })
      .returning({ id: charactersTable.id })

    if (!newChar) {
      return { error: "Failed to create new character" }
    }

    await db
      .update(agentsTable)
      .set({
        characterId: newChar.id,
      })
      .where(eq(agentsTable.id, agentId))

    // take briggs test
    generateMBTI({ userId, characterId: newChar.id, userName: character.name })

    console.log(
      `[Apply Overall Feedback] Character updated for user ${userId} and agent ${agentId}`,
    )
    return { message: "Overall feedback applied" }
  } catch (error) {
    console.error("Error applying overall feedback", error)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const userId = "b27af42f-cd37-4a3e-aebd-ee656b04e111"
  const agentId = "c3e13713-76d0-40ad-8cdb-17e3a60d1687"
  const feedback = "Be less funny and more serious."

  applyOverallFeedback(userId, feedback, agentId).then((result) => {
    console.log(result)
  })
}
