import { InferSelectModel, charactersTable } from "@squib/db"
import logger from "@squib/logger"

/**
 * Tweet context for reply generation
 */
export interface TweetContext {
  authorName: string
  authorHandle: string
  content: string
  timestamp: Date
}

/**
 * Topic context for reply generation
 */
export interface TopicContext {
  topic: string
  reasoning: string
  keywords: string[]
}

/**
 * Parameters for building the Twitter reply generation prompt
 */
export interface ReplyPromptTemplateParams {
  character: InferSelectModel<typeof charactersTable>
  originalTweet: TweetContext
  topicContext: TopicContext
  memoryInstructions: string
  styleAndStructureInstructions: string
  minLength: number
  maxLength: number
  dailyTopics?: string[] | null
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
}

/**
 * Build the final Twitter reply generation prompt V3
 *
 * This template assembles all components for reply generation.
 */
export function getReplyPromptTemplate(data: ReplyPromptTemplateParams): string {
  const bioText = Array.isArray(data.character.bio)
    ? data.character.bio.join(" ")
    : data.character.bio
  const loreText = data.character.lore?.join(" ") || ""

  const postExamples = data.character.postExamples?.slice(0, 3).join("\n- ") || ""

  // Get style guidelines
  const styleAll = data.character.style?.all?.join(", ") || ""
  const stylePost = data.character.style?.post?.join(", ") || ""
  const styleGuidelines = [styleAll, stylePost].filter((s) => s).join("; ") || ""

  // Handle topics based on daily topics or normal topics
  let topicsText: string
  if (data.dailyTopics && data.dailyTopics.length > 0) {
    topicsText = data.dailyTopics.join(", ")
  } else {
    topicsText = data.character.topics?.join(", ") || ""
  }

  // Check if there's a matching engagement rule for the current topic
  let engagementGuideline = ""
  if (
    data.dailyEngagementRules &&
    data.dailyEngagementRules.length > 0 &&
    data.topicContext.topic
  ) {
    const matchingRule = data.dailyEngagementRules.find(
      (rule) => rule.topic.toLowerCase() === data.topicContext.topic.toLowerCase(),
    )
    if (matchingRule) {
      engagementGuideline = matchingRule.guideline
      logger.info(
        `✅ REPLY - Found engagement guideline for "${data.topicContext.topic}": "${engagementGuideline}"`,
      )
    } else {
      logger.info(`❌ REPLY - No engagement guideline found for "${data.topicContext.topic}"`)
    }
  }

  return `You are ${data.character.name}, crafting a thoughtful reply on Twitter.

<character>
  <name>${data.character.name}</name>
  <bio>${bioText}</bio>
  <lore>${loreText}</lore>
  <topics>${topicsText}</topics>
  <adjectives>${data.character.adjectives?.join(", ") || ""}</adjectives>
  <style_guidelines>${styleGuidelines}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${data.memoryInstructions.length > 0 ? `<memories>\n${data.memoryInstructions}\n</memories>` : ""}

${data.styleAndStructureInstructions.length > 0 ? `<style_and_structure>\n${data.styleAndStructureInstructions}\n</style_and_structure>` : ""}

<original_tweet>
Author: @${data.originalTweet.authorHandle} (${data.originalTweet.authorName})
Posted: ${data.originalTweet.timestamp.toISOString()}
Content: "${data.originalTweet.content}"
</original_tweet>

<topic_context>
Current topic of interest: ${data.topicContext.topic}
Why this interests you: ${data.topicContext.reasoning}
Keywords: ${data.topicContext.keywords.join(", ")}
</topic_context>

<task>
Craft an authentic Twitter reply that adds value to this conversation. Be genuine and engaging.
${data.dailyTopics && data.dailyTopics.length > 0 ? `\n\nIMPORTANT: You have daily topics set: ${data.dailyTopics.join(", ")}. If this tweet relates to any of these topics, prioritize engaging with it and incorporate your knowledge about these topics in your reply.` : ""}
${engagementGuideline ? `\n\nENGAGEMENT GUIDELINE for "${data.topicContext.topic}": ${engagementGuideline}` : ""}
</task>

<twitter_reply_requirements>
- YOUR REPLY MUST BE LESS THAN 280 CHARACTERS !! CRITICAL
- CRITICAL: START your reply with @${data.originalTweet.authorHandle} to tag the original author
- Write a reply in ${data.character.name}'s voice and style
- The reply should be authentic and add value to the conversation
- CRITICAL: Follow all constraints and avoid patterns mentioned in memories
- CRITICAL: Pay attention to style and structure guidance above
- Use insights from your bio, lore, and areas of expertise
- Keep it conversational and genuine for Twitter
- Length: ${data.minLength}-${data.maxLength} characters (strict Twitter limits including the @mention)
- DO NOT copy or closely paraphrase recent replies
- First think about what you want to communicate, then write the reply
- Make it valuable and authentic - replies should feel natural
- Apply the style rules and avoid the patterns mentioned
- YOUR REPLY MUST BE LESS THAN 280 CHARACTERS !! CRITICAL

Twitter reply formatting:
- MUST start with @${data.originalTweet.authorHandle} followed by your message
- Usually no line breaks (unless needed for clarity)
- Minimal or no emojis (unless character-appropriate)
- Direct and conversational tone
- Can agree, disagree, ask questions, or add insight
- Should feel like a natural conversation
- Be concise but meaningful

GENERAL STYLE REQUIREMENTS (Use most of these):
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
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

Replies should be authentic and conversational. Sound human and talk like people do on Twitter.
</twitter_reply_requirements>

Respond with your reply, thought process, and metadata about rules applied and patterns avoided.`
}
