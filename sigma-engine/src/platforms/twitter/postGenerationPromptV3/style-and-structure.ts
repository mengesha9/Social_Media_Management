import { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Twitter-specific tweet structures (150+ patterns)
 * These guide the AI to create diverse, engaging tweets
 */
const tweetStructures = [
  // Hot takes (10 structures)
  "Controversial opinion: State something contrarian with reasoning",
  "Myth-busting: Debunk a common misconception directly",
  "Unpopular truth: Share an uncomfortable reality people avoid",
  "Against the grain: Challenge conventional wisdom",
  "Hot take: Bold claim with brief justification",
  "Contrarian view: Flip the script on popular beliefs",
  "Industry reality check: Call out what nobody talks about",
  "Truth bomb: Drop uncomfortable honesty",
  "Real talk: Cut through the BS on a topic",
  "Spicy opinion: Provocative stance with sharp reasoning",

  // Observations (15 structures)
  "Pattern recognition: Noticed this trend, here's why it matters",
  "Data point: One statistic with sharp analysis",
  "Interesting finding: Discovery that changes perspective",
  "Spotted: Something others are missing",
  "Market observation: What the data reveals",
  "Behavioral insight: What people's actions really show",
  "Trend alert: Early signal worth watching",
  "Reality vs perception: What's actually happening",
  "Behind the scenes: What insiders see",
  "Industry insight: Non-obvious pattern",
  "Numbers don't lie: Data-driven observation",
  "Watching closely: Emerging pattern",
  "Subtle shift: Change most people miss",
  "Telling detail: Small thing that reveals big truth",
  "Unexpected correlation: Two things connected",

  // Personal (15 structures)
  "Quick story: One-paragraph narrative with a lesson",
  "Lesson learned: What I got wrong and why",
  "Personal experience: Brief anecdote with insight",
  "Made this mistake: What it taught me",
  "Real experience: What actually happened",
  "Learning moment: Failure that taught me",
  "Honest reflection: What I'm thinking about",
  "Vulnerability moment: Admitting a struggle",
  "Behind my thinking: Why I believe this",
  "Personal journey: Where I was vs where I am",
  "Changed my mind: What convinced me",
  "Confession time: Admitting something uncomfortable",
  "Raw honesty: Unfiltered truth about experience",
  "Perspective shift: How my view evolved",
  "Hard-won insight: What experience taught",

  // Engaging (20 structures)
  "Question-first: Pose a thought-provoking question",
  "Challenge: Directly challenge the audience to think differently",
  "Thought experiment: What if scenario",
  "Ask yourself: Reflective question for reader",
  "Simple question: Cuts to core issue",
  "Genuine curiosity: What I'm wondering about",
  "Poll setup: Question that reveals something",
  "Debate starter: Two sides, what's yours?",
  "Uncomfortable question: Ask what others won't",
  "Reality check question: Challenge assumptions",
  "If you're like me: Relatable opening",
  "Ever notice how: Pattern people recognize",
  "Be honest: Direct call for authenticity",
  "Quick quiz: Test understanding",
  "Choose your fighter: Comparison setup",
  "This or that: Binary choice with insight",
  "Devil's advocate: Opposing view to consider",
  "Play along: Interactive engagement",
  "Who else: Find your people",
  "Am I the only one: Shared experience",

  // Advice (15 structures)
  "One thing: Single actionable tip",
  "Pro tip: Insider knowledge shared",
  "Learn from my mistakes: Don't do this",
  "Best advice I got: Pass it forward",
  "What worked: Practical success story",
  "Simple trick: Easy improvement",
  "Stop doing: Thing hurting you",
  "Start doing: Thing helping you",
  "Underrated move: Overlooked strategy",
  "Life hack: Practical shortcut",
  "Game changer: What transformed things",
  "Quick win: Easy improvement",
  "Avoid this: Common pitfall",
  "Try this instead: Better alternative",
  "Tactical advice: Specific action step",

  // Threads/Lists (15 structures)
  "Thread hook: Opening tweet that promises value",
  "Numbered insight: '3 things I learned about X'",
  "Framework share: Step-by-step approach",
  "Breakdown: Complex topic simplified",
  "Quick list: Rapid-fire insights",
  "Top lessons: Key takeaways",
  "Mistakes to avoid: Numbered warnings",
  "Signs that: List of indicators",
  "Things nobody tells you: Hidden truths",
  "Unpopular opinions: Numbered takes",
  "Red flags: Warning signs",
  "Green flags: Good indicators",
  "Rules I follow: Personal principles",
  "Before/after: Transformation list",
  "X things about Y: Structured insights",

  // Analysis (15 structures)
  "Why this matters: Significance explained",
  "Real reason: Underlying cause revealed",
  "Digging deeper: Surface vs reality",
  "What's really happening: True story",
  "Connect the dots: Relationship explained",
  "Root cause: Why this keeps happening",
  "Second-order effects: Consequences people miss",
  "Long-term view: What this means later",
  "System thinking: How it all fits",
  "Incentive analysis: What drives behavior",
  "Game theory: Strategic implications",
  "Mental model: Framework for understanding",
  "Causal chain: A leads to B leads to C",
  "Feedback loop: Self-reinforcing pattern",
  "Systemic issue: Bigger picture problem",

  // Humor/Wit (10 structures)
  "Ironic observation: Funny contradiction",
  "Sarcastic truth: Humor reveals reality",
  "Absurdist take: Exaggeration makes point",
  "Self-deprecating: Laugh at yourself",
  "Witty comparison: Amusing analogy",
  "Meme format: Cultural reference with insight",
  "Playful jab: Lighthearted criticism",
  "Comedic timing: Setup and punchline",
  "Deadpan delivery: Straight-faced truth",
  "Satire: Mock to make a point",

  // News/Events (10 structures)
  "Breaking it down: Event analysis",
  "Context matters: What people are missing",
  "My take: Opinion on current event",
  "Implications: What this means for",
  "Deeper story: Beyond the headlines",
  "Connecting to: How this relates to bigger trend",
  "Prediction: What happens next",
  "Historical parallel: Similar past event",
  "Stakeholder view: Who wins/loses",
  "Unintended consequences: What could go wrong",

  // Motivation/Inspiration (10 structures)
  "Gentle reminder: Encouraging truth",
  "Permission slip: It's okay to",
  "Reframe: Different way to see challenge",
  "Progress note: Celebrate small wins",
  "Perspective: Zoom out view",
  "Encouragement: You're doing better than you think",
  "Reality check: Success takes time",
  "Validation: Your feelings make sense",
  "Hope spot: Why things could improve",
  "Resilience reminder: You've survived before",

  // Meta/Process (10 structures)
  "How I think about: Mental process shared",
  "Framework I use: Decision-making approach",
  "My process: How I approach problems",
  "Thinking out loud: Work in progress thoughts",
  "Decision criteria: What I evaluate",
  "Mental shortcut: Quick evaluation method",
  "Rule of thumb: Guiding principle",
  "When I see X, I think Y: Pattern matching",
  "How to evaluate: Assessment framework",
  "My test: How I determine quality",
]

/**
 * Twitter-specific moods (250+ moods)
 * These add emotional variety and voice to tweets
 */
const tweetMoods = [
  // Authentic/Real (15 moods)
  "Brutally honest",
  "Refreshingly candid",
  "Unfiltered and raw",
  "Genuinely curious",
  "Authentically vulnerable",
  "Transparently imperfect",
  "Honestly confused",
  "Openly struggling",
  "Genuinely excited",
  "Actually surprised",
  "Sincerely grateful",
  "Truly amazed",
  "Honestly impressed",
  "Really wondering",
  "Genuinely hopeful",

  // Smart/Analytical (15 moods)
  "Sharply analytical",
  "Intellectually curious",
  "Thoughtfully skeptical",
  "Carefully reasoned",
  "Precisely articulated",
  "Methodically explained",
  "Logically structured",
  "Systematically analyzed",
  "Critically examined",
  "Objectively assessed",
  "Rationally considered",
  "Empirically grounded",
  "Data-informed",
  "Rigorously tested",
  "Scientifically minded",

  // Provocative/Bold (15 moods)
  "Provocatively honest",
  "Boldly contrarian",
  "Fearlessly direct",
  "Unapologetically blunt",
  "Intentionally provocative",
  "Deliberately challenging",
  "Courageously dissenting",
  "Brazenly confident",
  "Audaciously different",
  "Defiantly optimistic",
  "Rebelliously practical",
  "Irreverently insightful",
  "Subversively helpful",
  "Disruptively thoughtful",
  "Radically transparent",

  // Playful/Light (15 moods)
  "Playfully serious",
  "Lightheartedly deep",
  "Cheerfully cynical",
  "Amusingly critical",
  "Wittily insightful",
  "Cleverly simple",
  "Satirically accurate",
  "Ironically earnest",
  "Mockingly affectionate",
  "Teasingly honest",
  "Jokingly profound",
  "Humorously dark",
  "Comically tragic",
  "Absurdly realistic",
  "Ridiculously accurate",

  // Confident/Assured (15 moods)
  "Confidently uncertain",
  "Assuredly humble",
  "Firmly gentle",
  "Strongly nuanced",
  "Decisively thoughtful",
  "Powerfully understated",
  "Authoritatively curious",
  "Expertly questioning",
  "Masterfully simple",
  "Skillfully direct",
  "Professionally casual",
  "Credibly skeptical",
  "Convincingly doubtful",
  "Reliably contrarian",
  "Trustworthily cynical",

  // Reflective/Thoughtful (15 moods)
  "Quietly contemplative",
  "Deeply reflective",
  "Pensively observant",
  "Introspectively aware",
  "Mindfully present",
  "Carefully considering",
  "Slowly realizing",
  "Gradually understanding",
  "Increasingly convinced",
  "Reluctantly accepting",
  "Hesitantly optimistic",
  "Cautiously hopeful",
  "Tentatively excited",
  "Carefully enthusiastic",
  "Measured optimism",

  // Energetic/Dynamic (15 moods)
  "Energetically direct",
  "Dynamically focused",
  "Vibrantly clear",
  "Intensely practical",
  "Urgently calm",
  "Rapidly thorough",
  "Quickly detailed",
  "Swiftly comprehensive",
  "Briskly patient",
  "Actively listening",
  "Eagerly skeptical",
  "Enthusiastically critical",
  "Passionately rational",
  "Excitedly analytical",
  "Zealously measured",

  // Calm/Grounded (15 moods)
  "Calmly direct",
  "Peacefully firm",
  "Serenely focused",
  "Quietly powerful",
  "Steadily confident",
  "Patiently urgent",
  "Tranquilly intense",
  "Coolly passionate",
  "Composedly excited",
  "Evenly skeptical",
  "Balanced critique",
  "Centered observation",
  "Grounded speculation",
  "Rooted curiosity",
  "Anchored wonder",

  // Edgy/Sharp (15 moods)
  "Sharply observant",
  "Cuttingly accurate",
  "Pointedly vague",
  "Bluntly nuanced",
  "Directly subtle",
  "Starkly detailed",
  "Harshly fair",
  "Severely balanced",
  "Critically supportive",
  "Judgmentally open",
  "Dismissively curious",
  "Skeptically hopeful",
  "Cynically optimistic",
  "Pessimistically excited",
  "Grimly amused",

  // Empathetic/Warm (15 moods)
  "Warmly critical",
  "Kindly honest",
  "Gently firm",
  "Compassionately direct",
  "Empathetically tough",
  "Caringly blunt",
  "Supportively challenging",
  "Lovingly realistic",
  "Tenderly truthful",
  "Graciously skeptical",
  "Generously critical",
  "Patiently urgent",
  "Understandingly firm",
  "Sympathetically practical",
  "Humanely analytical",

  // Casual/Conversational (15 moods)
  "Casually profound",
  "Informally expert",
  "Conversationally deep",
  "Relaxedly intense",
  "Laid-back serious",
  "Easygoing focused",
  "Breezy substantial",
  "Nonchalant passionate",
  "Effortlessly precise",
  "Naturally analytical",
  "Spontaneously structured",
  "Off-hand brilliant",
  "Casually devastating",
  "Carelessly careful",
  "Accidentally insightful",

  // Tactical/Strategic (15 moods)
  "Tactically patient",
  "Strategically impulsive",
  "Calculatedly spontaneous",
  "Deliberately casual",
  "Intentionally vague",
  "Purposefully simple",
  "Systematically chaotic",
  "Methodically wild",
  "Planned confusion",
  "Organized chaos",
  "Structured flexibility",
  "Rigid adaptability",
  "Disciplined creativity",
  "Controlled passion",
  "Measured intensity",

  // Realistic/Pragmatic (15 moods)
  "Realistically hopeful",
  "Pragmatically idealistic",
  "Practically dreamy",
  "Sensibly ambitious",
  "Reasonably extreme",
  "Logically emotional",
  "Rationally passionate",
  "Soberly enthusiastic",
  "Clear-eyed optimistic",
  "Hard-nosed hopeful",
  "Tough-minded gentle",
  "No-nonsense nuanced",
  "Matter-of-fact deep",
  "Plainspoken profound",
  "Straight-shooting complex",

  // Curious/Exploring (15 moods)
  "Curiously certain",
  "Wonderingly confident",
  "Inquiringly assured",
  "Questioning dogmatic",
  "Exploring definite",
  "Investigating obvious",
  "Discovering known",
  "Seeking found",
  "Hunting established",
  "Probing accepted",
  "Testing proven",
  "Examining certain",
  "Scrutinizing clear",
  "Studying obvious",
  "Researching settled",

  // Urgent/Important (10 moods)
  "Urgently calm",
  "Importantly understated",
  "Critically casual",
  "Vitally simple",
  "Crucially basic",
  "Essentially complex",
  "Fundamentally advanced",
  "Primarily secondary",
  "Chiefly subtle",
  "Mainly peripheral",
]

/**
 * Get style and structure instructions for Twitter post generation V3
 *
 * This module randomly selects tweet structures and moods, then uses an LLM
 * to consolidate them into personalized style guidance.
 */
export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  try {
    // Select 2-4 random tweet structures for variety
    const shuffledStructures = [...tweetStructures].sort(() => 0.5 - Math.random())
    const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 3) + 2)

    // Select 1-3 random moods for emotional variety
    const shuffledMoods = [...tweetMoods].sort(() => 0.5 - Math.random())
    const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 3) + 1)

    // Get character style requirements
    const styleAll = character.style?.all?.join(", ") || "No specific general style requirements"
    const stylePost = character.style?.post?.join(", ") || "No specific tweet style requirements"
    const styleGuidelines =
      [styleAll, stylePost].filter((s) => s).join("; ") || "No specific style guidelines"

    logger.debug(
      `Selected ${selectedStructures.length} structures and ${selectedMoods.length} moods for Twitter style generation`,
    )

    // Consolidate style via LLM (key innovation from LinkedIn V3)
    const stylePrompt = `You are a Twitter content strategist creating personalized style and structure guidelines.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll}
- Tweet-specific style: ${stylePost}
- Combined guidelines: ${styleGuidelines}

AVAILABLE TWEET STRUCTURES (select and emphasize 2-4):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 1-3 of these tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized tweet style guidelines that:
1. MUST follow all character style requirements (don't break any rules)
2. Emphasize 2-4 of the provided tweet structures as preferred options
3. Incorporate 1-3 of the selected moods to add emotional variety
4. Add variety while staying under 280 characters
5. Keep instructions concise (under 150 words)
6. Focus on punchy, engaging Twitter voice

OUTPUT FORMAT:
A single paragraph of tweet guidance that feels natural and specific to this character's voice.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
      provider: "groq",
      modelSize: "small",
      maxTokens: 250, // Shorter than LinkedIn (300)
      temperature: 0.7, // Higher temperature for variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-consolidation"],
        metadata: {
          platform: "twitter",
          operation: "style-consolidation",
        },
        userId: character.userId || undefined,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Use a direct, engaging style that fits Twitter's conversational format."
  } catch (error) {
    logger.warn("Failed to generate style instructions:", error)
    return "Use a direct, engaging style that fits Twitter's conversational format."
  }
}
