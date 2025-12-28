import { charactersTable, InferSelectModel, KnowledgeGroundingMode } from "@squib/db"
import logger from "@squib/logger"

export interface PromptTemplateData {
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
  knowledgeMode?: KnowledgeGroundingMode | "off"
  toneDistribution?: {
    professional: number
    conversational: number
    educational: number
    inspirational: number
    playful: number
    philosophical: number
    tactical: number
  } | null
  activePresetName?: string
  recentPosts?: string[]
}

export function getPromptTemplate(data: PromptTemplateData) {
  const { character } = data

  // Process character data
  const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
  const loreText = character.lore?.join(" ") || ""
  const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""

  // Get style guidelines
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // Handle topics and adjectives based on mode
  let topicsText: string
  let adjectivesText: string
  let focusInstruction: string

  // Check if daily topics are set and active (same as Twitter/Reddit)
  const hasDailyTopics = data.dailyTopics && data.dailyTopics.length > 0

  if (hasDailyTopics) {
    // Daily topics override normal topic selection
    // Use Fisher-Yates shuffle for true randomization (same as Twitter)
    const shuffledTopics = [...data.dailyTopics!]
    for (let i = shuffledTopics.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[shuffledTopics[i], shuffledTopics[j]] = [shuffledTopics[j], shuffledTopics[i]]
    }

    // Log shuffling for debugging (same as Twitter)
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
          `✅ LINKEDIN POST - Found engagement guideline for "${shuffledTopics[0]}": "${engagementGuideline}"`,
        )
      } else {
        logger.info(`❌ LINKEDIN POST - No engagement guideline found for "${shuffledTopics[0]}"`)
      }
    }

    topicsText = shuffledTopics.join(", ")
    adjectivesText = character.adjectives?.join(", ") || ""

    const guidelineSuffix = engagementGuideline
      ? `\n\nENGAGEMENT GUIDELINE for "${shuffledTopics[0]}": ${engagementGuideline}`
      : ""

    // Build CRITICAL instruction with first shuffled topic (LinkedIn professional tone)
    if (data.imageContext) {
      focusInstruction = data.userContent
        ? `CRITICAL - DAILY TOPIC FOCUS: Share your professional insights on "${shuffledTopics[0]}" - this is your content focus area for today. Your post MUST have "${shuffledTopics[0]}" as the PRIMARY subject. Write about the images in relation to ${shuffledTopics[0]}, along with this context: "${data.userContent}". Provide value to your professional network with your expertise on ${shuffledTopics[0]}.${guidelineSuffix}`
        : `CRITICAL - DAILY TOPIC FOCUS: Share your professional insights on "${shuffledTopics[0]}" - this is your content focus area for today. Your post MUST have "${shuffledTopics[0]}" as the PRIMARY subject. Write about the images in relation to ${shuffledTopics[0]}. Provide value to your professional network with your expertise on ${shuffledTopics[0]}.${guidelineSuffix}`
    } else {
      focusInstruction = data.userContent
        ? `CRITICAL - DAILY TOPIC FOCUS: Share your professional insights on "${shuffledTopics[0]}" - this is your content focus area for today. Your post MUST have "${shuffledTopics[0]}" as the PRIMARY and CENTRAL subject. Write about: "${data.userContent}" in direct relation to ${shuffledTopics[0]}. Provide value to your professional network with your expertise specifically on ${shuffledTopics[0]}.${guidelineSuffix}`
        : `CRITICAL - DAILY TOPIC FOCUS: Share your professional insights on "${shuffledTopics[0]}" - this is your content focus area for today. Your post MUST have "${shuffledTopics[0]}" as the PRIMARY and CENTRAL subject. Use your professional experience and knowledge to provide valuable insights specifically about ${shuffledTopics[0]} to your network. Do NOT write about other topics.

Available daily topics (for context): ${shuffledTopics.join(", ")}
Your professional expertise areas (secondary): ${character.topics?.join(", ") || "general"}

This is your content focus - make it valuable and professional.${guidelineSuffix}`
    }
  } else if (data.useAllTopicsAndAdjectives) {
    topicsText = character.topics?.join(", ") || " "
    adjectivesText = character.adjectives?.join(", ") || ""

    if (data.imageContext) {
      focusInstruction = data.userContent
        ? `Create a post about the images I'm sharing along with this context: "${data.userContent}". Use your expertise and perspective to provide valuable insights about the images.`
        : "Create a post about the images I'm sharing. Use your expertise and perspective to provide valuable insights about what you see."
    } else {
      focusInstruction = data.userContent
        ? `Create a post about: "${data.userContent}". Use your expertise and perspective to provide valuable insights on this topic.`
        : "Create a post on any topic that interests you."
    }
  } else {
    topicsText = data.selectedTopic || ""
    adjectivesText = data.selectedAdjective || ""
    focusInstruction = `Create a post about "${data.selectedTopic}" with a ${data.selectedAdjective} tone/perspective.`
  }

  const knowledgeRequirements =
    data.knowledgeMode && data.knowledgeMode !== "off"
      ? `
- ${
          data.knowledgeMode === "strict"
            ? "STRICT: Every factual statement must include the corresponding [KB#] marker from <document_knowledge>."
            : "If you use any <document_knowledge> facts, include the matching [KB#] marker in the post copy."
        }
- Record every [KB#] marker you used in the "knowledgeCitations" output array (or [] if none)`
      : ""

  // Build tone distribution guidance if preset is active
  const toneGuidance =
    data.toneDistribution && data.activePresetName
      ? `
<tone_preset>
Active Preset: "${data.activePresetName}"

CRITICAL TONE REQUIREMENTS - You MUST blend these tones in your writing according to the specified percentages:

${data.toneDistribution.professional > 0 ? `• ${data.toneDistribution.professional}% Professional (Corporate, concise, authoritative tone)` : ""}
${data.toneDistribution.conversational > 0 ? `• ${data.toneDistribution.conversational}% Conversational (Approachable, relatable, friendly tone)` : ""}
${data.toneDistribution.educational > 0 ? `• ${data.toneDistribution.educational}% Educational (Informative, structured, clear teaching tone)` : ""}
${data.toneDistribution.inspirational > 0 ? `• ${data.toneDistribution.inspirational}% Inspirational (Motivational, storytelling, uplifting tone)` : ""}
${data.toneDistribution.playful > 0 ? `• ${data.toneDistribution.playful}% Playful (Lighthearted, witty, humorous touches)` : ""}
${data.toneDistribution.philosophical > 0 ? `• ${data.toneDistribution.philosophical}% Philosophical (Reflective, abstract, contemplative depth)` : ""}
${data.toneDistribution.tactical > 0 ? `• ${data.toneDistribution.tactical}% Tactical (Instructional, bullet-driven, actionable steps)` : ""}

HOW TO APPLY THIS BLEND:
- Think of each percentage as the "weight" that tone should have in your post
- Higher percentages mean more emphasis on that tone's characteristics
- Lower percentages mean subtle hints or touches of that tone
- The post should feel like a natural blend, not sections with different tones
- Example: If 30% Professional and 30% Conversational, balance formal expertise with approachable language
- Example: If 20% Educational and 10% Inspirational, teach clearly while adding motivational elements

This tone blend defines your voice for this post. Apply it consistently throughout.
</tone_preset>
`
      : ""

  return `You are ${character.name}, creating a LinkedIn post that reflects your professional expertise and unique perspective.

<character>
  <name>${character.name}</name>
  <bio>${bioText}</bio>
  <lore>${loreText}</lore>
  <topics>${topicsText}</topics>
  <adjectives>${adjectivesText}</adjectives>
  <style_guidelines>${styleGuidelines}</style_guidelines>
</character>

${toneGuidance}

<post_examples>
${postExamples}
</post_examples>

${data.memoryInstructions.length > 0 ? `<memories>\n${data.memoryInstructions}\n</memories>` : ""}

${
  data.ephemeralContext
    ? `
<current_context>
CRITICAL: The following reflects ${character.name}'s current circumstances and recent activities.
You MUST explicitly reference or mention this context in your post - make it a clear part of your content.

${data.ephemeralContext}

This context is temporary and time-sensitive. Incorporate it directly into your post content.
DO NOT ignore this context - it should be visible in what you write.
</current_context>
`
    : ""
}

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

${data.documentKnowledgeBlock ? `${data.documentKnowledgeBlock}\n` : ""}

<task>
${focusInstruction} 
</task>

<linkedin_requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should demonstrate professional expertise and provide value
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- CRITICAL: You must NOT use the same opening hook, sentence structure, or topic angle as posts in <recent_posts>. Your new post must be distinct.
- Use insights from your bio, lore, and areas of expertise
- LinkedIn posts should be professional yet personable, insightful yet accessible
- Length: ${data.minLength}-${data.maxLength} characters (LinkedIn's optimal range)
- DO NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
- Make the post valuable for professionals in your network
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided
${knowledgeRequirements}

LinkedIn-specific formatting:
- Use line breaks for readability
- Consider using emojis sparingly for visual appeal
- Ask engaging questions to encourage discussion
- Share actionable insights or unique perspectives
- Build authority while remaining approachable

GENERAL STYLE REQUIREMENTS (Use most of these):
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists in social media posts.
• SHOULD use data and examples to support claims when possible.
• SHOULD use "you" and "your" to directly address the reader.
• AVOID using em dashes (—) anywhere in your response. Use only commas, periods, or other standard punctuation. If you need to connect ideas, use a period or a semicolon, but never an em dash.
• AVOID constructions like "...not just this, but also this".
• AVOID metaphors and clichés.
• AVOID generalizations.
• AVOID common setup language in any sentence, including: in conclusion, in closing, etc.
• AVOID output warnings or notes, just the output requested.
• AVOID unnecessary adjectives and adverbs.
• AVOID hashtags.
• AVOID semicolons.
• AVOID markdown.
• AVOID asterisks.
• AVOID these words: "can, may, just, that, very, really, literally, actually, certainly, probably, basically, could, maybe, delve, embark, enlightening, esteemed, shed light, craft, crafting, imagine, realm, game-changer, unlock, discover, skyrocket, abyss, not alone, in a world where, revolutionize, disruptive, utilize, utilizing, dive deep, tapestry, illuminate, unveil, pivotal, intricate, elucidate, hence, furthermore, realm, however, harness, exciting, groundbreaking, cutting-edge, remarkable, it, remains to be seen, glimpse into, navigating, landscape, stark, testament, in summary, in conclusion, moreover, boost, skyrocketing, opened up, powerful, inquiries, ever-evolving
</linkedin_requirements>

Respond with your post, thought process, knowledgeCitations array, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
}
