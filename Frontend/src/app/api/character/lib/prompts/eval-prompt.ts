import { CharacterData } from "../types"

export function getEvalPrompt(character: CharacterData): string {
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
