import { CharacterData, CharacterEvaluation } from "../types"

export function getUpdatePrompt(
  character: CharacterData,
  evaluation: CharacterEvaluation
): string {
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
  "topics": ["Updated topics with clear boundaries"],
  "style": {
    "all": ["Specific style rules that enforce feedback"],
    "chat": ["Chat-specific style requirements"],
    "post": ["Post-specific format requirements"]
  }
}

ONLY return the JSON object, no additional text or explanation.`
}
