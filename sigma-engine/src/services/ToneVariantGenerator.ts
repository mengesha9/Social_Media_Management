import logger from "@squib/logger"
import {
  db,
  eq,
  and,
  tonePresetsTable,
  charactersTable,
} from "@squib/db"
import callLLM from "@squib/llm"
import z from "zod"
import { ANTHROPIC_KEY } from "../index"

type ToneLabel =
  | "professional"
  | "conversational"
  | "inspirational"
  | "educational"
  | "playful"
  | "philosophical"
  | "tactical"

type ToneMetadata = {
  label: ToneLabel
  description: string
  attributes: {
    formality: number
    emotion: number
    directness: number
    complexity: number
  }
  vocabularyHints: string[]
  syntaxPreference: string
  emojiPreference: "none" | "minimal" | "moderate"
}

type ToneVariant = {
  content: string
  thought: string
  tone: ToneMetadata
  lengthType: "shorter" | "standard" | "longer"
  objectives: string[]
}

export class ToneVariantGenerator {
  /**
   * Generate multiple tone variants for a given content seed
   */
  async generateToneVariants(params: {
    agentData: any
    character: any
    originalContent: string
    originalThought: string
    platform: "twitter" | "linkedin" | "reddit"
    variantCount?: number
    requestedTones?: ToneLabel[]
    context?: {
      topic?: string
      adjective?: string
      userContent?: string
      imageContext?: string
    }
  }): Promise<ToneVariant[]> {
    const {
      agentData,
      character,
      originalContent,
      originalThought,
      platform,
      variantCount = 3,
    } = params

    // 1. Determine which tones to generate
    const tonesToGenerate = await this.selectTonesForVariants(
      character,
      platform,
      variantCount,
      params.requestedTones,
    )

    // 2. Build tone-specific prompt
    const prompt = this.buildToneVariantPrompt({
      character,
      originalContent,
      originalThought,
      tonesToGenerate,
      platform,
      context: params.context,
    })

    // 3. Call LLM with structured schema
    const schema = z.object({
      variants: z.array(
        z.object({
          content: z.string(),
          thought: z.string(),
          tone: z.object({
            label: z.enum([
              "professional",
              "conversational",
              "inspirational",
              "educational",
              "playful",
              "philosophical",
              "tactical",
            ]),
            description: z.string(),
            attributes: z.object({
              formality: z.number().min(0).max(100),
              emotion: z.number().min(0).max(100),
              directness: z.number().min(0).max(100),
              complexity: z.number().min(0).max(100),
            }),
            vocabularyHints: z.array(z.string()),
            syntaxPreference: z.string(),
            emojiPreference: z.enum(["none", "minimal", "moderate"]),
          }),
          lengthType: z.enum(["shorter", "standard", "longer"]),
          objectives: z.array(z.string()),
        }),
      ),
    })

    const response = await callLLM(prompt, {
      provider: "anthropic",
      modelSize: "large",
      maxTokens: 3000,
      temperature: 0.85,
      apiKey: ANTHROPIC_KEY,
      zodSchema: schema,
    }) as z.infer<typeof schema>

    if (!response || !response.variants) {
      throw new Error("Failed to generate tone variants")
    }

    logger.info("Generated tone variants", {
      agentId: agentData.id,
      platform,
      variantCount: response.variants.length,
      tones: response.variants.map((v) => v.tone.label),
    })

    return response.variants
  }

  /**
   * Select which tones to generate based on character preferences and platform
   * NOTE: Variations always use default tones, NOT custom tone presets
   */
  private async selectTonesForVariants(
    character: any,
    platform: string,
    count: number,
    requestedTones?: ToneLabel[],
  ): Promise<ToneLabel[]> {
    // If user explicitly requested tones, use those
    if (requestedTones && requestedTones.length > 0) {
      return requestedTones.slice(0, count)
    }

    // Default tone distribution for variations (NOT influenced by custom tone presets)
    const defaultDistribution: Record<ToneLabel, number> = {
      professional: 30,
      conversational: 30,
      educational: 20,
      inspirational: 10,
      playful: 5,
      philosophical: 3,
      tactical: 2,
    }

    // Use character's base tone weights or defaults (never use custom tone presets for variations)
    const toneDistribution = (character.toneWeights || defaultDistribution) as Record<ToneLabel, number>

    // Apply platform-specific adjustments
    const adjustedDistribution = this.applyPlatformAdjustments(toneDistribution, platform)

    // Convert distribution to selection (weighted random or top-N)
    const selectedTones = this.weightedToneSelection(adjustedDistribution, count)

    logger.info("Selected tones for variants (using defaults, not custom presets)", {
      platform,
      tones: selectedTones,
    })

    return selectedTones
  }

  /**
   * Platform-specific tone adjustments
   */
  private applyPlatformAdjustments(
    distribution: Record<ToneLabel, number>,
    platform: string,
  ): Record<ToneLabel, number> {
    const adjusted = { ...distribution }

    switch (platform) {
      case "linkedin":
        // LinkedIn: Boost professional and educational
        adjusted.professional = (adjusted.professional || 0) * 1.3
        adjusted.educational = (adjusted.educational || 0) * 1.2
        adjusted.playful = (adjusted.playful || 0) * 0.5
        break

      case "twitter":
        // Twitter: Boost conversational and playful
        adjusted.conversational = (adjusted.conversational || 0) * 1.3
        adjusted.playful = (adjusted.playful || 0) * 1.5
        adjusted.professional = (adjusted.professional || 0) * 0.8
        break

      case "reddit":
        // Reddit: Boost conversational and educational
        adjusted.conversational = (adjusted.conversational || 0) * 1.4
        adjusted.educational = (adjusted.educational || 0) * 1.2
        adjusted.inspirational = (adjusted.inspirational || 0) * 0.6
        break
    }

    // Normalize to sum to 100
    const total = Object.values(adjusted).reduce((sum, val) => sum + val, 0)
    for (const key in adjusted) {
      adjusted[key as ToneLabel] = (adjusted[key as ToneLabel] / total) * 100
    }

    return adjusted
  }

  /**
   * Weighted random selection of tones
   */
  private weightedToneSelection(
    distribution: Record<ToneLabel, number>,
    count: number,
  ): ToneLabel[] {
    // Sort by weight descending
    const sorted = Object.entries(distribution).sort(([, a], [, b]) => b - a)

    // Always include top tones based on count
    const selected: ToneLabel[] = []

    // Add top tones
    for (let i = 0; i < Math.min(count, sorted.length); i++) {
      selected.push(sorted[i][0] as ToneLabel)
    }

    return selected
  }

  /**
   * Build prompt for tone variant generation
   */
  private buildToneVariantPrompt(params: {
    character: any
    originalContent: string
    originalThought: string
    tonesToGenerate: ToneLabel[]
    platform: string
    context?: any
  }): string {
    const {
      character,
      originalContent,
      originalThought,
      tonesToGenerate,
      platform,
    } = params

    const characterName = character.name
    const bioText = Array.isArray(character.bio)
      ? character.bio.join(" ")
      : character.bio

    // Define tone specifications
    const toneSpecs: Record<ToneLabel, any> = {
      professional: {
        description: "Corporate, concise, and authoritative",
        vocabulary: "leverage, strategic, optimize, framework, implementation",
        syntax:
          "Clear declarative sentences. Professional terminology. Confident assertions.",
        formality: 85,
        emotion: 20,
        directness: 90,
        complexity: 70,
      },
      conversational: {
        description: "Approachable, relatable, and friendly",
        vocabulary: "honestly, tbh, pretty much, kinda, basically",
        syntax:
          "Natural flow. Contractions. Casual phrasing. Like talking to a friend.",
        formality: 20,
        emotion: 60,
        directness: 70,
        complexity: 30,
      },
      inspirational: {
        description: "Motivational, storytelling, and uplifting",
        vocabulary: "journey, imagine, transform, breakthrough, empower",
        syntax: "Narrative structure. Emotional hooks. Vision-casting language.",
        formality: 50,
        emotion: 90,
        directness: 60,
        complexity: 60,
      },
      educational: {
        description: "Informative, structured, and clear",
        vocabulary: "understand, learn, principle, method, approach",
        syntax:
          "Logical progression. Explanation-focused. Step-by-step clarity.",
        formality: 60,
        emotion: 30,
        directness: 85,
        complexity: 65,
      },
      playful: {
        description: "Lighthearted, witty, and humorous",
        vocabulary: "lol, ngl, wild, vibes, mood",
        syntax: "Punchy. Unexpected turns. Light sarcasm okay. Fun energy.",
        formality: 10,
        emotion: 75,
        directness: 50,
        complexity: 25,
      },
      philosophical: {
        description: "Reflective, abstract, and contemplative",
        vocabulary: "consider, perspective, paradox, essence, fundamental",
        syntax:
          "Thought-provoking questions. Abstract concepts. Deeper layers.",
        formality: 70,
        emotion: 40,
        directness: 40,
        complexity: 85,
      },
      tactical: {
        description: "Instructional, bullet-driven, and actionable",
        vocabulary: "step, action, implement, execute, apply",
        syntax: "Imperative voice. Action-oriented. Numbered steps work well.",
        formality: 60,
        emotion: 20,
        directness: 95,
        complexity: 50,
      },
    }

    const toneInstructions = tonesToGenerate
      .map((tone, index) => {
        const spec = toneSpecs[tone]
        return `
VARIATION ${index + 1} - ${tone.toUpperCase()}:
- Description: ${spec.description}
- Vocabulary style: ${spec.vocabulary}
- Syntax: ${spec.syntax}
- Attributes: formality=${spec.formality}, emotion=${spec.emotion}, directness=${spec.directness}, complexity=${spec.complexity}
`
      })
      .join("\n")

    return `You are ${characterName}, an AI agent with the following persona:

<character_context>
Bio: ${bioText}
Topics: ${character.topics?.join(", ")}
Adjectives: ${character.adjectives?.join(", ")}
Style guidelines: ${character.style?.post?.join("; ")}
</character_context>

You've created this ${platform} post:

<original_post>
${originalContent}
</original_post>

<original_thought>
${originalThought}
</original_thought>

Now generate ${tonesToGenerate.length} TONE-SPECIFIC VARIATIONS of this post. Each variation must:
1. Maintain the core message and intent
2. Match the specified tone PRECISELY
3. Feel distinctly different from other variations
4. Stay within ${platform} best practices

${toneInstructions}

CRITICAL REQUIREMENTS:
- Each variation must sound distinctly different in TONE (not just length)
- Use vocabulary, syntax, and emotional framing that matches the tone spec
- Professional ≠ Educational ≠ Conversational (don't blend them)
- Stay authentic to ${characterName}'s persona while adapting tone
- ${platform === "twitter" ? "Keep under 280 characters" : platform === "linkedin" ? "Aim for 100-300 characters" : "Be concise and Reddit-appropriate"}

Return JSON with array of variants, each containing:
- content: the post text
- thought: why this tone works for this message
- tone: { label, description, attributes{formality, emotion, directness, complexity}, vocabularyHints, syntaxPreference, emojiPreference }
- lengthType: "shorter" | "standard" | "longer"
- objectives: array of what this variant achieves`
  }
}
