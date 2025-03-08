import fs from "fs/promises"
import path from "path"
import {
  CharacterData,
  CharacterEvaluation,
  EvaluationData,
  EvaluationPost,
} from "../types"

/**
 * Directory where character JSON files are stored
 */
const CHARACTERS_DIR = path.join(process.cwd(), "data", "characters")

/**
 * Prompt functions
 */

type PromptFunctions = {
  withRetry: <T>(
    operation: () => Promise<T>,
    maxAttempts?: number,
    onError?: (error: Error, attempt: number) => void
  ) => Promise<T>
  parseJsonSafely: <T>(jsonString: string) => T
  cleanupJsonString: (str: string) => string
  callPrompt: <T>(prompt: string) => Promise<T>
}

export const promptFunctions: PromptFunctions = {
  withRetry: async <T>(
    operation: () => Promise<T>,
    maxAttempts: number = 3,
    onError?: (error: Error, attempt: number) => void
  ): Promise<T> => {
    let lastError: Error | null = null

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation()
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))

        if (onError) {
          onError(lastError, attempt)
        }

        // If this was the last attempt, throw the error
        if (attempt === maxAttempts) {
          throw new Error(
            `Failed after ${maxAttempts} attempts. Last error: ${lastError.message}`
          )
        }

        // Wait a bit before retrying (exponential backoff)
        await new Promise((resolve) =>
          setTimeout(resolve, Math.pow(2, attempt) * 100)
        )
      }
    }

    // This should never be reached due to the throw above, but TypeScript needs it
    throw new Error("Unexpected end of retry loop")
  },
  parseJsonSafely: <T>(jsonString: string): T => {
    try {
      const cleanedJson = promptFunctions.cleanupJsonString(jsonString)
      try {
        return JSON.parse(cleanedJson) as T
      } catch (parseError) {
        // If parsing fails, try to identify the problematic area
        console.error("JSON parse error:", parseError)

        // Try to find the position where the error occurred
        if (parseError instanceof SyntaxError) {
          const match = parseError.message.match(/position (\d+)/)
          if (match) {
            const position = parseInt(match[1])
            const context = cleanedJson.slice(
              Math.max(0, position - 20),
              position + 20
            )
            throw new Error(
              `JSON parse error near: ...${context}... (${parseError.message})`
            )
          }
        }
        throw parseError
      }
    } catch (error) {
      console.error("Error in JSON cleanup/parsing:", error)
      throw new Error(
        `Failed to parse JSON: ${error instanceof Error ? error.message : "Unknown error"}`
      )
    }
  },
  cleanupJsonString: (str: string): string => {
    console.log("=== Starting JSON cleanup ===")
    console.log("Original string:", str)
    console.log("Original length:", str.length)

    // First try to find JSON between ```json and ``` markers
    const jsonBlockMatch = str.match(/```(?:json)?\n?([\s\S]*?)\n?```/)
    if (jsonBlockMatch) {
      console.log("Found JSON block between markers")
      str = jsonBlockMatch[1]
      console.log("Extracted JSON block:", str)
    }

    // Trim whitespace
    str = str.trim()

    // Check if it's an array or object
    const isArray = str.startsWith("[") && str.endsWith("]")
    const isObject = str.startsWith("{") && str.endsWith("}")

    if (!isArray && !isObject) {
      // Try to find the first { or [ and last } or ]
      const firstBracket = str.match(/[{\[]/)?.[0]
      const lastBracket = str.match(/[}\]]/)?.[0]

      if (firstBracket && lastBracket) {
        const startIndex = str.indexOf(firstBracket)
        const endIndex = str.lastIndexOf(lastBracket) + 1
        str = str.slice(startIndex, endIndex)
        console.log("Extracted JSON-like structure:", str)
      } else {
        console.error("String is neither an array nor an object")
        throw new Error(
          "Invalid JSON structure - could not find valid JSON brackets"
        )
      }
    }

    // Fix common JSON issues
    console.log("Applying JSON fixes...")
    const cleaned = str
      .replace(/\n/g, " ") // Replace newlines with spaces first
      .replace(/,(\s*[}\]])/g, "$1") // Remove trailing commas
      .replace(/([{,])\s*!?([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":') // Quote unquoted keys and remove ! from field names
      .replace(/:\s*'([^']*)'/g, ':"$1"') // Convert single quotes to double
      .replace(/\\n/g, " ") // Replace escaped newlines with spaces
      .replace(/\s+/g, " ") // Normalize whitespace
      .replace(/,\s*,/g, ",") // Remove duplicate commas
      .replace(/\[\s*,/g, "[") // Remove leading commas in arrays
      .replace(/,\s*\]/g, "]") // Remove trailing commas in arrays
      .replace(/{\s*,/g, "{") // Remove leading commas in objects
      .replace(/,\s*}/g, "}") // Remove trailing commas in objects
      .trim()

    // Validate brackets/braces are balanced
    const openBrackets = (cleaned.match(/[\[{]/g) || []).length
    const closeBrackets = (cleaned.match(/[\]}]/g) || []).length

    if (openBrackets !== closeBrackets) {
      console.error("Unbalanced brackets/braces", {
        openBrackets,
        closeBrackets,
      })
      throw new Error(
        `Unbalanced JSON structure: ${openBrackets} opening brackets vs ${closeBrackets} closing brackets`
      )
    }

    console.log("Final cleaned string:", cleaned)
    console.log("Final length:", cleaned.length)
    console.log("=== Cleanup complete ===")
    return cleaned
  },
  callPrompt: async <T>(prompt: string) => {
    return promptFunctions.withRetry(
      async () => {
        const response = await fetch(
          "https://api.together.xyz/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
            },
            body: JSON.stringify({
              model: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo-128K",
              messages: [
                {
                  role: "system",
                  content:
                    "You are a JSON generator that ONLY outputs valid JSON. No explanations, no markdown, no additional text - just the JSON.",
                },
                {
                  role: "user",
                  content: prompt,
                },
              ],
              temperature: 0.7,
              max_tokens: 4000,
            }),
          }
        )

        if (!response.ok) {
          throw new Error(`API error: ${response.statusText}`)
        }

        const data = await response.json()
        if (!data.choices?.[0]?.message?.content) {
          throw new Error("Invalid or empty API response")
        }

        return promptFunctions.parseJsonSafely<T>(
          data.choices[0].message.content
        )
      },
      3,
      (error, attempt) => {
        console.error(`Attempt ${attempt} failed:`, error)
        if (attempt < 3) {
          console.log(`Retrying... (attempt ${attempt + 1}/3)`)
        }
      }
    )
  },
}

/**
 * Evaluation functions
 */

type EvaluationFunctions = {
  ensureDirectory: () => Promise<void>
  isValidCharacterStructure: (data: unknown) => data is CharacterData
  validateCharacter: (data: unknown) => CharacterData
  getCharacterFilename: (name: string) => string
  getCharacterId: (name: string) => string
  isValidPost: (data: unknown) => data is EvaluationPost
  validatePost: (data: unknown) => EvaluationPost
  create: (formData: EvaluationData) => Promise<CharacterData>
  generate: (characterId: string) => Promise<EvaluationPost[]>
  update: (
    characterId: string,
    evaluation: CharacterEvaluation
  ) => Promise<EvaluationPost[]>
}

export const evaluationFunctions: EvaluationFunctions = {
  ensureDirectory: async () => {
    try {
      await fs.access(CHARACTERS_DIR)
    } catch {
      await fs.mkdir(CHARACTERS_DIR, { recursive: true })
    }
  },
  isValidCharacterStructure(data: unknown): data is CharacterData {
    const validationSteps = {
      hasData: Boolean(data),
      isObject: typeof data === "object",
      hasName: typeof (data as CharacterData)?.name === "string",
      hasBio: Array.isArray((data as CharacterData)?.bio),
      hasSystem: typeof (data as CharacterData)?.system === "string",
      hasLore: Array.isArray((data as CharacterData)?.lore),
      hasPostExamples: Array.isArray((data as CharacterData)?.postExamples),
      hasMessageExamples: Array.isArray(
        (data as CharacterData)?.messageExamples
      ),
      hasAdjectives: Array.isArray((data as CharacterData)?.adjectives),
      hasKnowledge: Array.isArray((data as CharacterData)?.knowledge),
      hasTopics: Array.isArray((data as CharacterData)?.topics),
      hasStyle: typeof (data as CharacterData)?.style === "object",
      hasStyleAll: Array.isArray((data as CharacterData)?.style?.all),
      hasStyleChat: Array.isArray((data as CharacterData)?.style?.chat),
      hasStylePost: Array.isArray((data as CharacterData)?.style?.post),
      hasPlugins: Array.isArray((data as CharacterData)?.plugins),
      hasClients: Array.isArray((data as CharacterData)?.clients),
      hasModelProvider:
        typeof (data as CharacterData)?.modelProvider === "string",
      hasSettings: typeof (data as CharacterData)?.settings === "object",
      hasSecrets:
        typeof (data as CharacterData)?.settings?.secrets === "object",
      hasVoiceSettings:
        typeof (data as CharacterData)?.settings?.voice === "object",
      hasVoiceModel:
        typeof (data as CharacterData)?.settings?.voice?.model === "string",
    }

    console.log("Character Validation Steps:", validationSteps)
    return Object.values(validationSteps).every(Boolean)
  },
  validateCharacter(data: unknown): CharacterData {
    if (!evaluationFunctions.isValidCharacterStructure(data)) {
      console.error("Invalid character structure:", data)
      throw new Error("Invalid character structure")
    }
    return data
  },
  getCharacterFilename: (name: string): string => {
    return `${name.toLowerCase().replace(/\s+/g, "-")}.json`
  },
  getCharacterId: (name: string): string => {
    return name.toLowerCase().replace(/\s+/g, "-")
  },
  isValidPost(data: unknown): data is EvaluationPost {
    const validationSteps = {
      hasContent: typeof (data as EvaluationPost)?.content === "string",
      hasTone: typeof (data as EvaluationPost)?.tone === "string",
      hasPurpose: typeof (data as EvaluationPost)?.purpose === "string",
      hasStyleTechniques: Array.isArray(
        (data as EvaluationPost)?.styleTechniques
      ),
    }

    console.log("Post Validation Steps:", validationSteps)
    return Object.values(validationSteps).every(Boolean)
  },
  validatePost(data: unknown): EvaluationPost {
    if (!evaluationFunctions.isValidPost(data)) {
      console.error("Invalid post structure:", data)
      throw new Error("Invalid post structure")
    }
    return data
  },
  create: async (formData: EvaluationData): Promise<CharacterData> => {
    await evaluationFunctions.ensureDirectory()
    try {
      const prompt = evaluationPrompt.character(formData)
      const character = await promptFunctions.callPrompt<CharacterData>(prompt)
      const validatedCharacter =
        evaluationFunctions.validateCharacter(character)

      const filename = evaluationFunctions.getCharacterFilename(
        validatedCharacter.name
      )
      const characterPath = path.join(CHARACTERS_DIR, filename)
      const characterId = evaluationFunctions.getCharacterId(
        validatedCharacter.name
      )

      await fs.writeFile(
        characterPath,
        JSON.stringify(validatedCharacter, null, 2)
      )

      return { ...validatedCharacter, id: characterId }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Failed to create character: ${error}`)
      }
      throw error
    }
  },
  generate: async (characterId: string): Promise<EvaluationPost[]> => {
    const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
    try {
      const characterData = JSON.parse(
        await fs.readFile(characterPath, "utf-8")
      )
      const prompt = evaluationPrompt.posts(characterData)
      const posts = await promptFunctions.callPrompt<EvaluationPost[]>(prompt)
      return posts.map(evaluationFunctions.validatePost)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Character not found with ID: ${characterId}`)
      }
      throw error
    }
  },
  update: async (
    characterId: string,
    evaluation: CharacterEvaluation
  ): Promise<EvaluationPost[]> => {
    const characterPath = path.join(CHARACTERS_DIR, `${characterId}.json`)
    try {
      // update the character data
      const characterData = JSON.parse(
        await fs.readFile(characterPath, "utf-8")
      )
      const prompt = evaluationPrompt.review(characterData, evaluation)
      const updatedCharacter =
        await promptFunctions.callPrompt<CharacterData>(prompt)
      const validatedCharacter =
        evaluationFunctions.validateCharacter(updatedCharacter)

      await fs.writeFile(
        characterPath,
        JSON.stringify(validatedCharacter, null, 2)
      )

      // return the updated posts based on the updated character
      const updatedPosts = await evaluationFunctions.generate(characterId)
      return updatedPosts
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Character not found with ID: ${characterId}`)
      }
      throw error
    }
  },
}

/**
 * Evaluation prompts
 */

type EvaluationPrompts = {
  character: (formData: EvaluationData) => string
  posts: (character: CharacterData) => string
  review: (character: CharacterData, evaluation: CharacterEvaluation) => string
}
export const evaluationPrompt: EvaluationPrompts = {
  character: (formData: EvaluationData) => {
    return `You are a character profile generator. Create a detailed character profile based on the following information:
    
    Profile Information:
    Name: ${formData.name}
    Bio: ${formData.bio.join("\n")}
    System: ${formData.system}
    Lore: ${formData.lore.join("\n")}
    Post Examples: ${formData.postExamples.join("\n")}
    Message Examples: ${formData.messageExamples.join("\n")}
    
    Voice Information:
    Adjectives: ${formData.adjectives.join(", ")}
    Knowledge: ${formData.knowledge.join(", ")}
    Topics: ${formData.topics.join(", ")}
    General Style: ${formData.styleAll.join(", ")}
    Post Style: ${formData.stylePost.join(", ")}
    Chat Style: ${formData.styleChat.join(", ")}
    
    Model: ${formData.model}
    
    Generate a complete character profile in the following JSON format:
    
    {
      "name": "Character name",
      "plugins": [],
      "clients": [],
      "modelProvider": "Model provider name",
      "settings": {
        "secrets": {},
        "voice": {
          "model": "Model name"
        }
      },
      "system": "System prompt",
      "bio": ["Bio points"],
      "lore": ["Lore points"],
      "messageExamples": ["Example messages"],
      "postExamples": ["Example posts"],
      "adjectives": ["Character adjectives"],
      "knowledge": ["Character knowledge"],
      "topics": ["Topics of interest"],
      "style": {
        "all": ["General style points"],
        "chat": ["Chat-specific style points"],
        "post": ["Post-specific style points"]
      }
    }
    
    NOTE: Do not include any URL links, pictures, etc. Also, make sure that the name remains the same as the name in the profile information.
    
    Ensure the character profile is cohesive, detailed, and maintains the voice and style specified in the input data.
    ONLY return the JSON object, no additional text or explanation.`
  },
  posts: (character: CharacterData) => {
    return `You are generating posts for a character with the following detailed profile. Pay careful attention to ALL style rules, traits, and constraints:

    CHARACTER PROFILE:
    ${JSON.stringify(character, null, 2)}
    
    REQUIREMENTS:
    1. Style and Tone:
       - Use ONLY the specified style techniques: ${character.style.post.join(", ")}
       - Maintain character traits: ${character.adjectives.join(", ")}
       - Follow ALL style rules consistently
    
    2. Content Guidelines:
       - Stay within these topics: ${character.topics.join(", ")}
       - Use examples as tone/style reference: ${character.postExamples.join(" | ")}
       - Maintain character voice from bio: ${character.bio.join(" | ")}
    
    3. Format and Structure:
       - Follow ALL formatting rules in style.post
       - Maintain consistent structure across posts
       - Use appropriate length and complexity
    
    Generate 4 unique posts that strictly follow these requirements. Each post must reflect:
    - The exact style techniques specified
    - The precise character traits listed
    - The specific topics allowed
    - All formatting rules
    
    Return the posts in this JSON array format:
    [
      {
        "content": "The actual post content",
        "tone": "Specific tone used from character traits",
        "purpose": "Clear purpose aligned with topics",
        "styleTechniques": ["Exact techniques used from style rules"]
      }
    ]
    
    ONLY return the JSON array of posts, no additional text or explanation.`
  },
  review: (character: CharacterData, evaluation: CharacterEvaluation) => {
    return `You are updating a character profile based on post feedback. Your task is to modify the character's traits, style, and constraints to ensure future posts reflect the desired changes.

    Current Character Profile:
    ${JSON.stringify(character, null, 2)}
    
    Feedback Analysis:
    
    Successful Posts (Keep these aspects):
    ${evaluation.acceptedPosts
      .map(
        (post) => `
    Content: ${post.content}
    Tone: ${post.tone}
    Purpose: ${post.purpose}
    Style Techniques: ${post.styleTechniques.join(", ")}
    `
      )
      .join("\n\n")}
    
    Posts Needing Improvement:
    ${evaluation.improvements
      .map(
        (feedback) => `
    Original Post: ${feedback.post.content}
    Issues: ${feedback.metadata.join(", ")}
    Feedback: ${feedback.feedback}
    
    Required Changes:
    - If tone/style issues: Add specific traits and style rules
    - If content issues: Update topics and content guidelines
    - If structure issues: Add specific formatting constraints
    `
      )
      .join("\n\n")}
    
    Instructions:
    1. Analyze the successful posts to identify what works well
    2. For each piece of feedback:
       - Add specific traits that enforce the desired tone/style
       - Add concrete style rules that prevent unwanted patterns
       - Update topics to better reflect desired content
       - Add formatting rules for structural requirements
    3. Ensure all changes are specific and actionable
    4. Preserve successful elements from the original profile
    
    Return an updated character profile that incorporates these changes in this exact JSON format:
    {
      "name": "${character.name}",
      "plugins": ${JSON.stringify(character.plugins)},
      "clients": ${JSON.stringify(character.clients)},
      "modelProvider": "${character.modelProvider}",
      "settings": {
        "secrets": ${JSON.stringify(character.settings.secrets)},
        "voice": {
          "model": "${character.settings.voice.model}"
        }
      },
      "system": "Updated system prompt that enforces new requirements",
      "bio": ["Updated bio points that reflect changes"],
      "lore": ["Updated lore that supports new requirements"],
      "messageExamples": ["Updated example messages showing desired style"],
      "postExamples": ["Updated example posts showing desired format"],
      "adjectives": ["Specific traits that enforce tone/style"],
      "knowledge": ["Updated knowledge that supports new requirements"],
      "topics": ["Updated topics with clear boundaries"],
      "style": {
        "all": ["Specific style rules that enforce feedback"],
        "chat": ["Chat-specific style requirements"],
        "post": ["Post-specific format requirements"]
      }
    }
    
    ONLY return the JSON object, no additional text or explanation.`
  },
}
