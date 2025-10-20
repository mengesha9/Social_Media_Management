import { InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"

export interface PromptTemplateData {
  character: InferSelectModel<typeof charactersTable>
  selectedTopic: string | null
  selectedAdjective: string | null
  useAllTopicsAndAdjectives: boolean
  userContent?: string
  imageContext?: string
  memoryInstructions: string
  styleAndStructureInstructions: string
  minLength: number
  maxLength: number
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

  if (data.useAllTopicsAndAdjectives) {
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

  return `You are ${character.name}, creating a LinkedIn post that reflects your professional expertise and unique perspective.

<character>
  <name>${character.name}</name>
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

${data.styleAndStructureInstructions.length > 0 ? `<style_and_structure>\n${data.styleAndStructureInstructions}\n</style_and_structure>` : ""}

${data.imageContext ? `\n<images>\n${data.imageContext}\n</images>` : ""}

<task>
${focusInstruction} 
</task>

<linkedin_requirements>
- Write a LinkedIn post in ${character.name}'s voice and style
- The post should demonstrate professional expertise and provide value
- CRITICAL: Follow all constraints and avoid patterns mentioned in the constraints section
- CRITICAL: Pay attention to topic preferences and style guidelines from user feedback
- Use insights from your bio, lore, and areas of expertise
- LinkedIn posts should be professional yet personable, insightful yet accessible
- Length: ${data.minLength}-${data.maxLength} characters (LinkedIn's optimal range)
- DO NOT copy or closely paraphrase the recent posts listed above
- First think about what you want to communicate, then write the post
- Make the post valuable for professionals in your network
- Apply the rules listed above and avoid the patterns mentioned
- Track which rules you applied and which patterns you avoided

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

Respond with your post, thought process, and metadata about rules applied and patterns avoided. When responding about rules applied and patterns avoided, respond with a single dimensional list.`
}
