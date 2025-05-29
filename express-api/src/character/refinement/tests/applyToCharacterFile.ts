import Together from "together-ai"
import { TargetCharacterAttributes } from "../../initial-creation/createInitialCharacterFileFromTweets"
import { RefinementSuggestion } from "./similarity"

const togetherKey = process.env.TOGETHER_API_KEY!

if (!togetherKey) {
  console.error("TOGETHER_API_KEY is not set")
  process.exit(1)
}

const together = new Together({
  apiKey: togetherKey,
})

/**
 * Apply suggested refinements to a character file
 */
export async function applyRefinementsToCharacterFile(
  characterFile: TargetCharacterAttributes,
  suggestions: RefinementSuggestion[]
): Promise<TargetCharacterAttributes> {
  // Skip if no suggestions
  if (suggestions.length === 0) {
    return { ...characterFile }
  }

  // Sort suggestions by priority
  const sortedSuggestions = [...suggestions].sort((a, b) => {
    const priorityValue = { high: 3, medium: 2, low: 1 }
    return priorityValue[b.priority] - priorityValue[a.priority]
  })

  try {
    // Create a prompt for the LLM to apply the changes
    const prompt = `
  I have a character file for generating Twitter posts, and a set of suggestions to improve it.
  Please apply these suggestions to create an improved character file.
  
  CURRENT CHARACTER FILE:
  \`\`\`json
  ${JSON.stringify(characterFile, null, 2)}
  \`\`\`
  
  SUGGESTIONS TO APPLY (in priority order):
  ${sortedSuggestions
    .map(
      (s, i) => `
  ${i + 1}. Field: ${s.field}
     Suggested change: ${s.suggestedChange}
     Reasoning: ${s.reasoning}
     Priority: ${s.priority}
  `
    )
    .join("\n")}
  
  TASK:
  Apply these suggestions to create an improved character file. For each suggestion:
  1. Understand what needs to be changed in the specified field
  2. Make the change while preserving the structure and other important aspects
  3. Ensure the changes are coherent and don't conflict with other parts
  
  Return ONLY the complete updated character file as a valid JSON object, with no additional explanation.
  The returned JSON should match exactly the TargetCharacterAttributes type structure.
  `

    // Call the LLM to apply the changes
    const response = await together.chat.completions.create({
      model: "meta-llama/Llama-4-Scout-17B-16E-Instruct",
      messages: [
        {
          role: "system",
          content:
            "You are a specialized AI assistant that modifies character files based on specific suggestions. You return only valid JSON without additional commentary.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 2500,
    })

    if (!response.choices[0].message || !response.choices[0].message.content) {
      throw new Error("No content in response")
    }

    const content = response.choices[0].message.content

    try {
      // Extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const updatedCharacterFile = JSON.parse(
          jsonMatch[0]
        ) as TargetCharacterAttributes

        // Validate the structure to ensure critical fields weren't lost
        validateCharacterFileStructure(updatedCharacterFile, characterFile)

        return updatedCharacterFile
      } else {
        console.warn(
          "Failed to extract JSON from LLM response. Falling back to manual application."
        )
        return applyRefinementsManually(characterFile, sortedSuggestions)
      }
    } catch (parseError) {
      console.error("Error parsing LLM response as JSON:", parseError)

      // Fall back to manual application
      return applyRefinementsManually(characterFile, sortedSuggestions)
    }
  } catch (error) {
    console.error("Error applying refinements with LLM:", error)

    // Fall back to manual application
    return applyRefinementsManually(characterFile, sortedSuggestions)
  }
}

/**
 * Validate that the updated character file has all required fields
 * If any are missing, restore them from the original
 */
function validateCharacterFileStructure(
  updatedFile: TargetCharacterAttributes,
  originalFile: TargetCharacterAttributes
): void {
  // Ensure all top-level fields exist
  const requiredFields: (keyof TargetCharacterAttributes)[] = [
    "system",
    "bio",
    "lore",
    "postExamples",
    "adjectives",
    "knowledge",
    "topics",
    "messageExamples",
    "style",
  ]

  requiredFields.forEach((field: keyof TargetCharacterAttributes) => {
    if (updatedFile[field] === undefined) {
      ;(updatedFile[field] as any) = originalFile[field]
    }
  })

  // Ensure style subfields exist
  const styleFields = ["all", "chat", "post"] as const
  styleFields.forEach((styleField) => {
    if (!updatedFile.style[styleField]) {
      updatedFile.style[styleField] = originalFile.style[styleField]
    }
  })
}

/**
 * Fallback function to apply refinements through code when LLM approach fails
 */
function applyRefinementsManually(
  characterFile: TargetCharacterAttributes,
  suggestions: RefinementSuggestion[]
): TargetCharacterAttributes {
  // Create a deep copy of the character file to modify
  const updatedFile: TargetCharacterAttributes = JSON.parse(
    JSON.stringify(characterFile)
  )

  // Apply each suggestion one by one
  suggestions.forEach((suggestion) => {
    const { field, suggestedChange } = suggestion

    switch (field) {
      case "system":
        applySuggestionToSystem(updatedFile, suggestedChange)
        break

      case "style":
        applySuggestionToStyle(updatedFile, suggestedChange)
        break

      case "postExamples":
        applySuggestionToPostExamples(updatedFile, suggestedChange)
        break

      case "topics":
        applySuggestionToTopics(updatedFile, suggestedChange)
        break

      case "knowledge":
        applySuggestionToKnowledge(updatedFile, suggestedChange)
        break

      case "adjectives":
        applySuggestionToAdjectives(updatedFile, suggestedChange)
        break

      case "bio":
        applySuggestionToBio(updatedFile, suggestedChange)
        break

      case "lore":
        applySuggestionToLore(updatedFile, suggestedChange)
        break
    }
  })

  return updatedFile
}

/**
 * Apply a suggestion to the system field
 */
function applySuggestionToSystem(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Extract specific instruction from the suggestion
  const addMatch = suggestedChange.match(/Add to system prompt: ["'](.+?)["']/i)
  if (addMatch) {
    const instructionToAdd = addMatch[1]
    // Check if this instruction or similar already exists
    if (!updatedFile.system.includes(instructionToAdd)) {
      updatedFile.system = `${updatedFile.system} ${instructionToAdd}`
    }
    return
  }

  // Handle replacement suggestions
  const replaceMatch = suggestedChange.match(/Replace .+ with ["'](.+?)["']/i)
  if (replaceMatch) {
    const newContent = replaceMatch[1]
    updatedFile.system = newContent
    return
  }

  // If we can't parse the suggestion specifically, just append it with a note
  if (!updatedFile.system.includes(suggestedChange)) {
    updatedFile.system = `${updatedFile.system} Additional guidance: ${suggestedChange}`
  }
}

/**
 * Apply a suggestion to the style field
 */
function applySuggestionToStyle(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to determine which style subfield to update
  let targetSubfield: keyof typeof updatedFile.style = "all"

  if (
    suggestedChange.includes("style.post") ||
    suggestedChange.toLowerCase().includes("tweet") ||
    suggestedChange.toLowerCase().includes("post")
  ) {
    targetSubfield = "post"
  } else if (
    suggestedChange.includes("style.chat") ||
    suggestedChange.toLowerCase().includes("chat") ||
    suggestedChange.toLowerCase().includes("message")
  ) {
    targetSubfield = "chat"
  }

  // Extract the style element to add
  const styleElementMatch =
    suggestedChange.match(/Add .+: ["'](.+?)["']/i) ||
    suggestedChange.match(/["'](.+?)["']/)

  if (styleElementMatch) {
    const styleElement = styleElementMatch[1]

    // Check if this style element or similar already exists
    if (
      !updatedFile.style[targetSubfield].some((item) =>
        item.toLowerCase().includes(styleElement.toLowerCase())
      )
    ) {
      updatedFile.style[targetSubfield].push(styleElement)
    }
  } else {
    // Fallback: add the whole suggestion as a style element
    const cleanedSuggestion = suggestedChange
      .replace(/Add to style\.(post|chat|all): /i, "")
      .replace(/["']/g, "")

    if (
      cleanedSuggestion &&
      !updatedFile.style[targetSubfield].includes(cleanedSuggestion)
    ) {
      updatedFile.style[targetSubfield].push(cleanedSuggestion)
    }
  }
}

/**
 * Apply a suggestion to the postExamples field
 */
function applySuggestionToPostExamples(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract examples from the suggestion
  const examples = extractExamplesFromSuggestion(suggestedChange)

  if (examples.length > 0) {
    // Add new examples that don't already exist
    examples.forEach((example) => {
      if (!updatedFile.postExamples.includes(example)) {
        updatedFile.postExamples.push(example)
      }
    })
  }
}

/**
 * Apply a suggestion to the topics field
 */
function applySuggestionToTopics(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract topics from the suggestion
  const topicsMatch = suggestedChange.match(/Add these topics: (.+)/i)

  if (topicsMatch) {
    const topicsString = topicsMatch[1]
    const newTopics = topicsString
      .split(/,\s*/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0)

    // Add new topics that don't already exist
    newTopics.forEach((topic) => {
      if (!updatedFile.topics.includes(topic)) {
        updatedFile.topics.push(topic)
      }
    })
  }
}

/**
 * Apply a suggestion to the knowledge field
 */
function applySuggestionToKnowledge(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract knowledge items from the suggestion
  const knowledgeMatch = suggestedChange.match(
    /Add these knowledge items: (.+)/i
  )

  if (knowledgeMatch) {
    const knowledgeString = knowledgeMatch[1]
    const newKnowledgeItems = knowledgeString
      .split(/,\s*/)
      .map((k) => k.trim())
      .filter((k) => k.length > 0)

    // Add new knowledge items that don't already exist
    newKnowledgeItems.forEach((item) => {
      if (!updatedFile.knowledge.includes(item)) {
        updatedFile.knowledge.push(item)
      }
    })
  }
}

/**
 * Apply a suggestion to the adjectives field
 */
function applySuggestionToAdjectives(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract adjectives from the suggestion
  const adjectivesMatch = suggestedChange.match(/Add these adjectives: (.+)/i)

  if (adjectivesMatch) {
    const adjectivesString = adjectivesMatch[1]
    const newAdjectives = adjectivesString
      .split(/,\s*/)
      .map((a) => a.trim())
      .filter((a) => a.length > 0)

    // Add new adjectives that don't already exist
    newAdjectives.forEach((adj) => {
      if (!updatedFile.adjectives.includes(adj)) {
        updatedFile.adjectives.push(adj)
      }
    })
  }
}

/**
 * Apply a suggestion to the bio field
 */
function applySuggestionToBio(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract bio elements from the suggestion
  const bioMatch = suggestedChange.match(/Add to bio: ["'](.+?)["']/i)

  if (bioMatch) {
    const bioElement = bioMatch[1]

    // Add new bio element if it doesn't already exist
    if (!updatedFile.bio.includes(bioElement)) {
      updatedFile.bio.push(bioElement)
    }
  }
}

/**
 * Apply a suggestion to the lore field
 */
function applySuggestionToLore(
  updatedFile: TargetCharacterAttributes,
  suggestedChange: string
): void {
  // Try to extract lore elements from the suggestion
  const loreMatch = suggestedChange.match(/Add to lore: ["'](.+?)["']/i)

  if (loreMatch) {
    const loreElement = loreMatch[1]

    // Add new lore element if it doesn't already exist
    if (!updatedFile.lore.includes(loreElement)) {
      updatedFile.lore.push(loreElement)
    }
  }
}

/**
 * Extract examples from a suggestion string
 */
function extractExamplesFromSuggestion(suggestion: string): string[] {
  // Try to find examples in various formats
  // 1. JSON array format
  const jsonMatch = suggestion.match(/\[([\s\S]*?)\]/)
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0])
    } catch (e) {
      // Not valid JSON, continue with other methods
    }
  }

  // 2. Examples with quotes
  const quotedExamples: string[] = []
  const quoteRegex = /["'](.+?)["']/g
  let match
  while ((match = quoteRegex.exec(suggestion)) !== null) {
    quotedExamples.push(match[1])
  }

  if (quotedExamples.length > 0) {
    return quotedExamples
  }

  // 3. Examples separated by newlines or bullets
  return suggestion
    .split(/\n|•/)
    .map((line) => line.trim())
    .filter(
      (line) =>
        line.length > 10 &&
        !line.startsWith("Add") &&
        !line.startsWith("Replace")
    )
}
