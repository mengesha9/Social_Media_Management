import { InferSelectModel, charactersTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Twitter-specific reply structures (80+ patterns)
 * These guide the AI to create engaging, authentic replies
 */
const replyStructures = [
  // Agreement patterns (10 structures)
  "Quick agree: Brief agreement with one added thought",
  "Agree and question: Support their point, ask follow-up",
  "Agree and expand: Build on their idea with new angle",
  "Enthusiastic support: Show genuine excitement for their point",
  "Nuanced agreement: Agree but add subtle distinction",
  "Strong co-sign: Emphatic agreement with personal validation",
  "Yes, and: Agreement that adds complementary insight",
  "Exactly right: Confirm their point with brief reinforcement",
  "Truth: Simple validation with slight elaboration",
  "This: Ultra-brief agreement with context",

  // Disagreement patterns (10 structures)
  "Friendly push-back: Respectfully disagree in one sentence",
  "Alternative view: Offer different perspective briefly",
  "Gentle correction: Fix misconception kindly",
  "Respectful dissent: Disagree while acknowledging their point",
  "Not quite: Soften disagreement with nuance",
  "Different experience: Share contrasting perspective",
  "Counterpoint: Opposing view with reasoning",
  "Actually: Direct but friendly correction",
  "Small caveat: Minor disagreement on specifics",
  "Push back gently: Challenge without hostility",

  // Engagement patterns (15 structures)
  "Quote and riff: Quote their tweet, add your take",
  "Build on: Add one layer to their observation",
  "Extend the thought: Take their idea further",
  "Connect the dots: Link to related concept",
  "Real-world example: Illustrate their point",
  "Add context: Provide relevant background",
  "Amplify: Make their point stronger",
  "Reframe: Same idea, different angle",
  "Practical application: How to use their insight",
  "Synthesize: Combine with related idea",
  "Zoom out: Bigger picture view",
  "Zoom in: Specific detail or case",
  "Historical parallel: Similar past situation",
  "Future implication: What this means next",
  "Different domain: Same pattern elsewhere",

  // Personal patterns (10 structures)
  "Quick story: One-sentence experience that relates",
  "Share similar: 'Same here' with brief context",
  "Lesson from experience: What you learned about this",
  "Personal data point: Your specific observation",
  "Relatable moment: Shared experience",
  "Been there: Empathy with brief context",
  "In my case: Personal example",
  "Lived this: Direct experience shared",
  "Just did this: Recent relevant experience",
  "Learned this the hard way: Cautionary tale",

  // Question patterns (10 structures)
  "Curious question: One pointed question",
  "Challenge question: Question their premise gently",
  "Clarifying question: Seek understanding",
  "Rhetorical question: Question that makes point",
  "Genuine curiosity: Authentic question",
  "Devil's advocate: Question from opposite view",
  "Practical question: About implementation",
  "What if: Explore scenario",
  "How would: Ask about approach",
  "Why do you think: Probe reasoning",

  // Value-adding patterns (10 structures)
  "Pro tip: Add actionable advice",
  "Watch out for: Warning about pitfall",
  "Try this: Specific suggestion",
  "Resource share: Link or recommendation",
  "Tactical add: Practical detail",
  "Quick hack: Useful shortcut",
  "Learned this from: Attribution with insight",
  "One thing that helped me: Specific advice",
  "Avoid this mistake: Warning from experience",
  "Easy win: Simple improvement",

  // Supportive patterns (10 structures)
  "Encouragement: Supportive comment",
  "Validation: Confirm their experience",
  "Appreciation: Thank them for insight",
  "Recognition: Acknowledge their work",
  "Props: Give them credit",
  "Well said: Compliment their articulation",
  "Needed this: Express gratitude",
  "Important point: Highlight significance",
  "Underrated take: Call out value",
  "More people need to hear this: Amplify message",

  // Humorous patterns (5 structures)
  "Witty addition: Funny observation",
  "Self-deprecating: Laugh at yourself",
  "Playful jab: Lighthearted tease",
  "Absurdist take: Humorous exaggeration",
  "Ironic twist: Unexpected humor",

  // Meta patterns (5 structures)
  "This thread: Comment on the conversation",
  "Love this energy: Comment on their style",
  "The way you explain this: Meta compliment",
  "This format: Appreciate their approach",
  "Your timing: Comment on relevance",
]

/**
 * Twitter-specific reply moods (200+ moods)
 * These add emotional variety and authentic voice to replies
 */
const replyMoods = [
  // Supportive/Encouraging (20 moods)
  "Genuinely supportive",
  "Warmly encouraging",
  "Enthusiastically positive",
  "Kindly affirming",
  "Authentically uplifting",
  "Sincerely appreciative",
  "Generously praising",
  "Thoughtfully validating",
  "Empathetically understanding",
  "Compassionately present",
  "Graciously acknowledging",
  "Respectfully admiring",
  "Humbly grateful",
  "Openly appreciative",
  "Wholeheartedly backing",
  "Fully endorsing",
  "Strongly agreeing",
  "Completely aligned",
  "Totally resonating",
  "Deeply relating",

  // Curious/Engaged (20 moods)
  "Genuinely curious",
  "Actively engaged",
  "Thoughtfully inquiring",
  "Intellectually interested",
  "Authentically wondering",
  "Openly exploring",
  "Deeply fascinated",
  "Keenly attentive",
  "Carefully considering",
  "Seriously pondering",
  "Intently listening",
  "Curiously probing",
  "Investigatively asking",
  "Exploratively thinking",
  "Inquisitively wondering",
  "Analytically examining",
  "Critically questioning",
  "Thoughtfully challenging",
  "Constructively pushing",
  "Productively debating",

  // Authentic/Genuine (20 moods)
  "Refreshingly honest",
  "Disarmingly candid",
  "Transparently real",
  "Vulnerably open",
  "Genuinely authentic",
  "Sincerely straightforward",
  "Honestly direct",
  "Truthfully blunt",
  "Candidly sharing",
  "Openly admitting",
  "Frankly stating",
  "Plainly speaking",
  "Simply being real",
  "Unfiltered and raw",
  "Stripped down honest",
  "No-BS direct",
  "Keeping it real",
  "Straight shooting",
  "Cut-to-the-chase",
  "Tell-it-like-it-is",

  // Playful/Light (20 moods)
  "Playfully teasing",
  "Lightheartedly joking",
  "Amusingly witty",
  "Cheerfully sarcastic",
  "Good-naturedly ribbing",
  "Affectionately mocking",
  "Jokingly serious",
  "Humorously honest",
  "Comically accurate",
  "Wittily observant",
  "Cleverly funny",
  "Smartly humorous",
  "Drily amusing",
  "Subtly hilarious",
  "Ironically earnest",
  "Satirically true",
  "Absurdly realistic",
  "Ridiculously accurate",
  "Hilariously dark",
  "Darkly funny",

  // Thoughtful/Analytical (20 moods)
  "Thoughtfully analytical",
  "Carefully reasoning",
  "Methodically exploring",
  "Systematically considering",
  "Logically extending",
  "Rationally building",
  "Critically examining",
  "Objectively assessing",
  "Precisely articulating",
  "Clearly explaining",
  "Thoroughly unpacking",
  "Deeply analyzing",
  "Rigorously testing",
  "Carefully qualifying",
  "Nuancedly agreeing",
  "Conditionally supporting",
  "Contextually adding",
  "Specifically noting",
  "Technically correct",
  "Accurately stating",

  // Respectful/Professional (20 moods)
  "Respectfully disagreeing",
  "Professionally pushing back",
  "Courteously challenging",
  "Politely correcting",
  "Graciously amending",
  "Tactfully suggesting",
  "Diplomatically offering",
  "Considerately adding",
  "Thoughtfully diverging",
  "Gently reframing",
  "Kindly redirecting",
  "Patiently explaining",
  "Calmly clarifying",
  "Civilly debating",
  "Constructively critiquing",
  "Productively disagreeing",
  "Helpfully correcting",
  "Usefully adding",
  "Beneficially noting",
  "Valuably contributing",

  // Direct/Blunt (20 moods)
  "Directly stating",
  "Bluntly honest",
  "Straightforwardly saying",
  "Plainly correcting",
  "Flatly disagreeing",
  "Starkly contrasting",
  "Baldly asserting",
  "Frankly calling out",
  "Openly challenging",
  "Unflinchingly honest",
  "Unapologetically direct",
  "Fearlessly stating",
  "Boldly disagreeing",
  "Brazenly honest",
  "Shamelessly real",
  "Unabashedly blunt",
  "Matter-of-factly saying",
  "No-nonsense stating",
  "Cut-and-dried",
  "Black-and-white",

  // Excited/Energetic (20 moods)
  "Excitedly agreeing",
  "Enthusiastically adding",
  "Energetically supporting",
  "Vibrantly endorsing",
  "Passionately backing",
  "Ardently agreeing",
  "Fervently supporting",
  "Zealously adding",
  "Eagerly contributing",
  "Keenly supporting",
  "Intensely agreeing",
  "Strongly backing",
  "Powerfully endorsing",
  "Forcefully agreeing",
  "Emphatically yes",
  "Definitively backing",
  "Absolutely supporting",
  "Completely endorsing",
  "Fully backing",
  "Totally agreeing",

  // Nuanced/Balanced (20 moods)
  "Nuancedly adding",
  "Balancedly offering",
  "Fairly noting",
  "Objectively stating",
  "Impartially observing",
  "Neutrally adding",
  "Even-handedly noting",
  "Judiciously offering",
  "Prudently suggesting",
  "Carefully qualifying",
  "Cautiously agreeing",
  "Tentatively supporting",
  "Conditionally backing",
  "Provisionally agreeing",
  "Partially endorsing",
  "Somewhat supporting",
  "Mostly agreeing",
  "Largely backing",
  "Generally supporting",
  "Broadly agreeing",

  // Casual/Conversational (20 moods)
  "Casually noting",
  "Informally adding",
  "Conversationally sharing",
  "Relaxedly offering",
  "Laid-back suggesting",
  "Easygoing mentioning",
  "Breezy stating",
  "Nonchalant dropping",
  "Offhand mentioning",
  "Impromptu sharing",
  "Spontaneous adding",
  "Natural flowing",
  "Organic contributing",
  "Effortless dropping",
  "Smooth adding",
  "Easy sharing",
  "Simple stating",
  "Quick mentioning",
  "Brief noting",
  "Short adding",
]

/**
 * Get style and structure instructions for Twitter reply generation V3
 *
 * Similar to post generation but focused on reply-appropriate structures and moods
 */
export async function getStyleAndStructureInstructions(
  character: InferSelectModel<typeof charactersTable>,
): Promise<string> {
  try {
    // Select 2-3 random reply structures
    const shuffledStructures = [...replyStructures].sort(() => 0.5 - Math.random())
    const selectedStructures = shuffledStructures.slice(0, Math.floor(Math.random() * 2) + 2)

    // Select 1-2 random moods
    const shuffledMoods = [...replyMoods].sort(() => 0.5 - Math.random())
    const selectedMoods = shuffledMoods.slice(0, Math.floor(Math.random() * 2) + 1)

    // Get character style requirements
    const styleAll = character.style?.all?.join(", ") || "No specific general style requirements"
    const stylePost = character.style?.post?.join(", ") || "No specific reply style requirements"
    const styleGuidelines =
      [styleAll, stylePost].filter((s) => s).join("; ") || "No specific style guidelines"

    logger.debug(
      `Selected ${selectedStructures.length} structures and ${selectedMoods.length} moods for Twitter reply generation`,
    )

    // Consolidate style via LLM
    const stylePrompt = `You are a Twitter content strategist creating personalized reply style guidelines.

CHARACTER STYLE REQUIREMENTS:
- General style: ${styleAll}
- Reply-specific style: ${stylePost}
- Combined guidelines: ${styleGuidelines}

AVAILABLE REPLY STRUCTURES (select and emphasize 2-3):
${selectedStructures.map((structure, index) => `${index + 1}. ${structure}`).join("\n")}

AVAILABLE MOODS (incorporate 1-2 of these tones):
${selectedMoods.map((mood, index) => `${index + 1}. ${mood}`).join("\n")}

TASK:
Create personalized reply style guidelines that:
1. MUST follow all character style requirements
2. Emphasize 2-3 of the provided reply structures
3. Incorporate 1-2 of the selected moods
4. Keep replies conversational and authentic
5. Stay under 280 characters
6. Keep instructions very concise (under 100 words)

OUTPUT FORMAT:
A single paragraph of reply guidance that feels natural for Twitter conversations.`

    const styleInstructions = await callLLM(stylePrompt, {
      apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
      provider: "groq",
      modelSize: "small",
      maxTokens: 180, // Shorter than post generation
      temperature: 0.7, // Higher temperature for variety
      maxTimeout: 30000,
      tracking: {
        flowType: "agent-workflow",
        tags: ["sigma-engine", "style-consolidation"],
        metadata: {
          platform: "twitter",
          operation: "reply-style-consolidation",
        },
        userId: character.userId || undefined,
      },
    })

    return typeof styleInstructions === "string"
      ? styleInstructions
      : "Be authentic and engaging in your reply. Add value to the conversation."
  } catch (error) {
    logger.warn("Failed to generate reply style instructions:", error)
    return "Be authentic and engaging in your reply. Add value to the conversation."
  }
}
