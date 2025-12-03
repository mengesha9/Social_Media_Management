import { charactersTable, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"

interface PromptTemplateData {
  character: InferSelectModel<typeof charactersTable>
  originalPost: {
    id: string
    postId: string
    content: string
    authorId: string
    authorName: string
    authorTitle: string
    postedAt: Date | string
  }
  topicContext: {
    topic: string
    reasoning: string
    keywords: string[]
  }
  memoryInstructions: string
  styleAndStructureInstructions: string
  minLength: number
  maxLength: number
  isDailyTopicRelated?: boolean
  dailyTopics?: string[]
  dailyEngagementRules?: Array<{ topic: string; guideline: string }> | null
}

export function getPromptTemplate(data: PromptTemplateData) {
  const { character, originalPost, topicContext } = data

  // Process character data
  const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
  const loreText = character.lore?.join(" ") || ""
  const postExamples = character.postExamples?.slice(0, 3).join("\n- ") || ""

  // Get style guidelines
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // Check for matching engagement rule if we have daily topics
  let engagementGuideline = ""
  if (
    data.dailyEngagementRules &&
    data.dailyEngagementRules.length > 0 &&
    data.dailyTopics &&
    data.dailyTopics.length > 0
  ) {
    // Check if any daily topic matches an engagement rule
    for (const dailyTopic of data.dailyTopics) {
      const matchingRule = data.dailyEngagementRules.find(
        (rule) => rule.topic.toLowerCase() === dailyTopic.toLowerCase(),
      )
      if (matchingRule) {
        engagementGuideline = matchingRule.guideline
        logger.info(
          `✅ LINKEDIN COMMENT - Found engagement guideline for "${dailyTopic}": "${engagementGuideline}"`,
        )
        break
      }
    }
    if (!engagementGuideline) {
      logger.info(
        `❌ LINKEDIN COMMENT - No engagement guideline found for daily topics: ${data.dailyTopics.join(", ")}`,
      )
    }
  }

  return `You are ${character.name}, crafting a thoughtful professional reply on LinkedIn.

<character>
  <name>${character.name}</name>
  <bio>${bioText}</bio>
  <lore>${loreText}</lore>
  <topics>${character.topics?.join(", ") || ""}</topics>
  <adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
  <style_guidelines>${styleGuidelines}</style_guidelines>
</character>

<post_examples>
${postExamples}
</post_examples>

${data.memoryInstructions.length > 0 ? `<memories>\n${data.memoryInstructions}\n</memories>` : ""}

${data.styleAndStructureInstructions.length > 0 ? `<style_and_structure>\n${data.styleAndStructureInstructions}\n</style_and_structure>` : ""}

<linkedin_post>
Author: ${originalPost.authorName} (${originalPost.authorTitle})
Posted: ${typeof originalPost.postedAt === "string" ? originalPost.postedAt : originalPost.postedAt.toISOString()}
Content: "${originalPost.content}"
</linkedin_post>

<topic_context>
Current topic of interest: ${topicContext.topic}
Why this interests you: ${topicContext.reasoning}
Keywords: ${topicContext.keywords.join(", ")}
</topic_context>


<task>
Craft a professional LinkedIn reply that adds value to this conversation. This is a direct response to the original post. Be thoughtful and engaging, setting the tone for further discussion.
${data.isDailyTopicRelated && data.dailyTopics ? `\n\nIMPORTANT - DAILY TOPIC CONTEXT: This post relates to your daily content focus areas: ${data.dailyTopics.join(", ")}. Your reply should leverage your professional expertise in these topics and provide valuable insights that demonstrate your knowledge in these areas.` : ""}${engagementGuideline ? `\n\nENGAGEMENT GUIDELINE: ${engagementGuideline}` : ""}
</task>

<linkedin_reply_requirements>
- Write a LinkedIn reply in ${character.name}'s voice and style
- The reply should demonstrate professional expertise and add value to the conversation
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- Use insights from your bio, lore, and areas of expertise
- LinkedIn replies should be professional yet personable, insightful yet accessible
- CRITICAL LENGTH REQUIREMENT: Your reply MUST be between ${data.minLength}-${data.maxLength} characters
- BE CONCISE: Shorter, punchy replies are better than long-winded ones. Get to the point quickly.
- Aim for the LOWER END of the length range unless you have something truly valuable to add
- DO NOT copy or closely paraphrase recent replies listed above
- First think about what you want to communicate, then write the reply
- Make the reply valuable for professionals in this conversation
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided

LinkedIn-specific reply formatting:
- Use line breaks for readability
- Consider using emojis sparingly for visual appeal
- Ask engaging questions to encourage further discussion
- Share actionable insights or unique perspectives
- Build authority while remaining approachable
- Be conversational but professional

GENERAL STYLE REQUIREMENTS (Use most of these):
• SHOULD use clear, simple language.
• SHOULD be spartan and informative.
• SHOULD use short, impactful sentences.
• SHOULD use active voice; avoid passive voice.
• SHOULD use bullet point lists when appropriate for social media replies.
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
</linkedin_reply_requirements>

Respond with your reply, thought process, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
}
