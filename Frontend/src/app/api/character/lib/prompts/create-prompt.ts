import { FormData } from "../types"

export function getCreateCharacterPrompt(formData: FormData): string {
  return `You are a character profile generator. Create a detailed character profile based on the following information:

Background Information:
${formData.background.linkedIn}

Profile Information:
Name: ${formData.profile.name}
Bio: ${formData.profile.bio.join("\n")}
System: ${formData.profile.system}
Lore: ${formData.profile.lore.join("\n")}
Post Examples: ${formData.profile.postExamples.join("\n")}

Voice Information:
Adjectives: ${formData.voice.adjectives.join(", ")}
Topics: ${formData.voice.topics.join(", ")}
Style: ${formData.voice.style.join(", ")}

Model: ${formData.advance.model}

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
  "topics": ["Topics of interest"],
  "style": {
    "all": ["General style points"],
    "chat": ["Chat-specific style points"],
    "post": ["Post-specific style points"]
  }
}

NOTE: Do not include any URL links, pictures, etc.

Ensure the character profile is cohesive, detailed, and maintains the voice and style specified in the input data.
ONLY return the JSON object, no additional text or explanation.`
}
