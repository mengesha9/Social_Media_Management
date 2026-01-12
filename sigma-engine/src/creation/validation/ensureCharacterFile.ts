import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"
import { CharacterFile, CharacterFileData } from "../client"

type MissingContent = {
  property: keyof CharacterFile
  subcategory?: "all" | "chat" | "post" // for style property
  missingItems: string[]
  reasoning: string
}

export default async function ensureCharacterFile(
  characterFile: CharacterFile,
  data: CharacterFileData,
): Promise<CharacterFile> {
  logger.info(
    `[Ensure Character File] Starting validation and enhancement for ${data.onboarding.name}`,
  )

  // Step 1: Validate onboarding data coverage
  const onboardingGaps = await validateOnboardingCoverage(characterFile, data.onboarding)

  // Step 2: Validate LinkedIn data coverage
  const linkedinGaps = data.linkedinProfile
    ? await validateLinkedInCoverage(characterFile, data.linkedinProfile)
    : []

  // Step 3: Validate Twitter data coverage
  const twitterGaps =
    data.twitterData && data.twitterData.length > 0
      ? await validateTwitterCoverage(characterFile, data.twitterData)
      : []

  // Step 4: Combine all missing content
  const allMissingContent = [...onboardingGaps, ...linkedinGaps, ...twitterGaps]

  if (allMissingContent.length === 0) {
    logger.info("[Ensure Character File] No gaps found in character file")
    return characterFile
  }

  logger.info(`[Ensure Character File] Found ${allMissingContent.length} areas for enhancement`)

  // Step 5: Enhance character file with missing content
  const enhancedCharacterFile = await enhanceCharacterFile(characterFile, allMissingContent, data)

  logger.info("[Ensure Character File] Character file enhancement completed")
  return enhancedCharacterFile
}

// Validate that onboarding form data is reflected in character file
async function validateOnboardingCoverage(
  characterFile: CharacterFile,
  onboarding: CharacterFileData["onboarding"],
): Promise<MissingContent[]> {
  const missingContent: MissingContent[] = []

  // Check if industry is in knowledge
  if (onboarding.industry && !isContentCovered(characterFile.knowledge, onboarding.industry)) {
    missingContent.push({
      property: "knowledge",
      missingItems: [onboarding.industry],
      reasoning: "User's industry should be reflected in knowledge areas",
    })
  }

  // Check if location is mentioned in bio or lore
  if (
    onboarding.location &&
    !isContentCovered([...characterFile.bio, ...characterFile.lore], onboarding.location)
  ) {
    missingContent.push({
      property: "lore",
      missingItems: [onboarding.location],
      reasoning: "User's location should be mentioned in their background",
    })
  }

  // Check if service description is in knowledge or bio
  if (
    onboarding.serviceDescription &&
    !isContentCovered(
      [...characterFile.knowledge, ...characterFile.bio],
      onboarding.serviceDescription,
    )
  ) {
    missingContent.push({
      property: "knowledge",
      missingItems: [onboarding.serviceDescription],
      reasoning: "User's service offerings should be in their knowledge areas",
    })
  }

  // Check if overall goals are reflected in topics or lore
  if (onboarding.overallGoals && onboarding.overallGoals.length > 0) {
    const goalsText = onboarding.overallGoals.join(" ")
    if (!isContentCovered([...characterFile.topics, ...characterFile.lore], goalsText)) {
      missingContent.push({
        property: "topics",
        missingItems: onboarding.overallGoals,
        reasoning: "User's stated goals should influence their discussion topics",
      })
    }
  }

  // Check if phrases are reflected in style or lore
  if (onboarding.phrases && onboarding.phrases.length > 0) {
    const phrasesText = onboarding.phrases.join(" ")
    if (!isContentCovered([...characterFile.style.all, ...characterFile.lore], phrasesText)) {
      missingContent.push({
        property: "style",
        subcategory: "all",
        missingItems: onboarding.phrases,
        reasoning: "User's favorite phrases should be reflected in their communication style",
      })
    }
  }

  // Check personality traits coverage using LLM analysis
  const personalityGaps = await validatePersonalityTraitsCoverage(characterFile, onboarding)
  missingContent.push(...personalityGaps)

  return missingContent
}

// Validate that LinkedIn data is reflected in character file
async function validateLinkedInCoverage(
  characterFile: CharacterFile,
  linkedinData: NonNullable<CharacterFileData["linkedinProfile"]>,
): Promise<MissingContent[]> {
  const missingContent: MissingContent[] = []

  // Check if current position is in bio
  if (linkedinData.position && !isContentCovered(characterFile.bio, linkedinData.position)) {
    missingContent.push({
      property: "bio",
      missingItems: [linkedinData.position],
      reasoning: "Current position should be mentioned in bio",
    })
  }

  // Check if company is mentioned
  if (
    linkedinData.current_company?.name &&
    !isContentCovered(
      [...characterFile.bio, ...characterFile.lore],
      linkedinData.current_company.name,
    )
  ) {
    missingContent.push({
      property: "bio",
      missingItems: [linkedinData.current_company.name],
      reasoning: "Current company should be mentioned in bio",
    })
  }

  // Check if skills are in knowledge (parse from educations_details if present)
  if (linkedinData.educations_details) {
    const skillsMatch = linkedinData.educations_details.match(/Skills:(.*)/)
    if (skillsMatch) {
      const skillsArray = skillsMatch[1]
        .split("|")
        .map((s) => s.trim())
        .filter(Boolean)
      const uncoveredSkills = skillsArray.filter(
        (skill) => !isContentCovered(characterFile.knowledge, skill),
      )
      if (uncoveredSkills.length > 0) {
        missingContent.push({
          property: "knowledge",
          missingItems: uncoveredSkills.slice(0, 10), // Limit to avoid overwhelming
          reasoning: "LinkedIn skills should be reflected in knowledge areas",
        })
      }
    }
  }

  // Check if education is mentioned
  if (linkedinData.education && linkedinData.education.length > 0) {
    const educationText = linkedinData.education
      .map((edu) => `${edu.title} ${edu.degree} ${edu.field}`)
      .join(" ")

    if (!isContentCovered([...characterFile.bio, ...characterFile.lore], educationText)) {
      missingContent.push({
        property: "bio",
        missingItems: [linkedinData.education[0].title], // Just add the main school
        reasoning: "Educational background should be mentioned in bio",
      })
    }
  }

  return missingContent
}

// Validate that Twitter data patterns are reflected in character file
async function validateTwitterCoverage(
  characterFile: CharacterFile,
  twitterData: NonNullable<CharacterFileData["twitterData"]>,
): Promise<MissingContent[]> {
  const missingContent: MissingContent[] = []

  // Extract all tweet content
  const allTweets = twitterData.flatMap((result) => result.tweets.map((tweet) => tweet.fullText))

  // Use LLM to analyze if tweet patterns are covered in topics and style
  const twitterAnalysisGaps = await analyzeTwitterPatternsCoverage(characterFile, allTweets)

  missingContent.push(...twitterAnalysisGaps)

  return missingContent
}

// Use LLM to validate personality traits are reflected in style and adjectives
async function validatePersonalityTraitsCoverage(
  characterFile: CharacterFile,
  onboarding: CharacterFileData["onboarding"],
): Promise<MissingContent[]> {
  const personalityTraits = {
    humor: onboarding.humorScale,
    sarcasm: onboarding.sarcasmScale,
    imagination: onboarding.imaginationScale,
    optimism: onboarding.optimismScale,
    empathy: onboarding.empathyScale,
    humility: onboarding.humilityScale,
  }

  const prompt = `Analyze if the personality traits are properly reflected in this character file.

Personality Traits (scale 0-100):
${Object.entries(personalityTraits)
  .map(([trait, value]) => `- ${trait}: ${value}/100`)
  .join("\n")}

Current Character File Content:
Adjectives: ${characterFile.adjectives.join(", ")}
Style (all): ${characterFile.style.all.join(", ")}
Style (chat): ${characterFile.style.chat.join(", ")}
Style (post): ${characterFile.style.post.join(", ")}

For each personality trait that scores above 60 or below 40, determine if it's adequately reflected in the adjectives and style guidelines. 

If nothing is missing for a category, return an empty array for that category.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  try {
    const styleZodSchema = z.object({
      missingAdjectives: z.array(z.string()),
      missingStyleAll: z.array(z.string()),
      missingStyleChat: z.array(z.string()),
      missingStylePost: z.array(z.string()),
    })
    const analysis = await callLLM<z.infer<typeof styleZodSchema>>(prompt, {
      maxTokens: 3000,
      apiKey: process.env.CEREBRAS_API_KEY!,
      provider: "cerebras",
      zodSchema: styleZodSchema,
    })

    if (!analysis) return []

    const missingContent: MissingContent[] = []

    if (analysis.missingAdjectives?.length > 0) {
      missingContent.push({
        property: "adjectives",
        missingItems: analysis.missingAdjectives,
        reasoning: "Personality traits not adequately reflected in adjectives",
      })
    }

    if (analysis.missingStyleAll?.length > 0) {
      missingContent.push({
        property: "style",
        subcategory: "all",
        missingItems: analysis.missingStyleAll,
        reasoning: "Personality traits not reflected in general style",
      })
    }

    if (analysis.missingStyleChat?.length > 0) {
      missingContent.push({
        property: "style",
        subcategory: "chat",
        missingItems: analysis.missingStyleChat,
        reasoning: "Personality traits not reflected in chat style",
      })
    }

    if (analysis.missingStylePost?.length > 0) {
      missingContent.push({
        property: "style",
        subcategory: "post",
        missingItems: analysis.missingStylePost,
        reasoning: "Personality traits not reflected in post style",
      })
    }

    return missingContent
  } catch (error) {
    logger.error("[Ensure Character File] Error analyzing personality traits:", error)
    return []
  }
}

// Use LLM to analyze if Twitter patterns are covered
async function analyzeTwitterPatternsCoverage(
  characterFile: CharacterFile,
  tweets: string[],
): Promise<MissingContent[]> {
  if (tweets.length === 0) return []

  // Sample tweets to avoid overwhelming the prompt
  const sampleTweets = tweets.slice(0, 30)

  const prompt = `Analyze these tweets to identify discussion topics and communication patterns that should be reflected in the character file.

Sample Tweets:
${sampleTweets.join("\n")}

Current Character File:
Topics: ${characterFile.topics.join(", ")}
Style (all): ${characterFile.style.all.join(", ")}
Post Examples (sample): ${characterFile.postExamples.slice(0, 3).join(" | ")}

Identify what's missing:
1. Topics frequently discussed in tweets but not in the topics list
2. Communication patterns evident in tweets but not captured in style guidelines
3. Types of content they create that aren't represented in post examples

Focus on significant patterns that appear in multiple tweets. Limit each category to 3-5 items max.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  try {
    const twitterZodSchema = z.object({
      missingTopics: z.array(z.string()),
      missingStylePatterns: z.array(z.string()),
      missingPostTypes: z.array(z.string()),
    })
    const analysis = await callLLM<z.infer<typeof twitterZodSchema>>(prompt, {
      maxTokens: 4000,
      apiKey: process.env.CEREBRAS_API_KEY!,
      provider: "cerebras",
      zodSchema: twitterZodSchema,
    })

    if (!analysis) return []

    const missingContent: MissingContent[] = []

    if (analysis.missingTopics?.length > 0) {
      missingContent.push({
        property: "topics",
        missingItems: analysis.missingTopics,
        reasoning: "Topics frequently discussed in tweets but missing from topics list",
      })
    }

    if (analysis.missingStylePatterns?.length > 0) {
      missingContent.push({
        property: "style",
        subcategory: "post",
        missingItems: analysis.missingStylePatterns,
        reasoning: "Communication patterns from tweets not captured in style guidelines",
      })
    }

    if (analysis.missingPostTypes?.length > 0) {
      missingContent.push({
        property: "postExamples",
        missingItems: analysis.missingPostTypes,
        reasoning: "Content types from tweets not represented in post examples",
      })
    }

    return missingContent
  } catch (error) {
    logger.error("[Ensure Character File] Error analyzing Twitter patterns:", error)
    return []
  }
}

// Enhance character file by adding missing content
async function enhanceCharacterFile(
  characterFile: CharacterFile,
  missingContent: MissingContent[],
  data: CharacterFileData,
): Promise<CharacterFile> {
  const enhanced = { ...characterFile }

  // Process each missing content item
  for (const missing of missingContent) {
    logger.info(
      `[Ensure Character File] Enhancing ${missing.property}${missing.subcategory ? ` (${missing.subcategory})` : ""}: ${missing.reasoning}`,
    )

    try {
      const additions = await generateMissingContent(missing, data)

      // Add to appropriate property
      if (missing.property === "style" && missing.subcategory) {
        enhanced.style[missing.subcategory].push(...additions)
      } else if (missing.property !== "style") {
        ;(enhanced[missing.property] as string[]).push(...additions)
      }

      // Add small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 1000))
    } catch (error) {
      logger.error(
        `[Ensure Character File] Failed to generate content for ${missing.property}:`,
        error,
      )
    }
  }

  return enhanced
}

// Generate missing content using LLM
async function generateMissingContent(
  missing: MissingContent,
  data: CharacterFileData,
): Promise<string[]> {
  const prompt = buildGenerationPrompt(missing, data)

  const response = await callLLM<string[]>(prompt, {
    maxTokens: 3000,
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    zodSchema: z.array(z.string()),
  })

  if (!response) {
    logger.error("No response from LLM for content generation")
    return []
  }
  return Array.isArray(response) ? response : []
}

// Build prompt for generating missing content
function buildGenerationPrompt(missing: MissingContent, data: CharacterFileData): string {
  const baseContext = `
User: ${data.onboarding.name}
Industry: ${data.onboarding.industry || "Not specified"}
Background: ${data.onboarding.background || "Not specified"}
Service: ${data.onboarding.serviceDescription || "Not specified"}
${data.linkedinProfile ? `LinkedIn Position: ${data.linkedinProfile.position}` : ""}
  `.trim()

  const missingItems = missing.missingItems.join(", ")

  switch (missing.property) {
    case "bio":
      return `Add biographical statements about: ${missingItems}

${baseContext}

Generate 1-2 concise biographical statements that incorporate the missing information naturally. Each should be 1-2 sentences.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "knowledge":
      return `Add knowledge areas for: ${missingItems}

${baseContext}

Generate 2-4 specific knowledge areas related to the missing items. Make them concrete and actionable.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "topics":
      return `Add discussion topics for: ${missingItems}

${baseContext}

Generate 2-4 topics they would discuss related to the missing items.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "lore":
      return `Add background/lore elements for: ${missingItems}

${baseContext}

Generate 1-2 lore statements that incorporate the missing information in an interesting way.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "style":
      return `Add ${missing.subcategory} style guidelines for: ${missingItems}

${baseContext}

Generate 1-2 style guidelines that capture how they communicate regarding the missing elements.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "adjectives":
      return `Add descriptive adjectives for: ${missingItems}

${baseContext}

Generate 2-3 adjectives that describe their personality/communication style related to the missing traits.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    case "postExamples":
      return `Generate post examples for: ${missingItems}

${baseContext}

Generate 1-2 example posts they might create about the missing content types.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

    default:
      return `Generate content for ${missing.property}: ${missingItems}

${baseContext}

Generate appropriate content for this property.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`
  }
}

// Helper function to check if content is covered (simple keyword matching)
function isContentCovered(contentArray: string[], targetContent: string): boolean {
  const normalizedTarget = targetContent.toLowerCase()
  const searchTerms = normalizedTarget.split(/\s+/).filter((term) => term.length > 2)

  const allContent = contentArray.join(" ").toLowerCase()

  // Content is considered covered if most significant terms are mentioned
  const foundTerms = searchTerms.filter((term) => allContent.includes(term))
  return foundTerms.length >= Math.max(1, Math.floor(searchTerms.length * 0.6))
}
