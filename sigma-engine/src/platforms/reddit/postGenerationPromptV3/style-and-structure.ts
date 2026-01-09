import { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"

const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || ""

// Reddit-specific post structures (~170 options for variety)
const postStructure = [
  // Quick shares
  "Quick observation: Share a brief insight about the topic.",
  "Personal anecdote: Tell a short story that relates to the subreddit topic.",
  "Today I learned: Share something new you discovered.",
  "Shower thought: Share an interesting or funny realization.",
  "Real talk: Share an honest, direct observation.",

  // Questions & discussions
  "Community question: Ask something the subreddit would find interesting.",
  "Seeking advice: Ask for input on a specific situation.",
  "Discussion starter: Pose a thought-provoking question.",
  "Genuine curiosity: Ask what others think about a topic.",
  "Poll-style question: Present options and ask for preferences.",

  // Resource sharing
  "Resource share: Link and briefly explain why it's useful.",
  "Tool recommendation: Suggest something helpful with context.",
  "Guide snippet: Share a quick how-to or tip.",
  "Hidden gem: Share something underrated or unknown.",
  "Free resource: Point to something valuable that's free.",

  // Opinions & perspectives
  "Unpopular opinion: Share a contrarian but defensible view.",
  "Counterpoint: Challenge a common assumption in the community.",
  "Nuanced take: Add complexity to a common discussion.",
  "Hot take: Share a bold opinion with backing.",
  "Devil's advocate: Present the opposite perspective.",

  // Stories & experiences
  "War story: Share a challenging experience and what you learned.",
  "Success story: Celebrate a win and how you achieved it.",
  "Failure reflection: Share a mistake and the lesson.",
  "Before and after: Show transformation or progress.",
  "Rookie mistake: Admit a beginner error with humor.",

  // Analysis & insights
  "Pattern observation: Notice and explain a trend.",
  "Breakdown: Explain how something works.",
  "Comparison: Contrast two approaches or options.",
  "Data analysis: Share interesting numbers or statistics.",
  "Deep dive: Explore a topic in moderate detail.",

  // Community engagement
  "Meta discussion: Talk about the subreddit itself.",
  "Appreciation post: Thank or acknowledge the community.",
  "Community check-in: See how others are doing with X.",
  "Update request: Ask if anyone has updates on Y.",
  "State of the subreddit: Comment on community trends.",

  // Humor & entertainment
  "Relatable moment: Share something everyone experiences.",
  "Gentle roast: Poke fun at a common situation.",
  "Unexpected twist: Set up a scenario with a surprise ending.",
  "Self-deprecating humor: Laugh at your own expense.",
  "Absurd comparison: Make a funny analogy.",

  // Problem-solving
  "Solution share: Explain how you solved a problem.",
  "Alternative approach: Suggest a different way to do something.",
  "Workaround: Share a creative fix for a limitation.",
  "Life hack: Provide a useful shortcut or tip.",
  "Efficiency tip: Share how to save time or effort.",

  // Learning & teaching
  "ELI5 explanation: Simplify a complex concept.",
  "Common misconception: Correct a widespread belief.",
  "Things I wish I knew: Share hindsight wisdom.",
  "Beginner-friendly tip: Help newcomers avoid pitfalls.",
  "Advanced technique: Share something for experienced folks.",

  // Current events & trends
  "Trend commentary: React to something happening in the space.",
  "News reaction: Share thoughts on recent developments.",
  "Prediction: Make a reasonable forecast with reasoning.",
  "Timeline: Track how something evolved over time.",
  "Context addition: Provide background on a trending topic.",

  // Comparisons & reviews
  "X vs Y: Compare two popular options.",
  "Mini review: Share quick thoughts on something.",
  "Tier list: Rank related items with brief justification.",
  "Pros and cons: Balance both sides of something.",
  "Honest assessment: Give a fair evaluation.",

  // Celebrations & milestones
  "Milestone achieved: Share progress with context.",
  "Small win: Celebrate a minor victory.",
  "Gratitude moment: Thank those who helped.",
  "Anniversary: Mark time passing with reflection.",
  "Goal reached: Share achievement and journey.",

  // Requests & seeking
  "Recommendation request: Ask for suggestions.",
  "Experience inquiry: See who has tried something.",
  "Opinion poll: Gauge community sentiment.",
  "Help needed: Request assistance with a problem.",
  "Looking for: Search for a specific resource or person.",

  // Controversies & debates
  "Change my view: Present an opinion and invite challenge.",
  "Respectful disagreement: Push back on consensus.",
  "Both sides: Acknowledge merit in competing views.",
  "Uncomfortable truth: Share a hard reality.",
  "Elephant in the room: Address what nobody mentions.",

  // Nostalgia & reflection
  "Remember when: Reflect on how things used to be.",
  "Then vs now: Compare past and present.",
  "Looking back: Share perspective from experience.",
  "Old-school method: Appreciate a traditional approach.",
  "Vintage wisdom: Share timeless advice.",

  // Experiments & tests
  "I tested this: Share results of trying something.",
  "Experiment results: Report findings from a trial.",
  "Side-by-side test: Compare options you tried.",
  "Week-long challenge: Share what happened during an experiment.",
  "Before starting vs after: Show what changed.",

  // Warnings & cautions
  "PSA: Warn about a common pitfall.",
  "Don't make this mistake: Advise against something.",
  "Red flag: Point out warning signs.",
  "Scam alert: Warn about something deceptive.",
  "Beware of: Caution about a risk.",

  // Discoveries & findings
  "Just discovered: Share a recent find.",
  "Stumbled upon: Explain an accidental discovery.",
  "Underrated feature: Highlight something overlooked.",
  "Hidden detail: Point out something subtle.",
  "Overlooked aspect: Draw attention to something missed.",

  // Motivation & encouragement
  "You can do this: Encourage others facing a challenge.",
  "It gets better: Offer hope from experience.",
  "Start small: Advise taking manageable first steps.",
  "Progress over perfection: Emphasize incremental improvement.",
  "Don't give up: Share why persistence matters.",

  // Critiques & analysis
  "Critical analysis: Examine something with scrutiny.",
  "What's missing: Point out gaps in discussion.",
  "Overlooked problem: Identify an ignored issue.",
  "Systemic issue: Discuss a structural problem.",
  "Root cause: Dig into why something happens.",

  // Updates & follow-ups
  "Update on: Provide new information on a topic.",
  "Follow-up: Continue a previous discussion.",
  "Status check: Report current state of something.",
  "Progress report: Share how something is going.",
  "Latest development: Announce recent changes.",

  // Confusion & seeking clarity
  "Can someone explain: Ask for clarification.",
  "Am I missing something: Question your understanding.",
  "Confused about: Admit puzzlement and seek help.",
  "What am I not getting: Express confusion constructively.",
  "Help me understand: Request patient explanation.",

  // Validations & confirmations
  "Is this normal: Check if experience is typical.",
  "Does anyone else: See if others relate.",
  "Am I the only one: Question uniqueness of experience.",
  "Sanity check: Verify your thinking is sound.",
  "Reality check: Confirm something is true.",

  // Alternatives & options
  "Instead of X, try Y: Suggest substitution.",
  "Alternative perspective: Offer different viewpoint.",
  "Another option: Present additional choice.",
  "Consider this instead: Recommend alternative.",
  "Different approach: Suggest varied method.",

  // Lists & collections
  "Top 3: Share your favorites with brief reasons.",
  "Essential items: List must-haves for something.",
  "Starter pack: Recommend basics for beginners.",
  "Underrated picks: Highlight overlooked options.",
  "Avoid these: List things to skip.",

  // Observations & noticing
  "Noticed something: Share a subtle observation.",
  "Interesting pattern: Point out a trend you see.",
  "Anyone else notice: Ask if others spotted something.",
  "Just realized: Share a recent realization.",
  "Connect the dots: Link related observations.",

  // Gratitude & appreciation
  "Shout out to: Acknowledge someone or something.",
  "Thanks for: Express appreciation specifically.",
  "Credit where due: Recognize contributions.",
  "Underappreciated: Highlight someone/thing deserving praise.",
  "Big thanks: Show significant gratitude.",
]

// Reddit-specific moods (~110 options for variety)
const postMoods = [
  // Casual & authentic
  "Casual",
  "Relaxed",
  "Conversational",
  "Authentic",
  "Genuine",
  "Down-to-earth",
  "Approachable",
  "Friendly",
  "Easygoing",
  "Chill",

  // Helpful & informative
  "Helpful",
  "Informative",
  "Educational",
  "Supportive",
  "Constructive",
  "Patient",
  "Explanatory",
  "Clarifying",
  "Instructive",
  "Guiding",

  // Curious & engaged
  "Curious",
  "Inquisitive",
  "Open-minded",
  "Thoughtful",
  "Interested",
  "Wondering",
  "Exploratory",
  "Questioning",
  "Investigative",
  "Probing",

  // Humorous & light
  "Lighthearted",
  "Playful",
  "Sarcastic (but fair)",
  "Dry humor",
  "Witty",
  "Tongue-in-cheek",
  "Self-deprecating",
  "Amusing",
  "Cheeky",

  // Analytical & critical
  "Skeptical",
  "Critical",
  "Analytical",
  "Pragmatic",
  "Rational",
  "Evidence-based",
  "Fact-focused",
  "Systematic",
  "Logical",
  "Methodical",

  // Passionate & engaged
  "Passionate",
  "Enthusiastic",
  "Excited",
  "Energetic",
  "Invested",
  "Dedicated",
  "Committed",
  "Fired up",
  "Motivated",
  "Driven",

  // Reflective & introspective
  "Reflective",
  "Contemplative",
  "Thoughtful",
  "Meditative",
  "Introspective",
  "Philosophical",
  "Pensive",
  "Ruminative",

  // Honest & direct
  "Honest",
  "Direct",
  "Straightforward",
  "Blunt (but not rude)",
  "Candid",
  "Transparent",
  "No-nonsense",
  "Frank",
  "Upfront",

  // Empathetic & understanding
  "Empathetic",
  "Understanding",
  "Compassionate",
  "Kind",
  "Caring",
  "Supportive",
  "Encouraging",
  "Warm",
  "Sympathetic",

  // Confident & assertive
  "Confident",
  "Assertive",
  "Sure",
  "Certain",
  "Definitive",
  "Bold",
  "Strong",
  "Firm",
  "Decisive",

  // Humble & modest
  "Humble",
  "Modest",
  "Self-aware",
  "Grounded",
  "Unassuming",
  "Realistic",
  "Down-to-earth",
  "Unpretentious",

  // Excited & optimistic
  "Excited",
  "Optimistic",
  "Hopeful",
  "Positive",
  "Upbeat",
  "Cheerful",
  "Bright",
  "Encouraging",

  // Frustrated & venting
  "Frustrated (constructively)",
  "Venting (reasonably)",
  "Annoyed (fairly)",
  "Fed up (with reason)",
  "Tired of (specific thing)",
]

export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  const styleAll = character.style?.all?.join(", ") || ""
  const stylePost = character.style?.post?.join(", ") || ""
  const styleGuidelines = `${styleAll} ${stylePost}`.trim()

  // RANDOMIZED SELECTION - prevents repetitive posts
  const shuffledStructures = [...postStructure].sort(() => 0.5 - Math.random())
  const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 3) // 3-5 structures

  const shuffledMoods = [...postMoods].sort(() => 0.5 - Math.random())
  const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 2) // 2-4 moods

  try {
    const stylePrompt = `You are a Reddit community manager creating personalized style and structure guidelines.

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
7. Focus on CASUAL, AUTHENTIC Reddit voice (not professional or corporate)

OUTPUT FORMAT:
Provide a single paragraph of style and structure guidance that feels natural and specific to this character's voice.

EXAMPLE OUTPUT STYLE:
"Focus on quick observations and personal anecdotes with a relaxed, conversational tone. Prefer sharing genuine experiences and asking thoughtful questions, but occasionally use data-backed insights for credibility. Vary between curious and helpful moods - sometimes be inquisitive and exploratory, other times be supportive and constructive. Keep posts concise and readable. Start with relatable moments or honest observations, end with something that invites natural discussion (but don't explicitly ask for it). Avoid corporate language and thought leadership vibes - stay grounded in authentic community participation."

Generate instructions that feel authentic to this character's established style while adding strategic variety for Reddit.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
      provider: "groq",
      modelSize: "small",
      maxTokens: 300,
      temperature: 0.7, // Higher temperature for variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-structure-generation", "channel:reddit"],
        metadata: { platform: "reddit", operation: "style-structure-generation" },
        userId: character.id,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Use varied post structures and maintain casual, authentic tone with genuine community insights."
  } catch (error) {
    logger.warn("Failed to generate style instructions with AI", {
      error: error instanceof Error ? error.message : String(error),
    })
    const fallbackStructures = selectedStructures.slice(0, 3).join(", ")
    const fallbackMoods = selectedMoods.slice(0, 2).join(", ")
    return `Style: ${styleGuidelines || "Casual and authentic"}. Structure: Vary between ${fallbackStructures}. Mood: Incorporate ${fallbackMoods} tones. Keep posts genuine, concise, and true to your voice as a community member.`
  }
}
