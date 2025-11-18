import { InferSelectModel } from "@squib/db"
import { charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Style and Structure Builder for LinkedIn Post Generation
 *
 * Handles all style and structure formatting for post generation.
 * Builds consolidated style and structure guidelines from character data.
 */

/**
 * Get style and structure instructions for post generation
 * Retrieves and formats style context from character data
 */
export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  // Get style guidelines
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // Select 3-5 random post structures for variety
  const shuffledStructures = [...postStructure].sort(() => 0.5 - Math.random())
  const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 3) // 3-5 structures

  // Select 2-4 random moods for emotional variety
  const shuffledMoods = [...postMoods].sort(() => 0.5 - Math.random())
  const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 2) // 2-4 moods

  try {
    const stylePrompt = `You are a LinkedIn content strategist creating personalized style and structure guidelines.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll || "No specific general style requirements"}
- Post-specific style: ${stylePost || "No specific post style requirements"}
- Combined guidelines: ${styleGuidelines || "No specific style guidelines"}

AVAILABLE POST STRUCTURES (select and emphasize 3-5):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 2-4 of these emotional tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized style and structure instructions that:
1. MUST follow all character style requirements (don't break any rules)
2. Emphasize 3-5 of the provided post structures as preferred options
3. Incorporate 2-4 of the selected moods to add emotional variety
4. Add variety and randomness to keep posts interesting
5. Include specific guidance on tone, format, and approach
6. Keep instructions concise but actionable (under 200 words)

OUTPUT FORMAT:
Provide a single paragraph of style and structure guidance that feels natural and specific to this character's voice.

EXAMPLE OUTPUT STYLE:
"Focus on direct insights and data-backed analysis with a conversational yet authoritative tone. Prefer technical breakdowns and framework reveals, but occasionally use story-driven posts for emotional connection. Vary between analytical and reflective moods - sometimes be methodical and systematic, other times be more introspective and contemplative. Use 2-3 focused bullet points for complex topics, flowing paragraphs for personal insights. Start with specific observations or metrics, end with actionable takeaways. Avoid generic motivational language - stay grounded in practical expertise."

Generate instructions that feel authentic to this character's established style while adding strategic variety.`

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
      : "Use varied post structures and maintain professional tone with clear, actionable insights."
  } catch (error) {
    logger.warn("Failed to generate style instructions with AI", { 
      error: error instanceof Error ? error.message : String(error)
    })
    // Fallback to basic instructions with random structure and mood selection
    const fallbackStructures = selectedStructures.slice(0, 3).join(", ")
    const fallbackMoods = selectedMoods.slice(0, 2).join(", ")
    return `Style: ${styleGuidelines || "Professional and engaging"}. Structure: Vary between ${fallbackStructures}. Mood: Incorporate ${fallbackMoods} tones. Keep posts clear, actionable, and authentic to your expertise.`
  }
}

const postStructure = [
  "Direct insight: Lead with your main point, then unpack it.",
  "Counterintuitive take: Flip a common belief and show why it’s wrong.",
  "Pattern recognition: Describe a recurring trend and what it reveals.",
  "Framework reveal: Present your mental model or process step by step.",
  "Mini lecture: Teach one concept clearly and compactly.",
  "Principle-driven: Anchor your post on a timeless principle, then apply it.",
  "Reframe the question: Show how changing the question changes the answer.",
  "Industry myth-busting: Debunk an overused buzzword or assumption.",
  "Data-backed insight: Start with a statistic, then analyze its real meaning.",
  "Prediction post: Forecast what’s next, but back it with reasoning.",
  "Law of small things: Explain how tiny factors shape big outcomes.",
  "Mental model: Introduce a named concept (e.g., ‘The Ladder Effect’) and explain it.",
  "Micro trend analysis: Notice something subtle in your niche and extrapolate.",
  "Analogy insight: Use a metaphor to clarify a complex idea.",
  "Tradeoff post: Explore the tension between two valuable things.",
  "Story + lesson: Share a real story, extract one key insight.",
  "Failure reflection: Explain what went wrong and what it taught you.",
  "Before/after mindset: Contrast how you used to think vs now.",
  "Mentor moment: Share a piece of advice someone gave that stuck.",
  "Behind-the-scenes: Show the messy process behind a polished result.",
  "Turning point: Describe a defining career or personal inflection point.",
  "Micro-transformation: A small change that had an outsized effect.",
  "Emotional honesty: Describe a moment of doubt or humility with sincerity.",
  "Gratitude post: Acknowledge a person or event that shaped you.",
  "Day-in-the-life: Reveal your actual work rhythm or rituals.",
  "Unexpected outcome: Start with an assumption, show how reality surprised you.",
  "Problem-exploration: Present a challenge, walk through the solution.",
  "Question-driven: Ask a question, explore answers, share your take.",
  "Technical breakdown: Explain how something works with specific details.",
  "Observation: Notice a pattern, explain why it matters.",
  "Case study: Tell a story with measurable results and lessons.",
  "How-to explainer: Teach a process step by step.",
  "Lessons learned: Summarize key takeaways from an experience.",
  "Comparison post: Contrast two methods, tools, or mindsets.",
  "Timeline reflection: Show evolution over time, with milestones.",
  "Hot take: Share a strong opinion with context and nuance.",
  "Quick tip: Offer one actionable piece of advice.",
  "Metaphor story: Turn a personal anecdote into a broader insight.",
  "Hero’s journey: Start from struggle, end with growth.",
  "Customer spotlight: Showcase a user or client success story.",
  "Mini interview: Quote someone and riff on what they said.",
  "Framework dissection: Take a popular idea apart and reframe it.",
  "Rant with reason: Vent about a frustration and channel it into insight.",
  "Values-first: Share what principle guided a decision or behavior.",
  "Change-of-heart: Explain how your stance evolved on an issue.",
  "Hidden cost: Reveal the downside of something that’s usually praised.",
  "Process reveal: Share the exact workflow you use to achieve something.",
  "Metric deep dive: Focus on one number, explain what it means and why.",
  "Tool or technique: Highlight a practical method that others can apply.",
  "Open question: Ask your network to weigh in on a dilemma.",
  "Crowdsourced wisdom: Summarize what others taught you about a topic.",
  "Milestone reflection: Celebrate a moment, but focus on lessons not vanity.",
  "Curiosity thread: Explore something you don’t fully understand yet.",
  "Skeptical inquiry: Challenge hype or buzzwords with curiosity, not cynicism.",
  "Field notes: Share what you’re observing in real time.",
  "Evolution of thinking: Map your intellectual journey on a topic.",
  "Micro-case study: Highlight a tiny but telling example.",
  "Practice post: Share what you’re currently experimenting with.",
  "Analytical teardown: Examine a company, product, or trend deeply.",
  "Common mistake: Point out a widespread error and show the fix.",
  "Surprising connection: Link two unrelated fields or ideas.",
  "Quote reflection: Start from a quote, extract your interpretation.",
  "One-line wisdom: Build an entire post around a single short truth.",
  "First principles: Strip a concept back to its fundamental logic.",
  "Ethical dilemma: Pose a morally complex situation and unpack it.",
  "Origin story: Explain how you got into your field or passion.",
  "Defining moment: Recall a single experience that shaped your worldview.",
  "Unsung skill: Shine light on an ability people undervalue.",
  "Mini case against: Argue against a popular framework or fad.",
  "Learning log: Summarize what you’ve learned recently.",
  "Iterative insight: Share what changed after trying something multiple times.",
  "Then vs now: Compare your beginner self to your current mindset.",
  "Tension post: Present two valid sides and explore the gray area.",
  "Shift in vocabulary: Explain how words changed your thinking.",
  "Parallel insight: Draw from another field to illustrate your point.",
  "Observation post: Start from something you noticed today.",
  "Systems thinking: Explain how small parts interact to form a larger whole.",
  "Behind-the-numbers: Humanize a dataset or statistic.",
  "Myth origin: Explore where a misconception came from.",
  "In defense of: Advocate for an unpopular but defensible view.",
  "Concept simplification: Take something complex and make it intuitive.",
  "Comparative teardown: Examine two approaches to the same problem.",
  "Metacognitive post: Talk about how you think, not just what you think.",
  "Long-game perspective: Show why something slow is valuable.",
  "Cultural analogy: Connect your point to film, music, or art.",
  "Hard truth: Say something uncomfortable but constructive.",
  "Guideline breakdown: Explain one of your personal rules and why it works.",
  "Behind-the-build: Document how you built something specific.",
  "Community reflection: Talk about what you’ve learned from your peers.",
  "Naive question: Admit something you don’t know and explore it aloud.",
  "From theory to action: Bridge abstract ideas with practical application.",
  "Human behavior post: Analyze why people act a certain way.",
  "Constraint insight: Show how limits improve creativity or focus.",
  "Mini synthesis: Combine several ideas into one takeaway.",
  "Philosophical zoom-out: Step back from details to meaning.",
  "Repetition insight: What changed when you did the same thing repeatedly?",
  "Contrast story: Two people, two choices, one lesson.",
  "Moment of clarity: Describe an insight that hit suddenly.",
  "Inversion thinking: Ask the opposite question to gain perspective.",
  "Slow realization: Talk about something that took years to finally ‘click’.",
  "Niche wisdom: Share something only practitioners in your field would know.",
  "Invisible work: Highlight the labor behind outcomes people take for granted.",
]

const postMoods = [
  // Reflective / Thoughtful
  "Curious",
  "Reflective",
  "Nostalgic",
  "Introspective",
  "Grateful",
  "Humbled",
  "Earnest",
  "Calm",
  "Gentle",
  "Melancholic",

  // Energized / Motivational
  "Driven",
  "Ambitious",
  "Encouraging",
  "Optimistic",
  "Playful",
  "Inspired",
  "Empowered",
  "Hopeful",
  "Upbeat",
  "Ebullient",

  // Analytical / Rational
  "Pragmatic",
  "Inquisitive",
  "Skeptical",
  "Systematic",
  "Objective",
  "Methodical",
  "Cautiously optimistic",
  "Analytical",
  "Neutral",
  "Empirical",

  // Provocative / Contrarian
  "Defiant",
  "Challenging",
  "Blunt",
  "Disruptive",
  "Provocative",
  "Irritated",
  "Impatient with nonsense",
  "Sarcastic but fair",
  "Jaded yet hopeful",
  "Cynical but constructive",

  // Emotional / Vulnerable
  "Honest",
  "Raw",
  "Vulnerable",
  "Tender",
  "Confessional",
  "Cathartic",
  "Bittersweet",
  "Courageous",
  "Hope-through-pain",
  "Relieved",

  // Philosophical / Abstract
  "Wondering",
  "Speculative",
  "Existential",
  "Contemplative",
  "Meditative",
  "Absurdist",
  "Playfully deep",
  "Detached but observant",
  "Searching",
  "Mystical curiosity",

  // Critical / Grounded
  "Sober",
  "Measured",
  "Sardonic",
  "World-weary",
  "Disillusioned but learning",
  "Matter-of-fact",
  "Dryly humorous",
  "Grounded",
  "Realistic",
  "Stoic",

  // Relational / Human
  "Empathetic",
  "Appreciative",
  "Collaborative",
  "Admiring",
  "Protective",
  "Generous",
  "Warm",
  "Supportive",
  "Connected",
  "Inviting",

  // Creative / Playful
  "Whimsical",
  "Inventive",
  "Playfully skeptical",
  "Experimental",
  "Imaginative",
  "Artistic",
  "Improvisational",
  "Offbeat",
  "Lighthearted",
  "Curiosity-drunk",

  // Gritty / Real
  "Frustrated",
  "Tired but persistent",
  "Burned but rebuilding",
  "Hard-won optimism",
  "Real-talk",
  "Battle-tested",
  "Gritty",
  "Scrappy",
  "Resilient",
  "Dogged",

  // Strategic / Advisory
  "Mentorial",
  "Coaching",
  "Guiding",
  "Calibrated",
  "Measured confidence",
  "Teaching through story",
  "Encouraging discipline",
  "Constructively critical",
  "Precision-focused",
  "Long-game minded",
]
