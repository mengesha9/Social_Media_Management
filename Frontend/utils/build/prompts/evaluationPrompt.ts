import { EvaluationData } from "@/context/build/agent-build-provider"
import { CharacterEvaluation } from "@/types/agent"

type EvaluationPrompts = {
  character: (formData: EvaluationData) => string
  posts: (character: EvaluationData) => string
  review: (character: EvaluationData, evaluation: CharacterEvaluation) => string
}
export const evaluationPrompt: EvaluationPrompts = {
  character: (formData: EvaluationData) => {
    return `You are a character profile generator. Create a detailed character profile based on the following information:
      
      Profile Information:
      Name: ${formData.name}
      Bio: ${formData.bio.join("\n")}
      Adjectives: ${formData.adjectives.join(", ")}
      System Prompt: ${formData.systemPrompt}
      Post Examples: ${formData.postExamples.join("\n")}
      Message Examples: ${formData.messageExamples.join("\n")}
      
      Voice Information:
      Knowledge: ${formData.knowledge.join(", ")}
      Lore: ${formData.lore.join("\n")}
      Topics: ${formData.topics.join(", ")}
      General Style: ${formData.generalStyle.join(", ")}
      Post Style: ${formData.postStyle.join(", ")}
      Chat Style: ${formData.chatStyle.join(", ")}
      
      Model: ${formData.modelProvider}
      
      Generate a complete character profile in the following JSON format:
      {
        "name": ${formData.name},
        "bio": ["Bio points"],
        "adjectives": ["Character adjectives"],
        "systemPrompt": "System prompt",
        "postExamples": ["Example posts"],
        "messageExamples": ["Example messages"],
        "knowledge": ["Character knowledge"],
        "lore": ["Lore points"],
        "topics": ["Topics of interest"],
        "generalStyle": ["General style points"],
        "chatStyle": ["Chat-specific style points"],
        "postStyle": ["Post-specific style points"]
        "modelProvider": ${formData.modelProvider},
      }
      
      NOTE: Do not include any URL links, pictures, etc. Also, make sure that the name and modelProvider values remain the same.
      
      Ensure the character profile is cohesive, detailed, and maintains the voice and style specified in the input data.
      ONLY return the JSON object, no additional text or explanation.`
  },
  review: (character: EvaluationData, evaluation: CharacterEvaluation) => {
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
        "name": ${character.name},
        "bio": ["Bio points"],
        "adjectives": ["Character adjectives"],
        "systemPrompt": "System prompt",
        "postExamples": ["Example posts"],
        "messageExamples": ["Example messages"],
        "knowledge": ["Character knowledge"],
        "lore": ["Lore points"],
        "topics": ["Topics of interest"],
        "generalStyle": ["General style points"],
        "chatStyle": ["Chat-specific style points"],
        "postStyle": ["Post-specific style points"]
        "modelProvider": ${character.modelProvider},
      }
      
      ONLY return the JSON object, no additional text or explanation.`
  },
  posts: (character: EvaluationData) => {
    return `You are generating posts for a character with the following detailed profile. Pay careful attention to ALL style rules, traits, and constraints:
  
      CHARACTER PROFILE:
      ${JSON.stringify(character, null, 2)}
      
      REQUIREMENTS:
      1. Style and Tone:
         - Use ONLY the specified style techniques: ${character.postStyle.join(", ")}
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
}
