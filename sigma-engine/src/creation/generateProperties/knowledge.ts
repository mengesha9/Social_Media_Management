import callLLM from "@squib/llm"
import z from "zod"
import { CharacterFileData, GenerationError } from "../client"

const knowledgeResponseSchema = z.array(z.string())

export default async function generateKnowledge(data: CharacterFileData) {
  const promptData = {
    name: data.onboarding.name,
    industry: data.onboarding.industry,
    serviceDescription: data.onboarding.serviceDescription,
    background: data.onboarding.background,
    skills: null as string[] | null,
    expertise: null as string[] | null,
    topics: null as string[] | null,
    websiteKnowledge: null as string[] | null,
  }

  // Extract skills from LinkedIn
  if (data.linkedinProfile) {
    const profile = data.linkedinProfile

    // Use skills directly from profile if available
    if (profile.skills && profile.skills.length > 0) {
      promptData.skills = profile.skills
    } else {
      // Fallback: Extract skills from various places in the profile
      const skillsFromEducation =
        profile.educations_details
          ?.match(/Skills:.*$/)?.[0]
          ?.replace("Skills:", "")
          .split("|") || []
      const skillsFromExperience =
        profile.experience
          ?.flatMap(
            (exp) =>
              exp.description
                ?.match(/Skills:.*$/)?.[0]
                ?.replace("Skills:", "")
                .split(" · ") || [],
          )
          .filter(Boolean) || []

      promptData.skills = [...new Set([...skillsFromEducation, ...skillsFromExperience])]
    }

    // Extract areas of expertise from experience titles and descriptions
    promptData.expertise =
      profile.experience?.map((exp) => `${exp.title} - ${exp.company}`).slice(0, 5) || []
  }

  // Extract topics from social media posts
  if (data.twitterData || data.linkedinTimeline) {
    const allPosts = [
      ...(data.twitterData?.flatMap((result) => result.tweets.map((tweet) => tweet.fullText)) ||
        []),
      ...(data.linkedinTimeline?.map((post) => post.post_text).filter(Boolean) || []),
    ]

    // This is a simple topic extraction - in production you might want to use NLP
    const commonWords = new Set([
      "the",
      "and",
      "for",
      "with",
      "that",
      "this",
      "from",
      "have",
      "will",
      "are",
      "can",
      "but",
      "not",
      "all",
      "would",
      "there",
      "their",
      "what",
      "out",
      "about",
      "who",
      "get",
      "which",
      "when",
      "make",
      "like",
      "time",
      "just",
      "know",
      "take",
      "into",
      "year",
      "your",
      "some",
      "could",
      "them",
      "see",
      "other",
      "than",
      "then",
      "now",
      "look",
      "only",
      "come",
      "its",
      "over",
      "think",
      "also",
      "back",
      "after",
      "use",
      "two",
      "how",
      "our",
      "work",
      "well",
      "way",
      "even",
      "new",
      "want",
      "because",
      "any",
      "these",
      "give",
      "day",
      "most",
      "us",
    ])

    const wordFrequency: Record<string, number> = {}
    allPosts.forEach((post) => {
      const words = post?.toLowerCase().match(/\b\w+\b/g) || []
      words.forEach((word) => {
        if (word.length > 4 && !commonWords.has(word)) {
          wordFrequency[word] = (wordFrequency[word] || 0) + 1
        }
      })
    })

    // Get top frequent words as potential topics
    promptData.topics = Object.entries(wordFrequency)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20)
      .map(([word]) => word)
  }

  // Extract knowledge from website summaries
  if (data.websiteSummaries && data.websiteSummaries.length > 0) {
    const websiteKnowledgePoints: string[] = []

    data.websiteSummaries.forEach((summary) => {
      // Add all relevant knowledge points from each website
      if (summary.relevantKnowledge && summary.relevantKnowledge.length > 0) {
        websiteKnowledgePoints.push(...summary.relevantKnowledge)
      }
    })

    promptData.websiteKnowledge = websiteKnowledgePoints.length > 0 ? websiteKnowledgePoints : null
  }

  const prompt = `Generate a comprehensive list of knowledge areas for ${promptData.name}'s AI persona. These should represent areas where they have deep expertise, understanding, or insight.

Available information:
${promptData.industry ? `Industry: ${promptData.industry}` : ""}
${promptData.serviceDescription ? `Services/Value offered: ${promptData.serviceDescription}` : ""}
${promptData.background ? `Background: ${promptData.background}` : ""}

${
  promptData.skills && promptData.skills.length > 0
    ? `Technical skills: ${promptData.skills.join(", ")}`
    : ""
}

${
  promptData.expertise && promptData.expertise.length > 0
    ? `Areas of professional expertise:
${promptData.expertise.join("\n")}`
    : ""
}

${
  promptData.topics && promptData.topics.length > 0
    ? `Frequently discussed topics: ${promptData.topics.join(", ")}`
    : ""
}

${
  promptData.websiteKnowledge && promptData.websiteKnowledge.length > 0
    ? `Knowledge from their website(s) and online presence:
${promptData.websiteKnowledge.map((k) => `- ${k}`).join("\n")}`
    : ""
}

Generate 8-12 knowledge statements that represent:
- Core areas of expertise
- Industry-specific knowledge
- Technical competencies
- Unique insights or perspectives
- Practical experience areas

Each statement should be a complete sentence describing what they know or understand deeply.

Examples:
- "Deep understanding of machine learning algorithms and their practical applications in finance"
- "Extensive knowledge of supply chain optimization and logistics management"
- "Expert in crafting compelling narratives for B2B technology companies"

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: process.env.CEREBRAS_API_KEY!,
    provider: "cerebras",
    maxTokens: 3000,
    zodSchema: knowledgeResponseSchema,
  })

  if (!response || response.length === 0) {
    throw new GenerationError("knowledge")
  }

  return response
}
