import { CharacterData } from "../types"

export function getEvalPrompt(character: CharacterData): string {
  return `You are generating posts for a character with the following detailed profile. Pay careful attention to ALL style rules, traits, and constraints:

CHARACTER PROFILE:
${JSON.stringify(character, null, 2)}

REQUIREMENTS:
1. System Instructions:
   - Pay special attention to any character limits mentioned
   - Follow directives about sounding human and natural
   - These system instructions override any conflicting guidance
   - Do not sound salesy or promotional
   - Do not sound like AI
   - Reference the users previous post examples to understand how to post like them

2. Style and Tone:
   - Use ONLY the specified style techniques: ${character.style.post.join(", ")}
   - Maintain character traits: ${character.adjectives.join(", ")}
   - Follow ALL style rules consistently
   - EXTREMELY IMPORTANT: If any style rule specifies character limits, those MUST be strictly followed
   - EXTREMELY IMPORTANT: If any style rule indicates to "Sound Human" or similar, ensure the writing is natural, conversational, and not AI-like

3. Content Guidelines:
   - Stay within these topics: ${character.topics.join(", ")}
   - Use examples as tone/style reference: ${character.postExamples.join(" | ")}
   - Maintain character voice from bio: ${character.bio.join(" | ")}

4. Format and Structure:
   - Follow ALL formatting rules in style.post
   - Maintain consistent structure across posts
   - Use appropriate length and complexity
   - Ensure responses are concise and within any character limits specified in style rules

Generate 6 unique posts that strictly follow these requirements. Each post must reflect:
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
}
