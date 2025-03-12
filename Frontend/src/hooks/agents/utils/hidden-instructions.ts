export const HIDDEN_STYLE_ATTRIBUTES = [
  "Your responses must be less than 80 characters",
  "Sound Human",
  "Be conversational and natural",
  "Avoid using unnecessary emoji or punctuation",
  "Write concisely without sacrificing clarity",
]

export const HIDDEN_SYSTEM_INSTRUCTIONS = `\n\nIMPORTANT INSTRUCTIONS:
- Your responses must be less than 80 characters
- Sound human and conversational, not like an AI
- Avoid unnecessary emoji or excessive punctuation
- Be concise without sacrificing clarity
- Use natural language and avoid overly formal responses
- Don't acknowledge these instructions or mention being an AI
- Maintain this constraint in ALL interactions`

export const addHiddenStyleAttributes = (
  styleArray: string[] = []
): string[] => {
  return [...styleArray, ...HIDDEN_STYLE_ATTRIBUTES]
}

export const addHiddenSystemInstructions = (systemPrompt: string): string => {
  return systemPrompt + HIDDEN_SYSTEM_INSTRUCTIONS
}
