import z from "zod"
import { PendingCharacterChange } from "./types"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY, generateMBTI } from ".."
import logger from "@squib/logger"
import { agentsTable, charactersTable, db, eq } from "@squib/db"
import { immediateFeedbackAnalysisSchema } from "./TemporalLearningService"

export async function generateChangeSummaries(
  oldCharacter: any,
  newCharacter: any,
  appliedChanges: PendingCharacterChange[] | z.infer<typeof immediateFeedbackAnalysisSchema>,
): Promise<string[]> {
  const changeSummariesSchema = z.object({
    summaries: z.array(z.string().max(200)).min(1).max(10),
  })
  try {
    let changesDescription = ""
    if ("targetProperty" in appliedChanges[0]) {
      const changes = appliedChanges as z.infer<typeof immediateFeedbackAnalysisSchema>
      changesDescription = changes
        .map(
          (instructions) =>
            `${instructions.targetProperty}: ${(instructions.add || []).length > 0 ? `Added [${instructions.add?.join(", ")}]` : ""} ${(instructions.remove || []).length > 0 ? `Removed [${instructions.remove?.join(", ")}]` : ""}`,
        )
        .join("\n")
    } else {
      const changes = appliedChanges as PendingCharacterChange[]
      changesDescription = changes
        .map((change) => {
          const oldValue = Array.isArray(change.currentValue)
            ? change.currentValue.join(", ")
            : JSON.stringify(change.currentValue)
          const newValue = Array.isArray(change.suggestedValue)
            ? change.suggestedValue.join(", ")
            : JSON.stringify(change.suggestedValue)

          return `${change.property}: ${change.changeType} - from "${oldValue}" to "${newValue}"`
        })
        .join("\n")
    }

    // Build a description of what changed

    const prompt = `You are generating user-friendly summaries of changes made to an AI character's personality and behavior.

<character_before>
Name: ${oldCharacter.name}
Bio: ${Array.isArray(oldCharacter.bio) ? oldCharacter.bio.join(" ") : oldCharacter.bio}
Style: ${JSON.stringify(oldCharacter.style)}
Topics: ${oldCharacter.topics?.join(", ")}
Adjectives: ${oldCharacter.adjectives?.join(", ")}
</character_before>

<character_after>
Name: ${newCharacter.name}
${newCharacter.bio ? `Bio: ${Array.isArray(newCharacter.bio) ? newCharacter.bio.join(" ") : newCharacter.bio}` : ""}
${newCharacter.style ? `Style: ${JSON.stringify(newCharacter.style)}` : ""}
${newCharacter.topics && newCharacter.topics.length > 0 && Array.isArray(newCharacter.topics) ? `Topics: ${newCharacter.topics?.join(", ")}` : newCharacter.topics || ""}
${newCharacter.adjectives ? `Adjectives: ${newCharacter.adjectives?.join(", ")}` : ""}
</character_after>

<technical_changes>
${changesDescription}
</technical_changes>

<task>
Generate 1-5 user-friendly, short, one-sentence summaries that explain what changed about the character's behavior or personality. 

Requirements:
- Each summary should be 1 sentence maximum, and no more than 20 words
- Use simple, non-technical language
- Focus on behavioral changes users would notice
- Examples: "Be more professional when replying", "Avoid using hashtags in posts", "Be more humorous in conversations"
- Do NOT mention technical property names or data structures
- Focus on the user-facing impact of the changes

Return only the summaries as an array of strings.
</task>`

    const response = await callLLM<z.infer<typeof changeSummariesSchema>>(prompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "small",
      maxTokens: 500,
      temperature: 0.3,
      zodSchema: changeSummariesSchema,
    })

    return response?.summaries || ["Character updated based on feedback"]
  } catch (error) {
    logger.error("Failed to generate change summaries:", error)
    return ["Character updated based on feedback"]
  }
}

/**
 * NEW: Apply immediate character updates based on clear instructions
 */
export async function applyImmediateCharacterUpdates(
  agentId: string,
  instructions: z.infer<typeof immediateFeedbackAnalysisSchema>,
): Promise<{
  success: boolean
  appliedChanges: string[]
  error?: string
}> {
  try {
    // Get current character from agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        character: true,
      },
    })

    const character = agent?.character

    if (!character) {
      return {
        success: false,
        appliedChanges: [],
        error: "No character found for agent",
      }
    }
    // Create a copy of character data for updates
    const updatedCharacter = {
      ...character,
    }

    for (const instruction of instructions) {
      if (instruction.confidence < 0.7) {
        logger.debug(`Skipping low-confidence instruction: ${instruction.targetProperty}`)
        continue
      }
      switch (instruction.targetProperty) {
        case "style_all":
          if (instruction.remove) {
            updatedCharacter.style.all = updatedCharacter.style.all.filter(
              (style) => !instruction.remove?.includes(style),
            )
          }
          if (instruction.add) {
            updatedCharacter.style.all = [...updatedCharacter.style.all, ...instruction.add]
          }
          break
        case "style_chat":
          if (instruction.remove) {
            updatedCharacter.style.chat = updatedCharacter.style.chat.filter(
              (style) => !instruction.remove?.includes(style),
            )
          }
          if (instruction.add) {
            updatedCharacter.style.chat = [...updatedCharacter.style.chat, ...instruction.add]
          }
          break
        case "style_post":
          if (instruction.remove) {
            updatedCharacter.style.post = updatedCharacter.style.post.filter(
              (style) => !instruction.remove?.includes(style),
            )
          }
          if (instruction.add) {
            updatedCharacter.style.post = [...updatedCharacter.style.post, ...instruction.add]
          }
          break
        case "topics":
          if (instruction.remove) {
            updatedCharacter.topics = updatedCharacter.topics.filter(
              (topic) => !instruction.remove?.includes(topic),
            )
          }
          if (instruction.add) {
            updatedCharacter.topics = [...updatedCharacter.topics, ...instruction.add]
          }
          break
        case "knowledge":
          if (instruction.remove) {
            updatedCharacter.knowledge = updatedCharacter.knowledge.filter(
              (knowledge) => !instruction.remove?.includes(knowledge),
            )
          }
          if (instruction.add) {
            updatedCharacter.knowledge = [...updatedCharacter.knowledge, ...instruction.add]
          }
          break
        case "lore":
          if (instruction.remove) {
            updatedCharacter.lore = updatedCharacter.lore.filter(
              (lore) => !instruction.remove?.includes(lore),
            )
          }
          if (instruction.add) {
            updatedCharacter.lore = [...updatedCharacter.lore, ...instruction.add]
          }
          break
        case "bio":
          if (instruction.remove) {
            updatedCharacter.bio = updatedCharacter.bio.filter(
              (bio) => !instruction.remove?.includes(bio),
            )
          }
          if (instruction.add) {
            updatedCharacter.bio = [...updatedCharacter.bio, ...instruction.add]
          }
          break
      }
    }

    const changeSummary = await generateChangeSummaries(
      agent.character,
      updatedCharacter,
      instructions,
    )

    // Create new character record with updates
    const splitName = character.name.split(" v.")
    const baseNumber = splitName.length > 1 ? parseInt(splitName[1]) : 1
    const newName = `${splitName[0]} v.${baseNumber + 1}`

    const [newCharacter] = await db
      .insert(charactersTable)
      .values({
        ...updatedCharacter,
        id: undefined, // Let database generate new ID
        name: newName,
        previousId: character.id,
        feedbackApplied: changeSummary || [],
        createdAt: new Date(),
      })
      .returning()

    // Update agent to use new character
    await db
      .update(agentsTable)
      .set({ characterId: newCharacter.id })
      .where(eq(agentsTable.id, agentId))

    logger.info(`Applied immediate character updates for agent ${agentId}:`, {
      oldCharacterId: character.id,
      newCharacterId: newCharacter.id,
      appliedChanges: instructions,
    })

    // take briggs test
    if (character.userId) {
      generateMBTI({ userId: character.userId, characterId: newCharacter.id, userName: newName })
    } else {
      logger.error(`Failed to take briggs test: missing userId`)
    }

    return {
      success: true,
      appliedChanges: instructions.map(
        (instructions) =>
          `${instructions.targetProperty}: ${(instructions.add || []).length > 0 ? `Added [${instructions.add?.join(", ")}]` : ""} ${(instructions.remove || []).length > 0 ? `Removed [${instructions.remove?.join(", ")}]` : ""}`,
      ),
    }
  } catch (error) {
    logger.error("Failed to apply immediate character updates:", error)
    return {
      success: false,
      appliedChanges: [],
      error: `Failed to apply updates: ${error}`,
    }
  }
}
