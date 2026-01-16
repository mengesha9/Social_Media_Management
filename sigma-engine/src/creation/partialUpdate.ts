import { agentsTable, charactersTable, db, eq, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { CharacterFile, CharacterFileData } from "./client"
import generateAdjectives from "./generateProperties/adjectives"
import generateBio from "./generateProperties/bio"
import generateKnowledge from "./generateProperties/knowledge"
import generateLore from "./generateProperties/lore"
import generateStyle from "./generateProperties/style"
import generateSystem from "./generateProperties/system"
import generateTopics from "./generateProperties/topic"
import { scrapeMultipleUrls } from "./url-scraper"

/**
 * Partial Character Regeneration
 *
 * This module handles incremental character updates without full regeneration.
 * Instead of re-scraping social media and regenerating everything (2-5 min),
 * we only regenerate the specific character properties affected by the changed settings (10-30 sec).
 *
 * Field Change → Affected Properties Mapping:
 *
 * BASIC INFORMATION:
 * - name, shortDescription, background, location, industry → bio, lore, topics, system
 *
 * GOALS & OBJECTIVES:
 * - goals, audienceTarget, funnel, productInfo → topics, system
 *
 * VOICE & PERSONALITY:
 * - phrases, tone sliders, language sliders → style, adjectives, system
 *
 * KNOWLEDGE & REFERENCES:
 * - websites, documents → knowledge, system
 * - twitterAccounts, linkedinRefs → FULL REGEN (requires scraping)
 */

export type PartialUpdateFields = "basicInformation" | "goals" | "voiceAndTone" | "knowledge"

export type PartialUpdateOptions = {
  onboardingId: string
  changedFields: PartialUpdateFields[]
}

/**
 * Determines which character properties need regeneration based on changed fields
 */
function getAffectedProperties(changedFields: PartialUpdateFields[]): Set<keyof CharacterFile> {
  const affected = new Set<keyof CharacterFile>()

  for (const field of changedFields) {
    switch (field) {
      case "basicInformation":
        affected.add("bio")
        affected.add("lore")
        affected.add("topics")
        affected.add("system")
        break

      case "goals":
        affected.add("topics")
        affected.add("system")
        break

      case "voiceAndTone":
        affected.add("style")
        affected.add("adjectives")
        affected.add("system")
        break

      case "knowledge":
        affected.add("knowledge")
        affected.add("system")
        break
    }
  }

  return affected
}

/**
 * Performs partial character regeneration
 * Only regenerates properties affected by the changed fields
 */
export async function partiallyRegenerateCharacter(
  options: PartialUpdateOptions,
): Promise<{ success: boolean; error?: string }> {
  try {
    logger.info(
      `[PartialRegen] Starting partial regeneration for onboarding: ${options.onboardingId}`,
    )
    logger.info(`[PartialRegen] Changed fields: ${options.changedFields.join(", ")}`)

    // 1. Fetch onboarding data
    const onboarding = await db.query.onboardingTable.findFirst({
      where: eq(onboardingTable.id, options.onboardingId),
    })

    if (!onboarding || !onboarding.agentId) {
      logger.error(`[PartialRegen] Onboarding not found: ${options.onboardingId}`)
      return { success: false, error: "Onboarding not found" }
    }

    // 2. Fetch the agent to get the current active character ID
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, onboarding.agentId),
    })

    if (!agent || !agent.characterId) {
      logger.error(`[PartialRegen] Agent or character not found for agent: ${onboarding.agentId}`)
      return { success: false, error: "Character not found. Please run full regeneration first." }
    }

    // 3. Fetch the ACTIVE character (the one the agent is currently using)
    const existingCharacter = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, agent.characterId),
    })

    if (!existingCharacter) {
      logger.error(`[PartialRegen] Active character not found: ${agent.characterId}`)
      return { success: false, error: "Character not found. Please run full regeneration first." }
    }

    logger.info(
      `[PartialRegen] Found active character: ${existingCharacter.id} (agent is using this one)`,
    )

    // 4. Determine which properties to regenerate
    const affectedProperties = getAffectedProperties(options.changedFields)
    logger.info(`[PartialRegen] Affected properties: ${Array.from(affectedProperties).join(", ")}`)

    // 5. Scrape websites if knowledge is being regenerated and URLs exist
    let websiteSummaries
    if (
      affectedProperties.has("knowledge") &&
      onboarding.websites &&
      onboarding.websites.length > 0
    ) {
      // Filter out LinkedIn URLs - they're handled by the dedicated LinkedIn scraper
      const urls = onboarding.websites.filter((url) => !url.toLowerCase().includes("linkedin.com"))

      if (urls.length > 0) {
        logger.info(
          `[PartialRegen] Scraping ${urls.length} website URLs for knowledge regeneration...`,
        )
        try {
          websiteSummaries = await scrapeMultipleUrls(urls, 3)
          logger.info(
            `[PartialRegen] ✅ Successfully scraped ${websiteSummaries.length}/${urls.length} URLs`,
          )
        } catch (error) {
          logger.error(`[PartialRegen] Failed to scrape websites:`, error)
          // Continue without website data
        }
      }
    }

    // 6. Prepare data for generation
    const characterData: CharacterFileData = {
      onboarding,
      websiteSummaries:
        websiteSummaries && websiteSummaries.length > 0 ? websiteSummaries : undefined,
      // Don't re-scrape Twitter/LinkedIn - use existing data is not needed for these updates
    }

    // 7. Regenerate only affected properties
    const updateData: any = {
      updatedAt: new Date(),
    }

    if (affectedProperties.has("bio")) {
      logger.info(`[PartialRegen] Regenerating bio...`)
      const bio = await generateBio(characterData)
      updateData.bio = bio
      logger.info(`[PartialRegen] ✅ Bio regenerated`)
    }

    if (affectedProperties.has("lore")) {
      logger.info(`[PartialRegen] Regenerating lore...`)
      const lore = await generateLore(characterData)
      updateData.lore = lore
      logger.info(`[PartialRegen] ✅ Lore regenerated`)
    }

    if (affectedProperties.has("topics")) {
      logger.info(`[PartialRegen] Regenerating topics...`)
      const topics = await generateTopics(characterData)
      updateData.topics = topics
      logger.info(`[PartialRegen] ✅ Topics regenerated`)
    }

    if (affectedProperties.has("knowledge")) {
      logger.info(`[PartialRegen] Regenerating knowledge...`)
      const knowledge = await generateKnowledge(characterData)
      updateData.knowledge = knowledge
      logger.info(`[PartialRegen] ✅ Knowledge regenerated`)
    }

    if (affectedProperties.has("style")) {
      logger.info(`[PartialRegen] Regenerating style...`)
      const style = await generateStyle(characterData)
      updateData.style = style
      logger.info(`[PartialRegen] ✅ Style regenerated`)
    }

    if (affectedProperties.has("adjectives")) {
      logger.info(`[PartialRegen] Regenerating adjectives...`)
      const adjectives = await generateAdjectives(characterData)
      updateData.adjectives = adjectives
      logger.info(`[PartialRegen] ✅ Adjectives regenerated`)
    }

    // 5. Always regenerate system prompt last (it may use other properties)
    if (affectedProperties.has("system")) {
      logger.info(`[PartialRegen] Regenerating system prompt...`)
      const system = await generateSystem(characterData)
      updateData.system = system
      logger.info(`[PartialRegen] ✅ System prompt regenerated`)
    }

    // 6. Save updated character properties to database
    // Update the ACTIVE character (the one the agent is currently using)
    await db
      .update(charactersTable)
      .set(updateData)
      .where(eq(charactersTable.id, existingCharacter.id))

    // 9. Update onboarding status
    await db
      .update(onboardingTable)
      .set({
        generationStatus: "completed",
        generationCompletedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(onboardingTable.id, options.onboardingId))

    logger.info(
      `[PartialRegen] ✅ Partial regeneration completed successfully for agent: ${onboarding.agentId}`,
    )
    return { success: true }
  } catch (error) {
    logger.error(`[PartialRegen] ❌ Error during partial regeneration:`, error)

    // Update status to failed
    try {
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
          updatedAt: new Date(),
        })
        .where(eq(onboardingTable.id, options.onboardingId))
    } catch (dbError) {
      logger.error(`[PartialRegen] Failed to update status to failed:`, dbError)
    }

    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error during partial regeneration",
    }
  }
}
