import logger from "@squib/logger"
import { CharacterFile } from "./client"
import { CharacterImprovementInstructions } from "./CharacterFeedbackService"
import { db, eq, charactersTable, MessageExample, onboardingTable, ProgressData } from "@squib/db"
import { MemoryAdapter } from "../memory/MemoryAdapter"

export interface EvolutionResult {
  success: boolean
  originalCharacter: CharacterFile
  evolvedCharacter: CharacterFile
  appliedChanges: Array<{
    property: keyof CharacterFile
    action: string
    change: string
    reason: string
  }>
  errors: string[]
}

export class CharacterEvolutionEngine {
  private memoryAdapter: MemoryAdapter
  private lastProgressUpdate: number = 0
  private progressUpdateInterval: number = 5000 // 5 seconds minimum between updates

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  /**
   * Update refinement progress in database
   */
  private async updateRefinementProgress(
    agentId: string,
    sectionName: string,
    itemName: string,
    progress: number,
    error?: string,
  ): Promise<void> {
    const now = Date.now()

    // Only update database if enough time has passed
    if (now - this.lastProgressUpdate < this.progressUpdateInterval) {
      return
    }

    try {
      // Find onboarding record by agentId
      const onboarding = await db.query.onboardingTable.findFirst({
        where: eq(onboardingTable.agentId, agentId),
      })

      if (!onboarding) {
        logger.error(`[CharacterEvolutionEngine] No onboarding found for agent ${agentId}`)
        return
      }

      // Get current progress data
      const progressData = onboarding.generationStepData as ProgressData

      // Update the specific progress item
      const updatedProgress = progressData.map((section) => {
        if (section.name === sectionName) {
          return {
            ...section,
            data: section.data.map((item) => {
              if (item.name === itemName) {
                return {
                  ...item,
                  progress: Math.min(1, Math.max(0, progress)),
                  ...(error && { error }),
                }
              }
              return item
            }),
          }
        }
        return section
      })

      // Update database with new progress
      await db
        .update(onboardingTable)
        .set({
          generationStepData: updatedProgress,
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, onboarding.id))

      this.lastProgressUpdate = now
      logger.info(
        `[CharacterEvolutionEngine] Updated refinement progress: ${sectionName}/${itemName} = ${(progress * 100).toFixed(0)}%`,
      )
    } catch (error) {
      logger.error(`[CharacterEvolutionEngine] Failed to update progress:`, error)
    }
  }

  /**
   * Apply improvement instructions to a character file
   */
  async evolveCharacter(
    characterFile: CharacterFile,
    instructions: CharacterImprovementInstructions,
    characterId: string,
    agentId: string,
    userId?: string,
  ): Promise<EvolutionResult> {
    logger.info(
      `Evolving character ${characterId} based on ${instructions.instructions.length} instructions`,
    )

    // Update progress - starting character updates
    await this.updateRefinementProgress(agentId, "updatingPersona", "applyingFeedback", 0.1)

    // Ensure messageExamples is initialized as an array in the character file
    if (!Array.isArray(characterFile.messageExamples)) {
      characterFile.messageExamples = []
    }

    const result: EvolutionResult = {
      success: true,
      originalCharacter: JSON.parse(JSON.stringify(characterFile)), // Deep clone
      evolvedCharacter: JSON.parse(JSON.stringify(characterFile)), // Deep clone
      appliedChanges: [],
      errors: [],
    }

    // Sort instructions by priority
    const sortedInstructions = [...instructions.instructions].sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 }
      return priorityOrder[a.priority] - priorityOrder[b.priority]
    })

    // Update progress - applying feedback
    await this.updateRefinementProgress(agentId, "updatingPersona", "applyingFeedback", 0.3)

    // Apply each instruction
    let instructionIndex = 0
    for (const instruction of sortedInstructions) {
      try {
        const applied = await this.applyInstruction(result.evolvedCharacter, instruction)

        if (applied) {
          result.appliedChanges.push({
            property: instruction.property,
            action: instruction.action,
            change: JSON.stringify(instruction.target),
            reason: instruction.reason,
          })

          // Create memory for the change
          await this.createEvolutionMemory(agentId, characterId, instruction, userId)
        }

        // Update progress based on instruction completion
        instructionIndex++
        const instructionProgress = 0.3 + (0.5 * instructionIndex) / sortedInstructions.length
        await this.updateRefinementProgress(
          agentId,
          "updatingPersona",
          "applyingFeedback",
          instructionProgress,
        )
      } catch (error) {
        logger.error(`Failed to apply instruction:`, error)
        result.errors.push(`Failed to ${instruction.action} ${instruction.property}: ${error}`)
        result.success = false
      }
    }

    // Update progress - feedback applied
    await this.updateRefinementProgress(agentId, "updatingPersona", "applyingFeedback", 1)
    await this.updateRefinementProgress(agentId, "updatingPersona", "validatingChanges", 0.2)

    // Validate the evolved character
    const validationErrors = this.validateCharacterFile(result.evolvedCharacter)
    if (validationErrors.length > 0) {
      result.errors.push(...validationErrors)
      result.success = false
    }

    // Update progress - validation complete
    await this.updateRefinementProgress(agentId, "updatingPersona", "validatingChanges", 0.8)

    // Save the evolved character to the database if successful
    if (result.success && result.appliedChanges.length > 0) {
      // Ensure messageExamples is properly formatted as an array
      const messageExamples = Array.isArray(result.evolvedCharacter.messageExamples)
        ? result.evolvedCharacter.messageExamples
        : []

      await db
        .update(charactersTable)
        .set({
          system: result.evolvedCharacter.system,
          bio: result.evolvedCharacter.bio,
          lore: result.evolvedCharacter.lore,
          knowledge: result.evolvedCharacter.knowledge,
          messageExamples: messageExamples,
          postExamples: result.evolvedCharacter.postExamples,
          topics: result.evolvedCharacter.topics,
          adjectives: result.evolvedCharacter.adjectives,
          style: result.evolvedCharacter.style,
        })
        .where(eq(charactersTable.id, characterId))
    }

    // Update progress - character updates complete
    await this.updateRefinementProgress(agentId, "updatingPersona", "validatingChanges", 1)
    await this.updateRefinementProgress(agentId, "updatingPersona", "optimizingConsistency", 1)

    logger.info(
      `Character evolution completed with ${result.appliedChanges.length} changes applied`,
    )
    return result
  }

  /**
   * Apply a single instruction to the character file
   */
  private async applyInstruction(
    characterFile: CharacterFile,
    instruction: CharacterImprovementInstructions["instructions"][0],
  ): Promise<boolean> {
    try {
      switch (instruction.action) {
        case "add":
          return this.applyAddAction(characterFile, instruction)

        case "remove":
          return this.applyRemoveAction(characterFile, instruction)

        case "modify":
          return this.applyModifyAction(characterFile, instruction)

        case "replace":
          return this.applyReplaceAction(characterFile, instruction)

        default:
          logger.warn(`Unknown action: ${instruction.action}`)
          return false
      }
    } catch (error) {
      logger.error(`Error applying instruction:`, error)
      throw error
    }
  }

  /**
   * Apply an "add" action
   */
  private applyAddAction(
    characterFile: CharacterFile,
    instruction: CharacterImprovementInstructions["instructions"][0],
  ): boolean {
    const property = instruction.property as keyof CharacterFile
    let target = instruction.target

    // try to parse as an array
    try {
      const parsedTarget = JSON.parse(target)
      if (Array.isArray(parsedTarget)) {
        target = parsedTarget as string[]
      }
    } catch (e) {
      logger.warn(`Failed to parse target as array: ${target}`)
    }

    // Log warning if target is not properly formatted
    if (typeof target === "string" && !["system"].includes(property)) {
      logger.warn(`Add action for ${property} has string target instead of array: ${target}`)
      return false
    }

    switch (property) {
      case "bio":
      case "lore":
      case "knowledge":
      case "topics":
      case "adjectives":
      case "postExamples":
        if (Array.isArray(characterFile[property])) {
          if (Array.isArray(target)) {
            characterFile[property].push(...target)
          } else if (typeof target === "string" && target.trim()) {
            // Only push single strings if they're not empty
            characterFile[property].push(target)
          }
          return true
        }
        break

      case "messageExamples":
        if (Array.isArray(characterFile.messageExamples) && Array.isArray(target)) {
          // Ensure target is a 2D array of MessageExample
          characterFile.messageExamples.push(...(target as MessageExample[][]))
          return true
        }
        break

      case "style":
        if (characterFile.style && typeof target === "object" && target !== null) {
          if (target.all && Array.isArray(target.all)) {
            characterFile.style.all.push(...target.all)
          }
          if (target.chat && Array.isArray(target.chat)) {
            characterFile.style.chat.push(...target.chat)
          }
          if (target.post && Array.isArray(target.post)) {
            characterFile.style.post.push(...target.post)
          }
          return true
        }
        break

      case "system":
        // System is a string, so we append to it
        if (typeof target === "string" && target.trim()) {
          characterFile.system = characterFile.system + "\n" + target
          return true
        }
        break
    }

    return false
  }

  /**
   * Apply a "remove" action
   */
  private applyRemoveAction(
    characterFile: CharacterFile,
    instruction: CharacterImprovementInstructions["instructions"][0],
  ): boolean {
    const property = instruction.property as keyof CharacterFile
    const target = instruction.target

    switch (property) {
      case "bio":
      case "lore":
      case "knowledge":
      case "topics":
      case "adjectives":
      case "postExamples":
        if (Array.isArray(characterFile[property])) {
          if (Array.isArray(target)) {
            characterFile[property] = characterFile[property].filter(
              (item) => !target.includes(item),
            )
          } else if (typeof target === "string") {
            characterFile[property] = characterFile[property].filter((item) => item !== target)
          }
          return true
        }
        break

      case "style":
        if (characterFile.style && typeof target === "object") {
          if (target.all && Array.isArray(target.all)) {
            characterFile.style.all = characterFile.style.all.filter(
              (item) => !target.all.includes(item),
            )
          }
          if (target.chat && Array.isArray(target.chat)) {
            characterFile.style.chat = characterFile.style.chat.filter(
              (item) => !target.chat.includes(item),
            )
          }
          if (target.post && Array.isArray(target.post)) {
            characterFile.style.post = characterFile.style.post.filter(
              (item) => !target.post.includes(item),
            )
          }
          return true
        }
        break
    }

    return false
  }

  /**
   * Apply a "modify" action
   */
  private applyModifyAction(
    characterFile: CharacterFile,
    instruction: CharacterImprovementInstructions["instructions"][0],
  ): boolean {
    const property = instruction.property as keyof CharacterFile
    let target = instruction.target

    try {
      const parsedTarget = JSON.parse(target)
      if (Array.isArray(parsedTarget)) {
        target = parsedTarget as string[]
      }
    } catch (e) {
      logger.warn(`Failed to parse target as array: ${target}`)
    }

    // Log warning if target is not properly formatted
    if (typeof target === "string" && property !== "system") {
      logger.warn(`Modify action for ${property} has string target: ${target}. Skipping.`)
      return false
    }

    // For modify, we typically replace specific items or update the content
    switch (property) {
      case "system":
        if (typeof target === "string" && target.trim()) {
          characterFile.system = target
          return true
        }
        break

      case "style":
        if (characterFile.style && typeof target === "object" && target !== null) {
          if (target.all !== undefined) {
            characterFile.style.all = Array.isArray(target.all)
              ? target.all
              : characterFile.style.all
          }
          if (target.chat !== undefined) {
            characterFile.style.chat = Array.isArray(target.chat)
              ? target.chat
              : characterFile.style.chat
          }
          if (target.post !== undefined) {
            characterFile.style.post = Array.isArray(target.post)
              ? target.post
              : characterFile.style.post
          }
          return true
        }
        break

      default:
        // For array properties, we can replace the entire array
        if (Array.isArray(characterFile[property]) && Array.isArray(target)) {
          ;(characterFile as any)[property] = target
          return true
        }
        break
    }

    return false
  }

  /**
   * Apply a "replace" action
   */
  private applyReplaceAction(
    characterFile: CharacterFile,
    instruction: CharacterImprovementInstructions["instructions"][0],
  ): boolean {
    const property = instruction.property as keyof CharacterFile
    let target = instruction.target

    try {
      const parsedTarget = JSON.parse(target)
      if (Array.isArray(parsedTarget)) {
        target = parsedTarget as string[]
      }
    } catch (e) {
      logger.warn(`Failed to parse target as array: ${target}`)
    }

    // Log warning if target is not properly formatted for array properties
    if (
      [
        "bio",
        "lore",
        "knowledge",
        "topics",
        "adjectives",
        "postExamples",
        "messageExamples",
      ].includes(property)
    ) {
      if (!Array.isArray(target)) {
        logger.warn(
          `Replace action for ${property} requires array target, got: ${typeof target}. Skipping.`,
        )
        return false
      }
    }

    // Replace the entire property value
    if (property === "style" && typeof target === "object" && target !== null) {
      characterFile.style = {
        all: Array.isArray(target.all) ? target.all : characterFile.style.all,
        chat: Array.isArray(target.chat) ? target.chat : characterFile.style.chat,
        post: Array.isArray(target.post) ? target.post : characterFile.style.post,
      }
      return true
    } else if (property === "system" && typeof target === "string") {
      characterFile.system = target
      return true
    } else if (Array.isArray(target) || (property === "system" && typeof target === "string")) {
      ;(characterFile as any)[property] = target
      return true
    }

    return false
  }

  /**
   * Validate the character file
   */
  private validateCharacterFile(characterFile: CharacterFile): string[] {
    const errors: string[] = []

    // Check required fields
    if (!characterFile.system || characterFile.system.trim().length === 0) {
      errors.push("System prompt is required")
    }

    if (!characterFile.bio || characterFile.bio.length === 0) {
      errors.push("Bio must have at least one entry")
    }

    if (!characterFile.topics || characterFile.topics.length === 0) {
      errors.push("Topics must have at least one entry")
    }

    if (!characterFile.adjectives || characterFile.adjectives.length === 0) {
      errors.push("Adjectives must have at least one entry")
    }

    if (
      !characterFile.style ||
      !characterFile.style.all ||
      characterFile.style.all.length === 0 ||
      !characterFile.style.chat ||
      characterFile.style.chat.length === 0 ||
      !characterFile.style.post ||
      characterFile.style.post.length === 0
    ) {
      errors.push("Style must have entries for all, chat, and post")
    }

    // Check for duplicates in arrays
    const checkDuplicates = (arr: string[], fieldName: string) => {
      const unique = new Set(arr)
      if (unique.size !== arr.length) {
        errors.push(`${fieldName} contains duplicates`)
      }
    }

    if (Array.isArray(characterFile.bio)) checkDuplicates(characterFile.bio, "Bio")
    if (Array.isArray(characterFile.topics)) checkDuplicates(characterFile.topics, "Topics")
    if (Array.isArray(characterFile.adjectives))
      checkDuplicates(characterFile.adjectives, "Adjectives")

    return errors
  }

  /**
   * Create a memory for the evolution change
   */
  private async createEvolutionMemory(
    agentId: string,
    characterId: string,
    instruction: CharacterImprovementInstructions["instructions"][0],
    userId?: string,
  ): Promise<void> {
    try {
      await this.memoryAdapter.createMemory({
        agentId,
        type: "system",
        content: {
          text: `Character evolution: ${instruction.action} ${instruction.property} - ${instruction.reason}`,
        },
        context: {
          platform: "system",
          id: `character_evolution_${Date.now()}`,
          type: "character_evolution",
          metadata: {
            instruction: instruction,
            characterId,
          },
        },
        userId,
        importance: 2.0, // High importance for character changes
        metadata: {
          evolutionType: "user_feedback",
          property: instruction.property,
          action: instruction.action,
          priority: instruction.priority,
          reason: instruction.reason,
          timestamp: new Date().toISOString(),
        },
      })
    } catch (error) {
      logger.error("Failed to create evolution memory:", error)
    }
  }
}
