import { brigsTable, charactersTable, db, eq, agentsTable } from "@squib/db"
import { readFileSync } from "fs"
import OpenAI from "openai"
import { join, dirname } from "path"
import { fileURLToPath } from "url"
import { z } from "zod"
import { zodResponseFormat } from "openai/helpers/zod"
import extractPersonalityData from "./extractPersonalityData"
import logger from "@squib/logger"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const mbtiQuestions = readFileSync(join(__dirname, "MBTIquestions.txt"), "utf-8")

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
})

interface MBTIGenerationParams {
  userId: string
  characterId: string
  userName: string
}

interface MBTIScores {
  energy: string
  mind: string
  nature: string
  tactics: string
  identity: string
}

export default async function generateMBTI({ userId, characterId, userName }: MBTIGenerationParams) {
  logger.info("[MBTI_SERVICE] Starting MBTI Generation", { userId, characterId, userName })

  try {

    // Debug: Check database connection by listing all agents
    logger.info("[MBTI_SERVICE] DEBUG: Checking database connection...")
    try {
      const allAgents = await db.query.agentsTable.findMany({
        columns: { id: true, name: true, userId: true },
        limit: 10,
      })
      logger.info("[MBTI_SERVICE] DEBUG: Found", allAgents.length, "agents in database")
      logger.info(
        "[MBTI_SERVICE] DEBUG: Agent IDs:",
        allAgents.map((a) => ({ id: a.id, name: a.name, userId: a.userId })),
      )
    } catch (dbError) {
      logger.error("[MBTI_SERVICE] Database connection error:", dbError)
    }

    // Get the character data
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.id, characterId),
    })

    logger.info("[MBTI_SERVICE] Character query result:", character ? "Found" : "Not found")

    if (!character) {
      logger.warn("[MBTI_SERVICE] Character not found", { characterId })
      throw new Error("Character not found")
    }

    logger.info("[MBTI_SERVICE] Character details:", {
      id: character.id,
      name: character.name,
      userId: character.userId,
      bioLength: Array.isArray(character.bio)
        ? character.bio.length
        : typeof character.bio === "string"
          ? 1
          : 0,
      loreLength: character.lore?.length || 0,
      adjectivesLength: character.adjectives?.length || 0,
    })

    // Prepare the character context for Claude
    const characterContext = {
      name: character.name,
      bio: Array.isArray(character.bio)
        ? character.bio
        : character.bio
          ? [character.bio]
          : [],
      lore: character.lore || [],
      adjectives: character.adjectives || [],
      knowledge: character.knowledge || [],
      topics: character.topics || [],
      style: character.style || { all: [], chat: [], post: [] },
      messageExamples: character.messageExamples || [],
      system: character.system || "",
    }

    logger.info("[MBTI_SERVICE] Prepared character context for Claude")
    logger.info("[MBTI_SERVICE] Context size:", JSON.stringify(characterContext).length, "characters")

    logger.info("[MBTI_SERVICE] Checking Anthropic API key...")
    const apiKey = process.env.ANTHROPIC_API_KEY
    logger.info("[MBTI_SERVICE] API key exists:", !!apiKey)
    logger.info("[MBTI_SERVICE] API key length:", apiKey?.length || 0)

    if (!apiKey) {
      logger.info("[MBTI_SERVICE] No Anthropic API key found!")
      throw new Error("Anthropic API key not configured")
    }

    logger.info("[MBTI_SERVICE] Creating Anthropic client...")
    logger.info("[MBTI_SERVICE] About to call Claude API...")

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
          content: `You are a clone of ${userName}, these are your traits, behaviors, and communication style formatted as a JSON string: ${JSON.stringify(characterContext, null, 2)}. 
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

    logger.info(JSON.parse(response.choices[0]?.message?.content || "{}"))

    // Parse the response
    const content = response.choices[0]?.message?.content

    let mbtiData
    try {
      logger.info("[MBTI_SERVICE] Parsing Claude response JSON...")
      mbtiData = JSON.parse(content || "{}")
      logger.info("[MBTI_SERVICE] Successfully parsed JSON:", mbtiData)
    } catch (parseError) {
      logger.error("[MBTI_SERVICE] Failed to parse Claude response:", { content, parseError })
      throw new Error("Failed to parse MBTI scores from AI response")
    }

    // Extract scores
    const scores = mbtiData.responses.map((response: any) => response.score)
    const questions = mbtiQuestions.split("\n").map((question: string) => question.trim())
    const questionsWithScores = questions.map((question: string, index: number) => ({
      text: question,
      answer: scores[index],
    }))

    logger.info("[MBTI_SERVICE] Scores:", scores)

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
    logger.info("[MBTI_SERVICE] Personality type data:", personalityTypeData)

    logger.info("[MBTI_SERVICE] Extracting and rounding scores...")
    const mbtiScores: MBTIScores = {
      energy: personalityTypeData?.scores.energy || "",
      mind: personalityTypeData?.scores.mind || "",
      nature: personalityTypeData?.scores.nature || "",
      tactics: personalityTypeData?.scores.tactics || "",
      identity: personalityTypeData?.scores.identity || "",
    }

    // Store the results in the database using characterId
    const [brigsResult] = await db
      .insert(brigsTable)
      .values({
        characterId: characterId,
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

    logger.info("[MBTI_SERVICE] Database insert successful:", brigsResult.id)
    logger.info(
      "[MBTI_SERVICE] Generated MBTI type",
      personalityTypeData?.mbti,
      "for character",
      character.name,
    )

    return {
      data: {
        id: brigsResult.id,
        characterId: characterId,
        result: personalityTypeData?.mbti,
        scores: mbtiScores,
        reasoning: content,
        createdAt: brigsResult.createdAt,
      },
      error: null,
    }
  } catch (error) {
    logger.error("[MBTI_SERVICE] Error generating MBTI:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error occurred",
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  generateMBTI({
    userId: "6d65aa61-4639-44ec-897b-f2a7520328cb",
    characterId: "e5219b6f-41ec-4ccd-adf7-9313e5aab03d",
    userName: "Aryan",
  }).then((result) => {
    logger.info("[MBTI_SERVICE] Result:", result)
  })
}
