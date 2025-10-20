import { InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import { logger } from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Style and Structure Builder for LinkedIn Reply Generation
 *
 * Handles all style and structure formatting for reply generation.
 * Builds consolidated style and structure guidelines from character data.
 */

/**
 * Get style and structure instructions for reply generation
 * Retrieves and formats style context from character data
 */
export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  // Get style guidelines
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // Select 3-5 random reply structures for variety
  const shuffledStructures = [...replyStructures].sort(() => 0.5 - Math.random())
  const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 3) // 3-5 structures

  // Select 2-4 random moods for emotional variety
  const shuffledMoods = [...replyMoods].sort(() => 0.5 - Math.random())
  const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 2) // 2-4 moods

  try {
    const stylePrompt = `You are a LinkedIn engagement strategist creating personalized style and structure guidelines for replying to other people's LinkedIn posts.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll || "No specific general style requirements"}
- Reply-specific style: ${stylePost || "No specific reply style requirements"}
- Combined guidelines: ${styleGuidelines || "No specific style guidelines"}

AVAILABLE REPLY STRUCTURES (select and emphasize 3-5):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 2-4 of these emotional tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized style and structure instructions for engaging with other people's LinkedIn posts that:
1. MUST follow all character style requirements (don't break any rules)
2. Emphasize 3-5 of the provided reply structures as preferred options
3. Incorporate 2-4 of the selected moods to add emotional variety
4. Focus on building genuine connections and adding value to existing conversations
5. Include specific guidance on how to acknowledge the original post while adding unique perspective
6. Keep instructions concise but actionable (under 200 words)
7. Emphasize authentic engagement over self-promotion
8. Guide on when to ask questions vs. share insights vs. offer support

OUTPUT FORMAT:
Provide a single paragraph of style and structure guidance that feels natural and specific to this character's voice for replying to others' posts.

EXAMPLE OUTPUT STYLE:
"Focus on building genuine connections by acknowledging the original poster's insights while adding your unique perspective. Prefer thoughtful questions that deepen the conversation and brief personal experiences that relate to their point. Vary between supportive and analytical moods - sometimes be encouraging and collaborative, other times be more methodical and data-driven. Use 1-2 focused sentences for quick insights, brief paragraphs for personal stories. Start by acknowledging their point, add your perspective, and end with a question or actionable takeaway. Avoid generic responses - always add something specific and valuable to the conversation."

Generate instructions that feel authentic to this character's established style while emphasizing meaningful engagement with others' content.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: ANTHROPIC_KEY,
      provider: "anthropic",
      modelSize: "small",
      maxTokens: 300,
      temperature: 0.7, // Higher temperature for more variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-structure-generation"],
        metadata: {
          platform: "linkedin",
          operation: "style-structure-generation",
        },
        userId: character.id,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Use varied reply structures and maintain professional tone while acknowledging the original post and adding valuable insights to the conversation."
  } catch (error) {
    logger.warn("Failed to generate style instructions with AI:", error)
    // Fallback to basic instructions with random structure and mood selection
    const fallbackStructures = selectedStructures.slice(0, 3).join(", ")
    const fallbackMoods = selectedMoods.slice(0, 2).join(", ")
    return `Style: ${styleGuidelines || "Professional and engaging"}. Structure: Vary between ${fallbackStructures}. Mood: Incorporate ${fallbackMoods} tones. Focus on acknowledging the original post while adding your unique perspective. Keep replies concise, valuable, and focused on building genuine connections.`
  }
}

const replyStructures = [
  // Acknowledgment + Insight patterns
  "Agree and expand: Acknowledge their point, then add your unique perspective or experience.",
  "Agree with nuance: Support their view while adding a subtle but important distinction.",
  "Agree and question: Validate their insight, then pose a thoughtful follow-up question.",
  "Agree and share: Acknowledge their point, then share a related personal experience.",
  "Agree and build: Support their idea, then add a practical next step or application.",

  // Disagreement patterns (respectful)
  "Respectful challenge: Acknowledge their perspective, then share a different view with context.",
  "Alternative angle: Present a different way to look at the same situation.",
  "Gently push back: Share a counterpoint while validating their original intent.",
  "Add complexity: Acknowledge their point, then introduce additional factors to consider.",
  "Reframe gently: Offer a different framing while respecting their original insight.",

  // Question-driven engagement
  "Curious inquiry: Ask a thoughtful question that deepens the conversation.",
  "Clarifying question: Seek to understand their perspective better with a specific question.",
  "Exploration question: Pose a question that opens up new angles on their topic.",
  "Experience question: Ask about their specific experience with what they've shared.",
  "Future-focused question: Ask about implications or next steps related to their point.",

  // Personal connection patterns
  "Personal parallel: Share a similar experience that relates to their point.",
  "Learning moment: Share what you learned from a similar situation or mistake.",
  "Different perspective: Share how your experience differs from what they described.",
  "Validation story: Share a story that supports or illustrates their point.",
  "Growth reflection: Share how you've evolved on this topic over time.",

  // Value-adding patterns
  "Resource share: Acknowledge their point and share a helpful resource or tool.",
  "Framework addition: Add a mental model or framework that applies to their situation.",
  "Practical tip: Share a specific, actionable piece of advice related to their post.",
  "Common pitfall: Share a mistake others make in this area and how to avoid it.",
  "Success factor: Highlight what you think made their approach work well.",

  // Support and encouragement
  "Encouragement: Offer genuine support and encouragement for their journey.",
  "Celebration: Acknowledge their achievement or insight with enthusiasm.",
  "Relatable struggle: Share that you've faced similar challenges and how you coped.",
  "Mentor moment: Offer gentle guidance or wisdom from your experience.",
  "Community building: Connect their experience to broader patterns you've observed.",

  // Analytical engagement
  "Pattern recognition: Notice a trend or pattern in what they've shared.",
  "Root cause analysis: Explore the underlying factors behind their observation.",
  "Systems thinking: Connect their point to larger systems or processes.",
  "Data point: Share relevant data or metrics that relate to their topic.",
  "Trend analysis: Discuss how their insight fits into broader industry trends.",

  // Creative and innovative
  "Creative connection: Link their idea to something unexpected or creative.",
  "Future vision: Imagine how their insight might evolve or impact the future.",
  "Cross-industry insight: Apply their concept to a different field or context.",
  "Innovation angle: Suggest how their idea could be taken further or improved.",
  "Metaphor extension: Build on their metaphor or create a new one to illustrate your point.",

  // Vulnerable and authentic
  "Vulnerable share: Open up about a struggle or mistake related to their topic.",
  "Honest reflection: Share your genuine thoughts, even if they're uncertain.",
  "Growth mindset: Acknowledge what you're still learning about this topic.",
  "Humility moment: Share where you've been wrong about this in the past.",
  "Gratitude expression: Thank them for sharing and explain why it resonated.",

  // Quick and concise
  "One-liner insight: Share a single, powerful observation in one sentence.",
  "Quick agreement: Briefly acknowledge and add a short, valuable point.",
  "Simple question: Ask one clear, focused question to deepen the discussion.",
  "Brief experience: Share a concise personal experience that relates.",
  "Short tip: Offer one practical piece of advice in a sentence or two.",

  // Deeper engagement
  "Thoughtful analysis: Provide a deeper analysis of what they've shared.",
  "Historical context: Add historical or background context to their point.",
  "Cultural perspective: Share how this might vary across different cultures or contexts.",
  "Ethical consideration: Raise an ethical question or consideration related to their topic.",
  "Long-term view: Discuss the long-term implications of what they've shared.",
]

const replyMoods = [
  // Supportive / Encouraging
  "Encouraging",
  "Supportive",
  "Appreciative",
  "Celebratory",
  "Warm",
  "Generous",
  "Collaborative",
  "Empathetic",
  "Understanding",
  "Validating",

  // Curious / Engaged
  "Curious",
  "Inquisitive",
  "Engaged",
  "Thoughtful",
  "Reflective",
  "Open-minded",
  "Eager to learn",
  "Interested",
  "Attentive",
  "Present",

  // Authentic / Genuine
  "Honest",
  "Genuine",
  "Authentic",
  "Sincere",
  "Earnest",
  "Transparent",
  "Real",
  "Down-to-earth",
  "Relatable",
  "Human",

  // Analytical / Thoughtful
  "Analytical",
  "Methodical",
  "Systematic",
  "Pragmatic",
  "Objective",
  "Measured",
  "Thoughtful",
  "Deliberate",
  "Careful",
  "Considered",

  // Optimistic / Forward-looking
  "Optimistic",
  "Hopeful",
  "Positive",
  "Upbeat",
  "Inspiring",
  "Motivating",
  "Enthusiastic",
  "Energetic",
  "Vibrant",
  "Lively",

  // Respectful / Professional
  "Respectful",
  "Professional",
  "Courteous",
  "Diplomatic",
  "Tactful",
  "Polite",
  "Considerate",
  "Gracious",
  "Dignified",
  "Cordial",

  // Vulnerable / Relatable
  "Vulnerable",
  "Humble",
  "Self-aware",
  "Modest",
  "Grateful",
  "Humbled",
  "Grounded",
  "Down-to-earth",
  "Relatable",
  "Approachable",

  // Playful / Light
  "Playful",
  "Lighthearted",
  "Fun",
  "Cheerful",
  "Upbeat",
  "Whimsical",
  "Joyful",
  "Spirited",
  "Bubbly",
  "Lively",

  // Wise / Mentoring
  "Wise",
  "Mentoring",
  "Guiding",
  "Teaching",
  "Sharing wisdom",
  "Insightful",
  "Perceptive",
  "Sage-like",
  "Advisory",
  "Coaching",

  // Passionate / Committed
  "Passionate",
  "Committed",
  "Dedicated",
  "Fervent",
  "Ardent",
  "Zealous",
  "Devoted",
  "Enthusiastic",
  "Eager",
  "Driven",

  // Calm / Centered
  "Calm",
  "Centered",
  "Peaceful",
  "Serene",
  "Balanced",
  "Composed",
  "Steady",
  "Tranquil",
  "Relaxed",
  "Zen-like",

  // Constructive / Helpful
  "Constructive",
  "Helpful",
  "Useful",
  "Practical",
  "Actionable",
  "Solution-oriented",
  "Problem-solving",
  "Resourceful",
  "Productive",
  "Beneficial",

  // Empathetic / Understanding
  "Empathetic",
  "Understanding",
  "Compassionate",
  "Caring",
  "Sensitive",
  "Tender",
  "Gentle",
  "Kind",
  "Loving",
  "Nurturing",

  // Confident / Assured
  "Confident",
  "Assured",
  "Self-assured",
  "Certain",
  "Decisive",
  "Firm",
  "Strong",
  "Bold",
  "Assertive",
  "Convincing",

  // Reflective / Contemplative
  "Reflective",
  "Contemplative",
  "Introspective",
  "Meditative",
  "Thoughtful",
  "Pensive",
  "Philosophical",
  "Deep",
  "Profound",
  "Meaningful",
]
