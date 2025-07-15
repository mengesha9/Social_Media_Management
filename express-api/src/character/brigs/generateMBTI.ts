import { agentsTable, brigsTable, charactersTable, db, eq } from "@squib/db"
import { readFileSync } from "fs"
import OpenAI from "openai"
import { join, dirname } from "path"
import { fileURLToPath } from "url"
import { z } from "zod"
import { zodResponseFormat } from "openai/helpers/zod"
import extractPersonalityData from "./extractPersonalityData"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const mbtiQuestions = readFileSync(join(__dirname, "MBTIquestions.txt"), "utf-8")

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
})

interface MBTIGenerationParams {
  userId: string
  agentId: string
  userName: string
}

interface MBTIScores {
  energy: string
  mind: string
  nature: string
  tactics: string
  identity: string
}

export default async function generateMBTI({ userId, agentId, userName }: MBTIGenerationParams) {
  console.log("[MBTI_SERVICE] === Starting MBTI Generation ===")
  console.log("[MBTI_SERVICE] Input params:", { userId, agentId, userName })

  try {
    console.log("[MBTI_SERVICE] Fetching agent from database...")

    // Debug: Check database connection by listing all agents
    console.log("[MBTI_SERVICE] DEBUG: Checking database connection...")
    try {
      const allAgents = await db.query.agentsTable.findMany({
        columns: { id: true, name: true, userId: true },
        limit: 10,
      })
      console.log("[MBTI_SERVICE] DEBUG: Found", allAgents.length, "agents in database")
      console.log(
        "[MBTI_SERVICE] DEBUG: Agent IDs:",
        allAgents.map((a) => ({ id: a.id, name: a.name, userId: a.userId })),
      )
    } catch (dbError) {
      console.error("[MBTI_SERVICE] DEBUG: Database connection error:", dbError)
    }

    // Get the agent data
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
      with: {
        character: true,
      },
    })

    console.log("[MBTI_SERVICE] Agent query result:", agent ? "Found" : "Not found")

    if (!agent) {
      console.log("[MBTI_SERVICE] Agent not found, returning error")
      throw new Error("Agent not found")
    }

    console.log("[MBTI_SERVICE] Agent details:", {
      id: agent.id,
      name: agent.name,
      userId: agent.userId,
      bioLength: Array.isArray(agent.character?.bio)
        ? agent.character?.bio.length
        : typeof agent.character?.bio === "string"
          ? 1
          : 0,
      loreLength: agent.character?.lore?.length || 0,
      adjectivesLength: agent.character?.adjectives?.length || 0,
    })

    // Prepare the agent context for Claude
    const agentContext = {
      name: agent.name,
      bio: Array.isArray(agent.character?.bio)
        ? agent.character?.bio
        : agent.character?.bio
          ? [agent.character?.bio]
          : [],
      lore: agent.character?.lore || [],
      adjectives: agent.character?.adjectives || [],
      knowledge: agent.character?.knowledge || [],
      topics: agent.character?.topics || [],
      style: agent.character?.style || { all: [], chat: [], post: [] },
      messageExamples: agent.character?.messageExamples || [],
      system: agent.character?.system || "",
    }

    console.log("[MBTI_SERVICE] Prepared agent context for Claude")
    console.log("[MBTI_SERVICE] Context size:", JSON.stringify(agentContext).length, "characters")

    console.log("[MBTI_SERVICE] Checking Anthropic API key...")
    const apiKey = process.env.ANTHROPIC_API_KEY
    console.log("[MBTI_SERVICE] API key exists:", !!apiKey)
    console.log("[MBTI_SERVICE] API key length:", apiKey?.length || 0)

    if (!apiKey) {
      console.log("[MBTI_SERVICE] No Anthropic API key found!")
      throw new Error("Anthropic API key not configured")
    }

    console.log("[MBTI_SERVICE] Creating Anthropic client...")
    console.log("[MBTI_SERVICE] About to call Claude API...")

    // Generate MBTI scores using OpenAI
    const MBTIAnswers = z.object({
      responses: z
        .array(
          z.object({
            question_number: z.number().min(1).max(61),
            score: z.number().min(-3).max(3),
            reasoning: z.string(),
          }),
        )
        .length(61),
    })

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      temperature: 0,
      messages: [
        {
          role: "system",
          content: `You are a clone of ${userName}, these are your traits, behaviors, and communication style formatted as a JSON string: ${JSON.stringify(agentContext, null, 2)}. 
            You will take the Myers Briggs Personality Test and provide scores from -3 to 3 for each question. 
            This is what the scores mean:
            -3 means you disagree strongly
            -2 means you disagree moderately
            -1 means you disagree slightly
            0 means you are neutral
            1 means you agree slightly
            2 means you agree moderately
            3 means you agree strongly

            Consider:
            - Bio and background for life experiences that shape personality
            - Communication style and examples for interaction preferences
            - Topics of interest for cognitive preferences
            - Adjectives for personality traits
            - Knowledge areas for thinking patterns
            - System prompt for core behavior patterns

            Myers Briggs Personality Test Questions: ${mbtiQuestions}

            Return ONLY a JSON object with the scores, no other text.
            Also include a reasoning for why you chose the score you did for each question.
            `,
        },
        {
          role: "user",
          content: "Generate the MBTI scores as described above.",
        },
      ],
      response_format: zodResponseFormat(MBTIAnswers, "MBTIAnswers"),
    })

    console.log(JSON.parse(response.choices[0]?.message?.content || "{}"))

    // Parse the response
    const content = response.choices[0]?.message?.content

    let mbtiData
    try {
      console.log("[MBTI_SERVICE] Parsing Claude response JSON...")
      mbtiData = JSON.parse(content || "{}")
      console.log("[MBTI_SERVICE] Successfully parsed JSON:", mbtiData)
    } catch (parseError) {
      console.error("[MBTI_SERVICE] Failed to parse Claude response:", content)
      console.error("[MBTI_SERVICE] Parse error:", parseError)
      throw new Error("Failed to parse MBTI scores from AI response")
    }

    // Extract scores
    const scores = mbtiData.responses.map((response: any) => response.score)
    const questions = mbtiQuestions.split("\n").map((question: string) => question.trim())
    const questionsWithScores = questions.map((question: string, index: number) => ({
      text: question,
      answer: scores[index],
    }))

    console.log("[MBTI_SERVICE] Scores:", scores)

    const personalityType = await fetch("https://www.16personalities.com/test-results", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({
        extraData: [],
        gender: "Male",
        questions: questionsWithScores,
        teamInviteKey: "",
        inviteCode: "",
      }),
    })

    const personalityTypeUrl = await personalityType.json()
    const personalityTypeData = await extractPersonalityData(personalityTypeUrl.redirect)
    console.log("[MBTI_SERVICE] Personality type data:", personalityTypeData)

    console.log("[MBTI_SERVICE] Extra cting and rounding scores...")
    const mbtiScores: MBTIScores = {
      energy: personalityTypeData?.scores.energy || "",
      mind: personalityTypeData?.scores.mind || "",
      nature: personalityTypeData?.scores.nature || "",
      tactics: personalityTypeData?.scores.tactics || "",
      identity: personalityTypeData?.scores.identity || "",
    }

    // console.log("[MBTI_SERVICE] Final scores:", scores);

    // Calculate the 4-letter MBTI type
    // const mbtiType = calculateMBTIType(scores);
    // console.log("[MBTI_SERVICE] Calculated MBTI type:", mbtiType);

    // console.log("[MBTI_SERVICE] Inserting into database...");

    // Store the results in the database using agentId instead of characterId
    const [brigsResult] = await db
      .insert(brigsTable)
      .values({
        agentId,
        mbti: personalityTypeData?.mbti,
        ...mbtiScores,
        responses: {
          reasoning: content || "No reasoning provided",
          timestamp: new Date().toISOString(),
          model: "gpt-4o",
        },
        personality: personalityTypeData?.personality,
        role: personalityTypeData?.role,
      })
      .returning()

    console.log("[MBTI_SERVICE] Database insert successful:", brigsResult.id)
    console.log(
      "[MBTI_SERVICE] Generated MBTI type",
      personalityTypeData?.mbti,
      "for agent",
      agent.name,
    )

    // return {
    //   data: {
    //     id: brigsResult.id,
    //     agentId: agentId,
    //     // result: mbtiType,
    //     // scores: scores,
    //     reasoning: content,
    //     createdAt: brigsResult.createdAt,
    //   },
    //   error: null,
    // };
  } catch (error) {
    console.error("[MBTI_SERVICE] Error generating MBTI:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateMBTI({
    userId: "6d65aa61-4639-44ec-897b-f2a7520328cb",
    agentId: "e5219b6f-41ec-4ccd-adf7-9313e5aab03d",
    userName: "Aryan",
  }).then((result) => {
    console.log("[MBTI_SERVICE] Result:", result)
  })
}
