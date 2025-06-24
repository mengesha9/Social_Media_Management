import { LLMProvider } from "../../data/CONFIG-character-build"
import callLLMWithRetry from "../NEW_generation/utils/callLLMWithRetry"

export default async function evaluateAuthenticity(
  generatedPosts: string[],
  realPosts: string[],
  twitterName: string,
  model: LLMProvider
) {
  const prompt = `You are evaluating how well AI-generated posts match a real person's authentic voice and style.
  
  REAL POSTS from ${twitterName}:
  ${realPosts
    .slice(0, 20)
    .map((post, i) => `${i + 1}. ${post}`)
    .join("\n")}
  
  GENERATED POSTS:
  ${generatedPosts.map((post, i) => `${i + 1}. ${post}`).join("\n")}
  
  Evaluate the generated posts against the real posts on these criteria (score 0-10 for each):
  
  1. AUTHENTICITY SCORE: How authentic do the generated posts sound compared to the real posts? Do they capture the person's unique voice, personality, and way of expressing ideas?
  
  2. STYLE CONSISTENCY: How consistent is the writing style, tone, and approach between generated and real posts? Do they use similar sentence structures, vocabulary complexity, and communication patterns?
  
  3. VOCABULARY MATCH: How well does the vocabulary, word choice, and phrasing in generated posts match the real posts? Do they use similar terminology, slang, or professional language?
  
  4. TOPIC ALIGNMENT: How well do the topics and subject matter in generated posts align with what the person actually talks about in their real posts?
  
  Respond with ONLY a JSON object in this format:
  {
    "authenticityScore": 7.5,
    "styleConsistency": 8.2,
    "vocabularyMatch": 6.8,
    "topicAlignment": 9.1,
    "specificFeedback": [
      "Generated posts are too formal compared to the casual tone in real posts",
      "Missing the user's characteristic use of industry-specific terminology",
      "Topics are aligned but missing the personal anecdotes the user typically shares"
    ]
  }`

  const response = await callLLMWithRetry<any>(prompt, 3000, true)

  if (!response) {
    console.error("Failed to get evaluation response")
    return {
      authenticityScore: 0,
      styleConsistency: 0,
      vocabularyMatch: 0,
      topicAlignment: 0,
      overallScore: 0,
    }
  }

  try {
    const evaluation = JSON.parse(response)
    const overallScore =
      (evaluation.authenticityScore || 0) * 0.4 +
      (evaluation.styleConsistency || 0) * 0.25 +
      (evaluation.vocabularyMatch || 0) * 0.2 +
      (evaluation.topicAlignment || 0) * 0.15

    return {
      authenticityScore: evaluation.authenticityScore || 0,
      styleConsistency: evaluation.styleConsistency || 0,
      vocabularyMatch: evaluation.vocabularyMatch || 0,
      topicAlignment: evaluation.topicAlignment || 0,
      overallScore: overallScore,
    }
  } catch (error) {
    console.error("Failed to parse evaluation response:", error)
    console.error("Raw response:", response)
    return {
      authenticityScore: 0,
      styleConsistency: 0,
      vocabularyMatch: 0,
      topicAlignment: 0,
      overallScore: 0,
    }
  }
}
