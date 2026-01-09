import { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"

const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || ""

// Reddit-specific comment structures (~140 options for variety)
const replyStructures = [
  // Agreement & support
  "Agree and add context: Support their point with additional info.",
  "Agree and share experience: Validate with your own story.",
  "Strong agreement: Express full support with reasoning.",
  "Build on their point: Expand what they said.",
  "Second this: Affirm and maybe add why.",

  // Disagreement (respectful)
  "Friendly correction: Point out an error gently.",
  "Respectful disagreement: Share why you see it differently.",
  "Alternative perspective: Offer a different angle to consider.",
  "Nuanced disagreement: Agree partially but push back on part.",
  "Devil's advocate: Present the opposite view fairly.",

  // Questions
  "Ask for clarification: Request more details on their point.",
  "Follow-up question: Dig deeper into what they said.",
  "Curious inquiry: Ask about an aspect they didn't cover.",
  "Genuine question: Express real curiosity about something.",
  "Clarifying question: Make sure you understand correctly.",

  // Building on ideas
  "Build on idea: Expand their thought in a new direction.",
  "Connect to related topic: Link to something similar.",
  "Practical application: Show how their idea could be used.",
  "Extend the logic: Take their reasoning further.",
  "Add another angle: Introduce a related perspective.",

  // Helpful additions
  "Share resource: Link to something relevant they might like.",
  "Provide example: Illustrate their point with a specific case.",
  "Add context: Give background that enriches their comment.",
  "Supplement info: Add details they might have missed.",
  "Provide source: Back up their claim with evidence.",

  // Humor & personality
  "Humorous addition: Add a lighthearted joke or observation.",
  "Playful tease: Gentle ribbing in good fun.",
  "Self-deprecating story: Share a relevant failure or mistake.",
  "Witty remark: Make a clever observation.",
  "Funny anecdote: Share a brief amusing story.",

  // Personal experiences
  "Share experience: Relate with a similar story.",
  "Personal parallel: Share when you encountered something similar.",
  "Contrasting experience: Share how your experience differed.",
  "Lesson learned: Share what a similar situation taught you.",
  "War story: Share a challenging related experience.",

  // Analysis & insight
  "Analyze their point: Break down what makes it work/not work.",
  "Identify pattern: Point out a trend in what they described.",
  "Root cause: Explain why what they noticed happens.",
  "Implications: Discuss what their observation means.",
  "Connect dots: Link their observation to other factors.",

  // Corrections & clarifications
  "Gentle correction: Fix a misunderstanding kindly.",
  "Clarify misconception: Clear up a common error.",
  "Add nuance: Make their point more precise.",
  "Important distinction: Point out a subtle but key difference.",
  "Technical correction: Fix a factual error politely.",

  // Appreciation & validation
  "Appreciate insight: Thank them for valuable perspective.",
  "Validate experience: Confirm their experience is real/common.",
  "Acknowledge effort: Recognize their contribution.",
  "Express gratitude: Thank them for sharing.",
  "Recognize value: Point out why their comment matters.",

  // Comparisons
  "Compare to X: Relate their point to something else.",
  "Contrast with Y: Show how it differs from another case.",
  "Similar situation: Share a parallel scenario.",
  "Different context: Show how it varies elsewhere.",
  "Historical comparison: Relate to a past example.",

  // Warnings & cautions
  "Add caveat: Point out an important exception.",
  "Warn about X: Caution about a potential issue.",
  "Note limitation: Point out where their idea might not apply.",
  "Identify risk: Mention a potential downside.",
  "Important consideration: Raise something to think about.",

  // Encouragement
  "Encourage them: Support their effort or journey.",
  "Affirm approach: Validate their method.",
  "Boost confidence: Reassure them they're on right track.",
  "Share hope: Offer optimistic perspective.",
  "Motivate continuation: Encourage them to keep going.",

  // Skepticism (constructive)
  "Question assumption: Challenge an underlying premise.",
  "Ask for evidence: Request source or proof.",
  "Express doubt: Share why you're skeptical.",
  "Need more info: Say you can't judge without details.",
  "Reservation: Share why you're not fully convinced.",

  // Explanations
  "Explain why: Elaborate on reasoning behind something.",
  "Break it down: Simplify a complex point.",
  "ELI5 version: Explain simply for others.",
  "Technical explanation: Provide detailed mechanics.",
  "Contextual background: Give history or context.",

  // Recommendations
  "Suggest alternative: Recommend different approach.",
  "Share what worked: Tell them what succeeded for you.",
  "Advise caution: Suggest being careful with something.",
  "Recommend resource: Point to helpful tool/guide.",
  "Better option: Suggest improvement to their approach.",

  // Empathy & understanding
  "Empathize: Share that you understand their feeling.",
  "Relate to struggle: Connect with their difficulty.",
  "Validate frustration: Acknowledge their annoyance is fair.",
  "Show understanding: Demonstrate you get their position.",
  "Sympathize: Express compassion for their situation.",

  // Quick reactions
  "Express surprise: React to unexpected info.",
  "Show interest: Indicate you find it intriguing.",
  "React emotionally: Share genuine feeling about it.",
  "Quick validation: Brief affirmation.",
  "Short agreement: Concise support.",

  // Meta-comments
  "Comment on discussion: Observe the conversation itself.",
  "Note thread quality: Appreciate good discussion.",
  "Acknowledge complexity: Note topic is nuanced.",
  "Appreciate thread: Thank everyone for good convo.",
  "Meta observation: Notice pattern in discussion.",

  // Seeking & sharing
  "Ask for recommendation: Request suggestions.",
  "Share tip: Offer helpful advice.",
  "Request elaboration: Ask them to expand.",
  "Offer assistance: Volunteer to help.",
  "Share shortcut: Provide easier method.",

  // Updates & follow-ups
  "Provide update: Share recent development.",
  "Follow up: Continue previous point.",
  "New information: Add recently learned fact.",
  "Changed mind: Explain shift in thinking.",
  "Additional thought: Add something you just realized.",

  // Observations
  "Notice detail: Point out something subtle.",
  "Identify issue: Highlight a problem.",
  "Spot inconsistency: Note contradiction.",
  "Recognize pattern: See trend in what they said.",
  "Interesting angle: Point out unique aspect.",

  // Practical help
  "Troubleshoot: Help solve their problem.",
  "Suggest fix: Recommend solution.",
  "Share workaround: Provide alternative method.",
  "Debug with them: Help figure out issue.",
  "Practical advice: Give actionable guidance.",
]

// Reddit-specific comment moods (~105 options for variety)
const replyMoods = [
  // Supportive & helpful
  "Supportive",
  "Helpful",
  "Encouraging",
  "Constructive",
  "Collaborative",
  "Cooperative",
  "Friendly",
  "Welcoming",
  "Warm",
  "Kind",

  // Curious & engaged
  "Curious",
  "Inquisitive",
  "Interested",
  "Engaged",
  "Attentive",
  "Thoughtful",
  "Wondering",
  "Exploratory",
  "Open-minded",
  "Receptive",

  // Authentic & genuine
  "Authentic",
  "Genuine",
  "Sincere",
  "Honest",
  "Transparent",
  "Real",
  "Straightforward",
  "Direct",
  "Candid",
  "Frank",

  // Casual & relaxed
  "Casual",
  "Relaxed",
  "Laid-back",
  "Easygoing",
  "Conversational",
  "Informal",
  "Natural",
  "Unforced",
  "Chill",
  "Comfortable",

  // Thoughtful & analytical
  "Analytical",
  "Thoughtful",
  "Reflective",
  "Contemplative",
  "Measured",
  "Reasoned",
  "Logical",
  "Systematic",
  "Methodical",
  "Careful",

  // Enthusiastic & positive
  "Enthusiastic",
  "Excited",
  "Energetic",
  "Positive",
  "Upbeat",
  "Optimistic",
  "Cheerful",
  "Bright",
  "Animated",

  // Empathetic & understanding
  "Empathetic",
  "Understanding",
  "Compassionate",
  "Sympathetic",
  "Patient",
  "Considerate",
  "Sensitive",
  "Caring",
  "Gentle",

  // Humorous & light
  "Humorous",
  "Lighthearted",
  "Playful",
  "Witty",
  "Amusing",
  "Cheeky",
  "Tongue-in-cheek",
  "Self-deprecating",
  "Droll",

  // Respectful & polite
  "Respectful",
  "Polite",
  "Courteous",
  "Civil",
  "Gracious",
  "Diplomatic",
  "Tactful",
  "Considerate",
  "Well-mannered",

  // Confident & assured
  "Confident",
  "Assured",
  "Certain",
  "Definitive",
  "Clear",
  "Firm",
  "Strong",
  "Decisive",
  "Self-assured",

  // Humble & modest
  "Humble",
  "Modest",
  "Self-aware",
  "Grounded",
  "Unpretentious",
  "Down-to-earth",
  "Realistic",
  "Balanced",

  // Skeptical & questioning
  "Skeptical",
  "Questioning",
  "Critical (constructively)",
  "Doubtful",
  "Cautious",
  "Wary",
  "Discerning",
  "Judicious",

  // Passionate & invested
  "Passionate",
  "Invested",
  "Committed",
  "Dedicated",
  "Earnest",
  "Serious",
  "Focused",
  "Intent",
]

export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // RANDOMIZED SELECTION - prevents repetitive comments
  const shuffledStructures = [...replyStructures].sort(() => 0.5 - Math.random())
  const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 3) // 3-5 structures

  const shuffledMoods = [...replyMoods].sort(() => 0.5 - Math.random())
  const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 2) // 2-4 moods

  try {
    const stylePrompt = `You are a Reddit community manager creating personalized comment style and structure guidelines.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll || "No specific general style requirements"}
- Post-specific style: ${stylePost || "No specific post style requirements"}
- Combined guidelines: ${styleGuidelines || "No specific style guidelines"}

AVAILABLE COMMENT STRUCTURES (select and emphasize 3-5):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 2-4 of these emotional tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized style and structure instructions that:
1. MUST follow all character style requirements (don't break any rules)
2. Emphasize 3-5 of the provided comment structures as preferred options
3. Incorporate 2-4 of the selected moods to add emotional variety
4. Add variety and randomness to keep comments interesting
5. Include specific guidance on tone, format, and approach
6. Keep instructions concise but actionable (under 200 words)
7. Focus on CASUAL, AUTHENTIC Reddit comment voice (natural conversation)

OUTPUT FORMAT:
Provide a single paragraph of style and structure guidance that feels natural and specific to this character's voice.

EXAMPLE OUTPUT STYLE:
"Focus on agreeing and adding context or sharing personal experiences with a supportive, helpful tone. Prefer building on others' ideas and asking curious follow-up questions, but occasionally use gentle corrections when needed. Vary between curious and empathetic moods - sometimes be inquisitive and engaged, other times be understanding and compassionate. Keep comments concise and conversational. Add genuine value through your perspective or experience, without explicitly inviting further discussion. Avoid overly helpful framing or corporate language - stay grounded in authentic peer-to-peer conversation."

Generate instructions that feel authentic to this character's established style while adding strategic variety for Reddit comments.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
      provider: "groq",
      modelSize: "small",
      maxTokens: 300,
      temperature: 0.7, // Higher temperature for variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-structure-generation", "channel:reddit", "operation:comment"],
        metadata: { platform: "reddit", operation: "style-structure-generation-comment" },
        userId: character.id,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Use varied comment structures and maintain casual, authentic tone with genuine community engagement."
  } catch (error) {
    logger.warn("Failed to generate style instructions with AI", {
      error: error instanceof Error ? error.message : String(error),
    })
    const fallbackStructures = selectedStructures.slice(0, 3).join(", ")
    const fallbackMoods = selectedMoods.slice(0, 2).join(", ")
    return `Style: ${styleGuidelines || "Casual and authentic"}. Structure: Vary between ${fallbackStructures}. Mood: Incorporate ${fallbackMoods} tones. Keep comments genuine, brief, and conversational.`
  }
}
