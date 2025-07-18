import z from "zod"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { CharacterFileData, GenerationError } from "../createInitialCharacterFile"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

const postExamplesResponseSchema = z.array(z.string())

// Helper function to detect LinkedIn onboarding from form data
function isLinkedInOnboarding(user: any): boolean {
  const onboarding = user.onboarding
  return !!(
    (onboarding as any).professionalTitle ||
    (onboarding as any).companyOrOrganization ||
    (onboarding as any).yearsOfExperience ||
    (onboarding as any).thoughtLeadershipFocus ||
    (onboarding as any).professionalObjectives ||
    (onboarding as any).contentStrategy ||
    (onboarding as any).communicationApproach ||
    (onboarding as any).professionalTone ||
    (onboarding as any).contentTypes ||
    (onboarding as any).commentStyle ||
    (onboarding as any).storytellingApproach ||
    (onboarding as any).thoughtLeadershipStyle ||
    (onboarding as any).linkedinInfluencers ||
    (onboarding as any).peopleToEmulate ||
    (onboarding as any).competitors ||
    // Also check for existing LinkedIn URL as a fallback
    onboarding.linkedinUrl
  )
}

// Helper function to format LinkedIn posts with professional structure
function formatLinkedInPost(content: string): string {
  // Remove emojis using regex
  const cleanContent = content.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '')
  
  // Add professional formatting with line breaks
  const formattedPost = cleanContent
    .replace(/\. /g, '.\n\n') // Add line breaks after sentences
    .replace(/: /g, ':\n\n') // Add breaks after colons
    .replace(/\?\s/g, '?\n\n') // Add breaks after questions
    .replace(/\n\n\n+/g, '\n\n') // Remove excessive line breaks
    .trim() // Remove leading/trailing whitespace
  
  // Return without hashtags for professional LinkedIn content
  return formattedPost
}

// Helper function to create LinkedIn training content from form data
function createLinkedInTrainingContent(user: any): string[] {
  const onboarding = user.onboarding
  
  // Create sophisticated professional posts
  const syntheticPosts = []
  
  // Create industry-specific thought leadership posts
  if ((onboarding as any).thoughtLeadershipFocus && onboarding.industry) {
    syntheticPosts.push(
      `The future of ${onboarding.industry} depends on ${(onboarding as any).thoughtLeadershipFocus}. Here's why this matters for every professional in our space.`,
      `After ${(onboarding as any).yearsOfExperience || 'several'} years in ${onboarding.industry}, I've learned that ${(onboarding as any).thoughtLeadershipFocus} is the key differentiator between good and great companies.`,
      `Three critical insights about ${(onboarding as any).thoughtLeadershipFocus} that every ${onboarding.industry} professional should understand:\n\n1. Context matters more than tools\n2. People drive transformation, not technology\n3. Sustainable change requires cultural alignment`
    )
  }
  
  // Create posts based on professional experience
  if ((onboarding as any).companyOrOrganization && (onboarding as any).professionalTitle) {
    syntheticPosts.push(
      `What I've learned as ${(onboarding as any).professionalTitle} at ${(onboarding as any).companyOrOrganization}: Success isn't just about what you know—it's about how you apply that knowledge to solve real problems.`,
      `Reflecting on my role as ${(onboarding as any).professionalTitle}: The best decisions come from combining data insights with human intuition.`
    )
  }
  
  // Create posts based on existing schema fields
  if (onboarding.shortDescription) {
    syntheticPosts.push(
      `What I do: ${onboarding.shortDescription}. But more importantly, here's why it matters for the future of ${onboarding.industry || 'our industry'}.`,
      `The story behind what I do: ${onboarding.shortDescription}. Success comes from understanding the human element first.`
    )
  }
  
  if (onboarding.background) {
    syntheticPosts.push(
      `My background in ${onboarding.background} taught me that the best solutions come from understanding the human element first, then building the technology around it.`,
      `Reflecting on my journey from ${onboarding.background} to where I am today: The biggest lesson is that expertise without empathy is just knowledge without impact.`
    )
  }
  
  // If we have few posts, create more generic professional content
  if (syntheticPosts.length < 8) {
    syntheticPosts.push(
      `The most overlooked aspect of professional growth? Learning to ask the right questions before providing solutions.`,
      `What I wish I knew earlier in my career: Your network isn't just who you know—it's who knows your work and trusts your judgment.`,
      `The key to sustainable success in any industry: Focus on creating value for others, and value will return to you.`,
      `Leadership isn't about being the smartest person in the room—it's about making everyone else smarter.`
    )
  }
  
  // Format posts with proper LinkedIn structure
  const formattedPosts = syntheticPosts.map(post => formatLinkedInPost(post))
  
  return formattedPosts.slice(0, 12) // Limit to 12 high-quality posts
}

export default async function generatePostExamples(data: CharacterFileData) {
  // Check for LinkedIn onboarding flow first - use synthetic LinkedIn content
  if (isLinkedInOnboarding(data.user)) {
    logger.info("[Generate Post Examples] Using LinkedIn onboarding flow - generating professional posts")
    const linkedinPosts = createLinkedInTrainingContent(data.user)
    if (linkedinPosts.length > 0) {
      return linkedinPosts
    }
  }
  
  // Check for LinkedIn profile data - use about section and experiences as content
  if (data.linkedinData && (data.linkedinData.about || data.linkedinData.experiences)) {
    logger.info("[Generate Post Examples] Using LinkedIn profile data to generate professional posts")
    const linkedinPosts = []
    
    // Use about section if available
    if (data.linkedinData.about && data.linkedinData.about.length > 100) {
      linkedinPosts.push(formatLinkedInPost(`My professional philosophy: ${data.linkedinData.about}`))
    }
    
    // Use experiences if available
    if (data.linkedinData.experiences && data.linkedinData.experiences.length > 0) {
      const experiencePosts = data.linkedinData.experiences
        .filter(exp => exp.description && exp.description.length > 50)
        .slice(0, 6)
        .map(exp => formatLinkedInPost(`My experience as ${exp.title} at ${exp.company}: ${exp.description}`))
      linkedinPosts.push(...experiencePosts)
    }
    
    if (linkedinPosts.length > 0) {
      return linkedinPosts.slice(0, 12)
    }
  }

  
  // For post examples, fall back to Twitter data if available
  if (!data.tweets || data.tweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap((file) => file.examples)
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    logger.warn(
      "[Generate Post Examples] No LinkedIn or Twitter data available - generating fallback examples",
    )
    return await generateFallbackPostExamples(data)
  }

  // Collect all selected tweets from all accounts
  const allTweets = data.tweets.flatMap((tweet) => tweet.selectedTweets)

  if (allTweets.length === 0) {
    // If no tweets but we have file examples, use those
    if (data.files.postExamples.length > 0) {
      const allFileExamples = data.files.postExamples.flatMap((file) => file.examples)
      return allFileExamples.slice(0, 12) // Limit to 12 examples
    }
    logger.warn(
      "[Generate Post Examples] No selected tweets or file examples available - generating fallback examples",
    )
    return await generateFallbackPostExamples(data)
  }

  const postLengthMin = data.user.onboarding.typicalPostLength[0] * 4 // Convert to character count
  const postLengthMax = data.user.onboarding.typicalPostLength[1] * 4

  const filteredAllTweetsByLength = allTweets.filter((tweet) => {
    const length = tweet.length
    return length >= postLengthMin - 15 && length <= 280
  })

  // Add file examples to the pool if available
  const fileExamples = data.files.postExamples.flatMap((file) =>
    file.examples.filter((example) => {
      const length = example.length
      return length >= postLengthMin - 15 && length <= 280
    }),
  )

  const allExamples = [...filteredAllTweetsByLength, ...fileExamples]

  // If we have enough high-quality examples, use them directly
  if (allExamples.length >= 8) {
    // Take the first 8-12 examples
    return allExamples.slice(0, Math.min(12, allExamples.length))
  }

  // If we don't have enough examples, use LLM to generate additional examples
  // based on the existing content and onboarding data
  const promptData = {
    name: data.user.onboarding.name,
    existingTweets: allTweets,
    fileExamples: data.files.postExamples,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    typicalPostLength: data.user.onboarding.typicalPostLength,
  }

  const prompt = `Based on the following content from ${promptData.name}, generate additional post examples that match their style and voice. These will be used as examples for an AI persona.

${
  promptData.existingTweets.length > 0
    ? `Existing posts from ${promptData.name}:
${promptData.existingTweets.map((tweet, index) => `${index + 1}. ${tweet}`).join("\n")}`
    : ""
}

${
  promptData.fileExamples.length > 0
    ? `Additional content examples from their files:
    
${promptData.fileExamples.map((file, index) => {
  return `
    File ${index + 1} Summary: ${file.summary}
    File ${index + 1} Examples: ${file.examples.join(" | ")}
  `
})}`
    : ""
}

Context:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "Not specified"}
- Each post length MUST be between ${postLengthMin} to ${postLengthMax} characters

Generate ${Math.max(8 - allExamples.length, 3)} additional post examples that:
1. Match the writing style and tone of the existing content
2. Cover similar topics and themes
3. Feel authentic to this person's voice
4. Are between ${postLengthMin} to ${postLengthMax} characters
5. Align with their goals and target audience

Return the posts exactly as they would appear on social media, including any hashtags, mentions, or formatting the person typically uses.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  const response = await callLLM<string[]>(prompt, {
    apiKey: ANTHROPIC_CHAR_KEY,
    maxTokens: 3000,
    zodSchema: postExamplesResponseSchema,
  })
  if (!response || response.length === 0) {
    throw new GenerationError("[Generate Post Examples] Failed to generate post examples")
  }

  // make sure that posts are within the length range +- 20 characters (up to 280 characters)
  const validPosts = response.filter((post) => {
    const length = post.length
    return length >= postLengthMin - 15 && length <= Math.min(postLengthMax + 15, 280)
  })

  // Combine existing examples with generated ones
  return [...allExamples, ...validPosts].slice(0, 12)
}

async function generateFallbackPostExamples(data: CharacterFileData): Promise<string[]> {
  const postLengthMin = data.user.onboarding.typicalPostLength[0] * 4 // Convert to character count
  const postLengthMax = data.user.onboarding.typicalPostLength[1] * 4

  const promptData = {
    name: data.user.onboarding.name,
    personalOrBrand: data.user.onboarding.personalOrBrand,
    overallGoals: data.user.onboarding.overallGoals,
    audienceTarget: data.user.onboarding.audienceTarget,
    typicalPostLength: data.user.onboarding.typicalPostLength,
  }

  // Check if this is LinkedIn onboarding to generate professional content
  const isLinkedIn = isLinkedInOnboarding(data.user)
  const platformContext = isLinkedIn ? "LinkedIn professional posts" : "social media posts"
  const platformGuidelines = isLinkedIn 
    ? "Create professional LinkedIn posts that demonstrate thought leadership and expertise. No hashtags or emojis. Use professional language and structure."
    : "Create engaging social media posts that include appropriate hashtags and formatting."

  const prompt = `Generate ${platformContext} for ${promptData.name}. Since no existing content is available, create posts that would be appropriate for this persona.

Context:
- This is for a ${promptData.personalOrBrand} brand
- Goals: ${promptData.overallGoals.join(", ")}
- Target audience: ${promptData.audienceTarget || "General audience"}
- Each post length MUST be between ${postLengthMin} to ${postLengthMax} characters
- Platform: ${isLinkedIn ? "LinkedIn (professional)" : "General social media"}

${platformGuidelines}

Generate 8 post examples that:
1. Are appropriate for their goals and brand type
2. Match their target audience
3. Are between ${postLengthMin} to ${postLengthMax} characters
4. Cover diverse topics relevant to their goals
5. Feel authentic and engaging
6. Include variety in tone and style
7. ${isLinkedIn ? "Demonstrate professional expertise and thought leadership" : "Include appropriate social media formatting"}

Return the posts exactly as they would appear on the platform.

IMPORTANT: Return only valid XML. Do not include any other text or explanation.`

  try {
    const response = await callLLM<string[]>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2000,
      maxTimeout: 60000, // Increase timeout to 60 seconds
      zodSchema: postExamplesResponseSchema,
    })

    if (!response || response.length === 0) {
      logger.error("[Generate Fallback Post Examples] Failed to generate fallback post examples")
      return getDefaultPostExamples(data)
    }

    // Filter posts by length
    const validPosts = response.filter((post) => {
      const length = post.length
      return length >= postLengthMin - 15 && length <= Math.min(postLengthMax + 15, 280)
    })

    if (validPosts.length === 0) {
      logger.warn("[Generate Fallback Post Examples] No valid posts generated, using defaults")
      return getDefaultPostExamples(data)
    }

    return validPosts.slice(0, 8)
  } catch (error) {
    logger.error("[Generate Fallback Post Examples] Error generating fallback examples:", error)
    return getDefaultPostExamples(data)
  }
}

function getDefaultPostExamples(data: CharacterFileData): string[] {
  const goals = data.user.onboarding.overallGoals.join(", ")
  const brand = data.user.onboarding.personalOrBrand
  const name = data.user.onboarding.name
  const isLinkedIn = isLinkedInOnboarding(data.user)

  // Return LinkedIn-appropriate defaults for LinkedIn onboarding
  if (isLinkedIn) {
    return [
      `The most valuable lesson I've learned in my career: Success isn't about having all the answers—it's about asking the right questions.`,
      `What I've discovered about leadership: The best leaders don't just build great products, they build great teams.`,
      `My philosophy on professional growth: Focus on creating value for others, and value will return to you.`,
      `The intersection of technology and human insight is where the most meaningful innovations happen.`,
      `Reflecting on my journey: The biggest breakthroughs come from combining expertise with empathy.`,
      `What I wish I knew earlier in my career: Your network isn't just who you know—it's who trusts your judgment.`,
      `The key to sustainable success: Building systems that can adapt and evolve with changing circumstances.`,
      `Professional truth: Consistency beats perfection every time.`,
    ]
  }

  // Return some basic default examples based on their goals and brand type
  const baseExamples = [
    `Excited to share my latest insights on ${goals}. What trends are you seeing in your field?`,
    `Just finished working on something amazing. The power of ${goals} never ceases to inspire me.`,
    `Monday motivation: Remember that every expert was once a beginner. Keep pushing forward! 💪`,
    `Grateful for the opportunity to connect with so many like-minded people. This community is incredible.`,
    `Quick tip: Focus on progress, not perfection. Small steps lead to big results.`,
    `Reflecting on this week's learnings. Growth happens when we step outside our comfort zone.`,
    `Anyone else find that the best ideas come when you least expect them? 💡`,
    `Building something meaningful takes time, but the journey is just as important as the destination.`,
  ]

  // Adjust examples based on brand type
  if (brand === "brand") {
    return [
      `Our latest initiative focusing on ${goals} is showing promising results. Innovation drives progress.`,
      `Team collaboration leads to breakthrough moments. Proud of what we've accomplished together.`,
      `Industry insights: The landscape is evolving rapidly. Staying adaptable is key to success.`,
      `Client success stories remind us why we do what we do. Impact matters more than metrics.`,
      `Looking ahead to Q4 goals. Strategic planning and execution will be our focus areas.`,
      `Investing in our team's growth continues to be our top priority. People-first approach works.`,
      `Market trends suggest exciting opportunities ahead. Ready to embrace the challenges.`,
      `Partnerships and collaboration unlock new possibilities. Excited about upcoming announcements.`,
    ]
  }

  return baseExamples
}
