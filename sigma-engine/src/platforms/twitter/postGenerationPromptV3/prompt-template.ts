import { InferSelectModel, charactersTable } from "@squib/db"
import logger from "@squib/logger"

/**
 * Parameters for building the Twitter post generation prompt
 */
export interface PromptTemplateParams {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  userContent?: string
  ephemeralContext?: string | null
  imageContext?: string
  memoryInstructions: string
  styleAndStructureInstructions: string
  minLength: number
  maxLength: number
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
  documentKnowledgeBlock?: string
  recentPosts?: string[]
}

/**
 * Build the final Twitter post generation prompt V3
 *
 * This template assembles all components into a cohesive prompt for the LLM.
 */
export function getPromptTemplate(data: PromptTemplateParams): string {
  const bioText = Array.isArray(data.character.bio)
    ? data.character.bio.join(" ")
    : data.character.bio
  const loreText = data.character.lore?.join(" ") || ""

  // Handle topics and adjectives based on mode
  let topicsText: string
  let adjectivesText: string
  let focusInstruction: string

  // Check if daily topics are set and active
  const hasDailyTopics = data.dailyTopics && data.dailyTopics.length > 0

  if (hasDailyTopics) {
    // Daily topics override normal topic selection
    // Use Fisher-Yates shuffle for true randomization
    const shuffledTopics = [...data.dailyTopics!]
    for (let i = shuffledTopics.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffledTopics[i], shuffledTopics[j]] = [shuffledTopics[j], shuffledTopics[i]]
    }

    logger.info(`📊 Daily Topics - Original order: [${data.dailyTopics!.join(", ")}]`)
    logger.info(`🔀 Daily Topics - Shuffled order: [${shuffledTopics.join(", ")}]`)
    logger.info(`🎯 Selected Topic (FIRST in shuffled list): "${shuffledTopics[0]}"`)

    // Check for matching engagement rule for the selected topic
    let engagementGuideline = ""
    if (data.dailyEngagementRules && data.dailyEngagementRules.length > 0) {
      const matchingRule = data.dailyEngagementRules.find(
        (rule) => rule.topic.toLowerCase() === shuffledTopics[0].toLowerCase(),
      )
      if (matchingRule) {
        engagementGuideline = matchingRule.guideline
        logger.info(
          `✅ POST - Found engagement guideline for "${shuffledTopics[0]}": "${engagementGuideline}"`,
        )
      } else {
        logger.info(`❌ POST - No engagement guideline found for "${shuffledTopics[0]}"`)
      }
    }

    topicsText = shuffledTopics.join(", ")
    adjectivesText = data.character.adjectives?.join(", ") || ""

    const guidelineSuffix = engagementGuideline
      ? `\n\nENGAGEMENT GUIDELINE for "${shuffledTopics[0]}": ${engagementGuideline}`
      : ""

    if (data.imageContext) {
      focusInstruction = data.userContent
        ? `CRITICAL - DAILY TOPIC REQUIREMENT: You MUST write specifically about "${shuffledTopics[0]}" - this is your required daily topic. Your tweet must have "${shuffledTopics[0]}" as the PRIMARY subject. Write about the images in relation to ${shuffledTopics[0]}, along with this context: "${data.userContent}". Use your voice and knowledge to provide insights about ${shuffledTopics[0]}. Keep it under 280 characters.${guidelineSuffix}`
        : `CRITICAL - DAILY TOPIC REQUIREMENT: You MUST write specifically about "${shuffledTopics[0]}" - this is your required daily topic. Your tweet must have "${shuffledTopics[0]}" as the PRIMARY subject. Write about the images in relation to ${shuffledTopics[0]}. Use your voice and knowledge to provide insights about ${shuffledTopics[0]}. Keep it under 280 characters.${guidelineSuffix}`
    } else {
      focusInstruction = data.userContent
        ? `CRITICAL - DAILY TOPIC REQUIREMENT: You MUST write specifically about "${shuffledTopics[0]}" - this is your required daily topic. Your tweet must have "${shuffledTopics[0]}" as the PRIMARY and CENTRAL subject. Write about: "${data.userContent}" in direct relation to ${shuffledTopics[0]}. Use your voice and knowledge to provide insights specifically about ${shuffledTopics[0]}. Keep it under 280 characters.${guidelineSuffix}`
        : `CRITICAL - DAILY TOPIC REQUIREMENT: You MUST write specifically about "${shuffledTopics[0]}" - this is your required daily topic. Your tweet must have "${shuffledTopics[0]}" as the PRIMARY and CENTRAL subject. Use your voice and knowledge to provide valuable insights specifically about ${shuffledTopics[0]}. Do NOT write about other topics. Keep it under 280 characters.${guidelineSuffix}`
    }
  } else if (data.useAllTopicsAndAdjectives) {
    topicsText = data.character.topics?.join(", ") || ""
    adjectivesText = data.character.adjectives?.join(", ") || ""

    if (data.imageContext) {
      focusInstruction = data.userContent
        ? `Create a tweet about the images I'm sharing along with this context: "${data.userContent}". Keep it under 280 characters and make it engaging.`
        : "Create a tweet about the images I'm sharing. Keep it under 280 characters and make it engaging."
    } else {
      focusInstruction = data.userContent
        ? `Create a tweet about: "${data.userContent}". Keep it under 280 characters and make it engaging.`
        : "Create a tweet on any topic that interests you. Keep it under 280 characters."
    }
  } else {
    topicsText = data.selectedTopic || ""
    adjectivesText = data.selectedAdjective || ""
    focusInstruction = `Create a tweet about "${data.selectedTopic}" with a ${data.selectedAdjective} tone. Keep it under 280 characters.`
  }

  const postExamples = data.character.postExamples?.slice(0, 3).join("\n- ") || ""

  // Get style guidelines
  const styleAll = data.character.style?.all?.join(", ") || ""
  const stylePost = data.character.style?.post?.join(", ") || ""
  const styleGuidelines = [styleAll, stylePost].filter((s) => s).join("; ") || ""

  return `You are ${data.character.name}, creating a Twitter post that reflects your unique voice and perspective.

<character>
  <name>${data.character.name}</name>
  <bio>${bioText}</bio>
  <lore>${loreText}</lore>
  <topics>${topicsText}</topics>
  <adjectives>${adjectivesText}</adjectives>
  <style_guidelines>${styleGuidelines}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${data.memoryInstructions.length > 0 ? `<memories>\n${data.memoryInstructions}\n</memories>` : ""}

${
  data.ephemeralContext
    ? `
<current_context>
CRITICAL: The following reflects ${data.character.name}'s current circumstances and recent activities.
You MUST explicitly reference or mention this context in your tweet - make it a clear part of your post.

${data.ephemeralContext}

This context is temporary and time-sensitive. Incorporate it directly into your tweet content.
DO NOT ignore this context - it should be visible in what you write.
</current_context>
`
    : ""
}

${data.documentKnowledgeBlock ? `${data.documentKnowledgeBlock}\n` : ""}

${data.styleAndStructureInstructions.length > 0 ? `<style_and_structure>\n${data.styleAndStructureInstructions}\n</style_and_structure>` : ""}

${
  data.recentPosts && data.recentPosts.length > 0
    ? `<recent_posts>
These are your most recent posts. CRITICAL: You must NOT repeat these hooks, structures, or angles:
${data.recentPosts.map((post, i) => `${i + 1}. "${post}"`).join("\n")}
</recent_posts>`
    : ""
}

${data.imageContext ? `\n<images>\n${data.imageContext}\n</images>` : ""}

<task>
${focusInstruction}
</task>

<twitter_requirements>
- YOUR TWEET MUST BE LESS THAN 280 CHARACTERS !! CRITICAL
- Write a Twitter post in ${data.character.name}'s voice and style
- The post should be engaging and authentic
- CRITICAL: Follow all constraints and avoid patterns mentioned in memories
- CRITICAL: Pay attention to style and structure guidance above
- CRITICAL: You must NOT use the same opening hook, sentence structure, or topic angle as posts in <recent_posts>. Your new post must be distinct.
- Use insights from your bio, lore, and areas of expertise
- Keep it concise and impactful for Twitter
- Length: ${data.minLength}-${data.maxLength} characters (strict Twitter limits)
- DO NOT copy or closely paraphrase recent tweets
- First think about what you want to communicate, then write the tweet
- Make every character count - be punchy and memorable
- Apply the style rules and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided
- If you use any <document_knowledge> facts, include the corresponding [KB#] marker in the tweet copy
- Record every [KB#] marker you used in the "knowledgeCitations" output array (or [] if none)
- YOUR TWEET MUST BE LESS THAN 280 CHARACTERS !! CRITICAL

Twitter-specific formatting:
- Usually no line breaks (unless intentional for emphasis)
- Minimal or no emojis (unless character-appropriate)
- Direct and conversational tone
- Can be provocative, funny, or thought-provoking
- Should feel spontaneous, not corporate

GENERAL STYLE REQUIREMENTS (Use most of these):
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags, semicolons, markdown, asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving"

Most tweets should be 1-2 sentences max. Sound human and talk like people do on Twitter.
</twitter_requirements>

Respond with your tweet, thought process, knowledgeCitations array, and metadata about rules applied and patterns avoided.`
}
