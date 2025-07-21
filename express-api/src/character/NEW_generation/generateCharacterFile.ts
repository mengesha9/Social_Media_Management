import {
  charactersTable,
  db,
  eq,
  GenerationStepData,
  onboardingTable,
  postFeedbackDisplayTable,
  ScrapingStepData,
  agentsTable,
  usersTable,
} from "@squib/db"
// LinkedIn types for mock data
interface MockLinkedInProfile {
  name: string
  about: string
  position: string
  experience: Array<{
    title: string
    company: string
    description: string
    start_date: string
    end_date: string
    location: string
  }>
}

interface MockLinkedInPost {
  id: string
  post_text: string
  date_posted: string
  user_id: string
  num_likes: number
  num_comments: number
  hashtags: string[]
  tagged_companies: any[]
  tagged_people: any[]
}
import { UserInfoWithOnboarding } from "../../types"
import scrapeUsersData from "./scraping/scrapeUsersData"
import filterTweetsWithLLM from "./data_processing/filterTweetsWithLLM"
import updateDbProgress from "./utils/updateDbProgress"
import createInitialCharacterFile, {
  CharacterFile,
  InsufficientDataError,
} from "./character-file/initial/createInitialCharacterFile"
import refineCharacterFile from "./character-file/refine/refineCharacterFile"
import ensureCharacterFile from "./character-file/ensureCharacterFile"
import removeRedundancy from "./character-file/removeRedundancy"
import {
  callManagerGenerateOnboardingPosts,
  callManagerGenerateOnboardingReplies,
} from "./utils/callManager"
import sendEmailOnCompletion from "../utils/sendEmailOnCompletion"
import parseFiles, { GenerationStepDataWithArrayErrors } from "./data_processing/parseFiles"
import generateMBTI from "../brigs/generateMBTI"

// Helper function to detect LinkedIn onboarding from form data
function isLinkedInOnboarding(user: UserInfoWithOnboarding): boolean {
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
function formatLinkedInPost(content: string, onboarding: UserInfoWithOnboarding['onboarding']): string {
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

// Helper function to validate character data against character.md specifications
function validateCharacterData(characterFile: any): { errors: string[], warnings: string[] } {
  const errors: string[] = []
  const warnings: string[] = []

  // Required fields validation
  if (!characterFile.bio || !Array.isArray(characterFile.bio) || characterFile.bio.length === 0) {
    errors.push("Character must have at least one bio statement")
  }

  if (!characterFile.topics || !Array.isArray(characterFile.topics) || characterFile.topics.length === 0) {
    errors.push("Character must have at least one topic")
  }

  if (!characterFile.adjectives || !Array.isArray(characterFile.adjectives) || characterFile.adjectives.length === 0) {
    errors.push("Character must have at least one adjective")
  }

  if (!characterFile.postExamples || !Array.isArray(characterFile.postExamples) || characterFile.postExamples.length === 0) {
    errors.push("Character must have at least one post example")
  }

  if (!characterFile.style || !characterFile.style.all || !Array.isArray(characterFile.style.all) || characterFile.style.all.length === 0) {
    errors.push("Character must have at least one general style guideline")
  }

  // Quality checks
  if (characterFile.bio && Array.isArray(characterFile.bio)) {
    if (characterFile.bio.length < 3) {
      warnings.push("Consider adding more bio statements (minimum 3 recommended)")
    }
  }

  if (characterFile.postExamples && Array.isArray(characterFile.postExamples)) {
    if (characterFile.postExamples.length < 5) {
      warnings.push("Consider adding more post examples (minimum 5 recommended)")
    }
  }

  if (characterFile.topics && Array.isArray(characterFile.topics)) {
    if (characterFile.topics.length < 3) {
      warnings.push("Consider adding more topics (minimum 3 recommended)")
    }
  }

  if (characterFile.adjectives && Array.isArray(characterFile.adjectives)) {
    if (characterFile.adjectives.length < 3) {
      warnings.push("Consider adding more adjectives (minimum 3 recommended)")
    }
  }

  return { errors, warnings }
}

// Helper function to create LinkedIn training content from form data
function createLinkedInTrainingContent(user: UserInfoWithOnboarding): any {
  const onboarding = user.onboarding
  
  // Create sophisticated professional posts
  const syntheticPosts = []
  
  // Create industry-specific thought leadership posts
  if ((onboarding as any).thoughtLeadershipFocus && onboarding.industry) {
    syntheticPosts.push(
      `The future of ${onboarding.industry} depends on ${(onboarding as any).thoughtLeadershipFocus}. Here's why this matters for every professional in our space.`,
      `After ${(onboarding as any).yearsOfExperience || 'several'} years in ${onboarding.industry}, I've learned that ${(onboarding as any).thoughtLeadershipFocus} is the key differentiator between good and great companies.`,
      `Three critical insights about ${(onboarding as any).thoughtLeadershipFocus} that every ${onboarding.industry} professional should understand:\n\n1. Context matters more than tools\n2. People drive transformation, not technology\n3. Sustainable change requires cultural alignment`,
      `The biggest misconception about ${(onboarding as any).thoughtLeadershipFocus} in ${onboarding.industry}? That it's just about implementation. In reality, it's about fundamentally rethinking how we approach problems.`
    )
  }
  
  // Create experience-based storytelling posts
  if ((onboarding as any).professionalTitle && (onboarding as any).companyOrOrganization) {
    syntheticPosts.push(
      `My journey as ${(onboarding as any).professionalTitle} at ${(onboarding as any).companyOrOrganization} has taught me that success isn't just about what you know—it's about how you apply that knowledge in real-world scenarios.`,
      `Working in ${onboarding.industry} as ${(onboarding as any).professionalTitle}, I've noticed a recurring pattern: the most successful initiatives start with understanding the human element first.`,
      `The biggest challenge facing ${(onboarding as any).professionalTitle}s today isn't technical—it's bridging the gap between vision and execution. Here's what I've learned about making that bridge stronger.`,
      `Early in my career at ${(onboarding as any).companyOrOrganization}, I thought ${(onboarding as any).professionalTitle} was all about ${(onboarding as any).thoughtLeadershipFocus}. I was only half right.`
    )
  }
  
  // Create value-driven posts about services and expertise
  if (onboarding.serviceDescription && (onboarding as any).professionalObjectives) {
    syntheticPosts.push(
      `Why ${onboarding.serviceDescription} matters more than ever for achieving ${(onboarding as any).professionalObjectives}. It's not just about the service—it's about the transformation it enables.`,
      `The ROI of ${onboarding.serviceDescription} goes far beyond what most people realize. Here's the deeper impact I've seen across multiple organizations.`,
      `Five ways ${onboarding.serviceDescription} can transform your approach to ${(onboarding as any).professionalObjectives}:\n\n→ Clarity over complexity\n→ Strategy over tactics\n→ Outcomes over outputs\n→ Sustainability over quick wins\n→ People over processes`,
      `Most organizations approach ${onboarding.serviceDescription} backwards. They focus on implementation before understanding the 'why' behind their ${(onboarding as any).professionalObjectives}.`
    )
  }
  
  // Create engagement-focused posts with professional networking
  if ((onboarding as any).communicationApproach && (onboarding as any).thoughtLeadershipStyle) {
    syntheticPosts.push(
      `Question for my network: What's your biggest challenge with ${(onboarding as any).thoughtLeadershipFocus} right now? I'm curious about the patterns I'm seeing across different industries.`,
      `Unpopular opinion: ${onboarding.industry} needs to fundamentally rethink how we approach ${(onboarding as any).thoughtLeadershipFocus}. The old playbook isn't working anymore.`,
      `The best advice I ever received about ${(onboarding as any).professionalObjectives} came from an unexpected source. It changed how I think about professional growth entirely.`,
      `I've been reflecting on what makes some ${(onboarding as any).professionalTitle}s exceptionally successful while others struggle. The difference isn't what you might expect.`
    )
  }
  
  // Create industry insight posts
  if (onboarding.industry && onboarding.background) {
    syntheticPosts.push(
      `The ${onboarding.industry} landscape is shifting faster than ever. Here's what I'm watching closely and why it matters for your strategy.`,
      `My background in ${onboarding.background} gives me a unique perspective on ${onboarding.industry} trends. The intersection is where the real opportunities lie.`,
      `Everyone's talking about disruption in ${onboarding.industry}, but they're missing the bigger picture. The real transformation is happening at the intersection of technology and human behavior.`
    )
  }
  
  // Create professional development posts
  if ((onboarding as any).professionalObjectives && (onboarding as any).communicationApproach) {
    syntheticPosts.push(
      `The gap between where you are and where you want to be isn't just about skills—it's about mindset. Here's how I approach ${(onboarding as any).professionalObjectives} differently now.`,
      `Career advice that actually works: Stop optimizing for titles and start optimizing for impact. Your future self will thank you.`,
      `The most valuable lesson from my professional journey: ${(onboarding as any).professionalObjectives} isn't a destination—it's a continuous evolution of capability and purpose.`
    )
  }
  
  // Create thought leadership posts about professional philosophy
  if ((onboarding as any).thoughtLeadershipStyle && (onboarding as any).professionalTone) {
    syntheticPosts.push(
      `What I've learned about leadership after ${(onboarding as any).yearsOfExperience || 'many'} years: It's not about having all the answers—it's about asking better questions.`,
      `The difference between good and great ${(onboarding as any).professionalTitle}s? Great ones understand that sustainable success requires building others up, not just personal achievement.`,
      `My philosophy on ${(onboarding as any).thoughtLeadershipFocus}: Start with empathy, execute with precision, and always measure impact on people, not just metrics.`
    )
  }
  
  // Create posts based on existing schema fields
  if (onboarding.shortDescription) {
    syntheticPosts.push(
      `What I do: ${onboarding.shortDescription}. But more importantly, here's why it matters for the future of ${onboarding.industry || 'our industry'}.`,
      `The story behind ${onboarding.shortDescription}: How I learned that success isn't just about what you deliver—it's about the problems you solve.`
    )
  }
  
  if (onboarding.background) {
    syntheticPosts.push(
      `My background in ${onboarding.background} taught me that the best solutions come from understanding the human element first, then building the technology around it.`,
      `Reflecting on my journey from ${onboarding.background} to where I am today: The biggest lesson is that expertise without empathy is just knowledge without impact.`
    )
  }
  
  if (onboarding.overallGoals && onboarding.overallGoals.length > 0) {
    syntheticPosts.push(
      `My professional mission: ${onboarding.overallGoals.join(', ')}. Here's why this matters beyond just personal achievement.`,
      `The intersection of ${onboarding.overallGoals.join(' and ')} is where I've found the most meaningful professional opportunities.`
    )
  }
  
  // If we have few posts, create more generic professional content
  if (syntheticPosts.length < 10) {
    syntheticPosts.push(
      `The most overlooked aspect of professional growth? Learning to ask the right questions before providing solutions.`,
      `What I wish I knew earlier in my career: Your network isn't just who you know—it's who knows your work and trusts your judgment.`,
      `The key to sustainable success in any industry: Focus on creating value for others, and value will return to you.`,
      `Leadership isn't about being the smartest person in the room—it's about making everyone else smarter.`,
      `The best professional decisions I've made were the ones where I chose long-term impact over short-term gains.`
    )
  }
  
  // Ensure we have at least 15 posts for robust training
  while (syntheticPosts.length < 15) {
    syntheticPosts.push(
      `Professional insight: ${onboarding.shortDescription || 'Every challenge is an opportunity to demonstrate your unique value proposition.'}`,
      `Reflection: The intersection of expertise and empathy is where true professional impact happens.`,
      `Key learning: Sustainable success requires building systems, not just achieving outcomes.`,
      `Career wisdom: The most valuable skill isn't what you know—it's how quickly you can learn what you don't know.`,
      `Professional truth: Your reputation is built on consistency, not perfection.`
    )
  }
  
  // Format posts with proper LinkedIn structure
  const formattedPosts = syntheticPosts.map(post => formatLinkedInPost(post, onboarding))
  
  return {
    username: onboarding.linkedinUrl || "linkedin-user",
    displayName: onboarding.name,
    bio: onboarding.shortDescription || null,
    selectedContent: formattedPosts.slice(0, 30), // Limit to 30 high-quality posts
    platform: "linkedin",
  }
}

export default async function generateCharacterFile(
  user: UserInfoWithOnboarding, 
  agentId: string, 
  providedLinkedInResults?: any[]
) {
  const twitterAccountList = [
    user.onboarding.mainTwitterAccount
      ? {
          name: user.onboarding.mainTwitterAccount,
          error: null,
          progress: 0,
        }
      : null,
    ...user.onboarding.otherTwitterAccounts.map((username: string) => ({
      name: username,
      error: null,
      progress: 0,
    })),
  ].filter(Boolean) as ScrapingStepData[]
  const websiteList = user.onboarding.websites.map((website: string) => ({
    name: website,
    error: null,
    progress: 0,
  }))

  // create object that we will be
  let progressObject: GenerationStepData = {
    scrapingTwitter: {
      data: [
        ...twitterAccountList,
        {
          name: "Optimize data",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: twitterAccountList.length === 0,
    },
    scrapingWebsite: {
      data: websiteList,
      totalProgress: 0,
      isSkipping: websiteList.length === 0,
    },
    scrapingLinkedIn: {
      data: [
        {
          name: "Reading LinkedIn profile",
          error: null,
          progress: 0,
        },
        {
          name: "Optimizing LinkedIn data",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: !user.onboarding.linkedinUrl,
    },
    parseFiles: {
      data: [
        {
          name: "Downloading files",
          error: [],
          progress: 0,
        },
        {
          name: "Sanitizing and parsing files",
          error: [],
          progress: 0,
        },
        {
          name: "Analyzing files",
          error: [],
          progress: 0,
        },
        {
          name: "Optimizing file structure",
          error: [],
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: user.onboarding.referenceFiles.length === 0,
    },
    generation: {
      data: [
        {
          name: "Cleaning data",
          error: [],
          progress: 0,
        },
        {
          name: "Assembling persona",
          error: [],
          progress: 0,
        },
        {
          name: "Validating integrity",
          error: [],
          progress: 0,
        },
        {
          name: "Cleaning up",
          error: [],
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: false,
    },
    fineTuning: {
      data: [
        {
          name: "Simulating persona",
          error: null,
          progress: 0,
        },
        {
          name: "Gathering data",
          error: null,
          progress: 0,
        },
        {
          name: "Evaluating performance",
          error: null,
          progress: 0,
        },
        {
          name: "Fine tuning personality",
          error: null,
          progress: 0,
        },
        {
          name: "Fine tuning style",
          error: null,
          progress: 0,
        },
        {
          name: "Cleaning up",
          error: null,
          progress: 0,
        },
      ],
      totalProgress: 0,
      isSkipping: false,
    },
  }

  await db
    .update(onboardingTable)
    .set({
      generationStatus: "running",
      generationStepData: progressObject,
      generationStartedAt: new Date(),
    })
    .where(eq(onboardingTable.id, user.onboarding.id))

  // Use provided LinkedIn results if available, otherwise scrape
  let linkedinResults: any = null
  let twitterResults: any = null
  let websiteResults: any = null
  
  if (providedLinkedInResults) {
    console.log(`[Generate Character File] Using provided LinkedIn results (${providedLinkedInResults.length} results)`)
    linkedinResults = providedLinkedInResults
    // Skip scraping since we have LinkedIn data already
    twitterResults = []
    websiteResults = []
  } else {
    // scrape the users data based on what they put in.
    const scrapingResults = await scrapeUsersData(user, {
      progressObject,
      onboardingId: user.onboarding.id,
    })
    twitterResults = scrapingResults.twitterResults
    websiteResults = scrapingResults.websiteResults
    linkedinResults = scrapingResults.linkedinResults
  }

  // get the parsed files
  const parsedFiles = await parseFiles(
    user.onboarding.referenceFiles,
    progressObject as GenerationStepDataWithArrayErrors,
    user,
  )

  // now lets start generating the character file with the proccessed tweets and linkedin data
  let characterFile: CharacterFile
  try {
    const characterFileResult = await createInitialCharacterFile(
      {
        user,
        tweets: twitterResults,
        linkedinData: linkedinResults,
        websiteData: websiteResults,
        progressObject,
        onboardingId: user.onboarding.id,
        agentId: agentId,
        files: parsedFiles,
      },
      progressObject,
    )
    if (!characterFileResult?.characterFile) {
      throw new Error("Failed to generate character file")
    }
    characterFile = characterFileResult.characterFile
    await new Promise((resolve) => setTimeout(resolve, 5000))
  } catch (error) {
    if (error instanceof InsufficientDataError) {
      console.log(`[Generate Character File] Insufficient data error: ${error.message}`)

      // Store error information in generationStepData
      progressObject.generation.data[0].error = "insufficient_data"

      // Update the database to indicate insufficient data and redirect to onboarding
      await db
        .update(onboardingTable)
        .set({
          generationStatus: "failed",
          generationStepData: progressObject,
          generationCompletedAt: new Date(),
        })
        .where(eq(onboardingTable.id, user.onboarding.id))

      return { error: "insufficient_data", message: error.message }
    }

    // Handle other errors
    console.error(`[Generate Character File] Unexpected error: ${error}`)

    // Store error information in generationStepData
    progressObject.generation.data[0].error = "generation_failed"

    await db
      .update(onboardingTable)
      .set({
        generationStatus: "failed",
        generationStepData: progressObject,
        generationCompletedAt: new Date(),
      })
      .where(eq(onboardingTable.id, user.onboarding.id))

    return { error: "generation_failed", message: "Character generation failed" }
  }

  // this makes sure the character file covers all the data that we have from linkedin, onboarding form, and websites.
  progressObject.generation.data[2].progress = 0.11
  await updateDbProgress(progressObject, user.onboarding.id)
  const ensuredCharacterFile = await ensureCharacterFile(characterFile, {
    user,
    tweets: twitterResults,
    linkedinData: linkedinResults,
    websiteData: websiteResults,
  })
  await new Promise((resolve) => setTimeout(resolve, 5000))
  progressObject.generation.data[2].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  progressObject.generation.data[3].progress = 0.11
  await updateDbProgress(progressObject, user.onboarding.id)
  const redundancyRemovedCharacterFile = await removeRedundancy(ensuredCharacterFile)
  await new Promise((resolve) => setTimeout(resolve, 5000))
  progressObject.generation.data[3].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  // let refinedData: { refinedCharacterFile: CharacterFile }
  // if (twitterResults.length > 0) {
  //   refinedData = await refineCharacterFile(redundancyRemovedCharacterFile, {
  //     user,
  //     tweets: twitterResults,
  //     linkedinData: linkedinResults,
  //     websiteData: websiteResults,
  //     progressObject,
  //     onboardingId: user.onboarding.id,
  //   })
  // } else {
  //   console.log("[Refinement loop], No twitter data, skipping refinement loop")
  //   refinedData = { refinedCharacterFile: redundancyRemovedCharacterFile }
  // }
  const refinedData = { refinedCharacterFile: redundancyRemovedCharacterFile }

  // Validate character data against character.md specifications
  const characterValidation = validateCharacterData(refinedData.refinedCharacterFile)
  if (characterValidation.errors.length > 0) {
    console.error("[Generate Character File] Character validation failed:", characterValidation.errors)
    return { error: `Character validation failed: ${characterValidation.errors.join(", ")}` }
  }

  if (characterValidation.warnings.length > 0) {
    console.warn("[Generate Character File] Character validation warnings:", characterValidation.warnings)
  }

  // Create character in database first so training loop can reference it
  console.log(`[Generate Character File] Creating character for user ${user.id} with name: ${user.onboarding.name}`)
  
  // Check if character already exists for this user to prevent duplicates
  const existingCharacter = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.userId, user.id),
  })
  
  if (existingCharacter) {
    console.log(`[Generate Character File] Character already exists for user ${user.id}, character ID: ${existingCharacter.id}`)
    console.log(`[Generate Character File] Using existing character instead of creating new one`)
    const characterRow = existingCharacter
    
    // Continue with existing character instead of creating new one
    console.log("[Generate Character File] Using existing character with validation passed")
  } else {
    console.log(`[Generate Character File] No existing character found for user ${user.id}, creating new character`)
  }
  
  const [characterRow] = existingCharacter ? [existingCharacter] : await db
    .insert(charactersTable)
    .values({
      name: user.onboarding.name,
      userId: user.id,
      system: refinedData.refinedCharacterFile.system || "",
      bio: refinedData.refinedCharacterFile.bio || [],
      lore: refinedData.refinedCharacterFile.lore || [],
      adjectives: refinedData.refinedCharacterFile.adjectives || [],
      knowledge: refinedData.refinedCharacterFile.knowledge || [],
      postExamples: refinedData.refinedCharacterFile.postExamples || [],
      topics: refinedData.refinedCharacterFile.topics || [],
      messageExamples: refinedData.refinedCharacterFile.messageExamples || [],
      style: refinedData.refinedCharacterFile.style || { all: [], chat: [], post: [] },
    })
    .returning({ id: charactersTable.id, name: charactersTable.name })
    
  console.log(`[Generate Character File] ${existingCharacter ? 'Using existing' : 'Created new'} character in database: ${characterRow.id}`)
  console.log("[Generate Character File] Character creation/retrieval completed with validation passed")

  // take briggs test
  generateMBTI({ userId: user.id, characterId: characterRow.id, userName: characterRow.name })
    
  // Check agent limit before creating agent
  const existingAgents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.userId, user.id),
  })
  
  console.log(`[Generate Character File] User ${user.id} has ${existingAgents.length} agents, limit is ${user.agentLimit}`)
  
  // if (existingAgents.length >= user.agentLimit) {
  //   console.error(`[Generate Character File] User ${user.id} has reached agent limit (${user.agentLimit})`)
  //   // Delete the character we just created since we can't create an agent for it
  //   await db.delete(charactersTable).where(eq(charactersTable.id, characterRow.id))
  //   return { 
  //     data: null, 
  //     error: `You have reached your agent limit of ${user.agentLimit}. Please upgrade your plan to create more agents.` 
  //   }
  // }
  // if (existingAgents.length >= user.agentLimit) {
  //   console.error(`[Generate Character File] User ${user.id} has reached agent limit (${user.agentLimit})`)
  //   // Delete the character we just created since we can't create an agent for it
  //   await db.delete(charactersTable).where(eq(charactersTable.id, characterRow.id))
  //   return { 
  //     data: null, 
  //     error: `You have reached your agent limit of ${user.agentLimit}. Please upgrade your plan to create more agents.` 
  //   }
  // }

  // Create agent record for this character
  // Use the platform from the onboarding record
  const primaryClient = user.onboarding.platform || "twitter"
  const linkedinPostCount = Array.isArray(linkedinResults)
    ? linkedinResults.reduce((sum: number, result: any) => sum + result.selectedPosts.length, 0)
    : 0
  const twitterPostCount = Array.isArray(twitterResults)
    ? twitterResults.reduce((sum: number, result: any) => sum + result.selectedTweets.length, 0)
    : 0

  console.log(
    `[Generate Character File] Using platform ${primaryClient} from onboarding record (LinkedIn: ${linkedinPostCount} posts, Twitter: ${twitterPostCount} tweets)`,
  )

  await db
    .update(agentsTable)
    .set({
      characterId: characterRow.id,
    })
    .where(eq(agentsTable.id, agentId))
  console.log(
    `[Generate Character File] Created ${primaryClient} agent ${agentId} for character ${characterRow.id}`,
  )

  // Generate sample posts and replies for user review (independent of training)
  console.log("[Generate Character File] Generating sample posts and replies for user review")
  progressObject.fineTuning.data[5].progress = 0.02
  await updateDbProgress(progressObject, user.onboarding.id)

  const postsForGrading = await callManagerGenerateOnboardingPosts(
    refinedData.refinedCharacterFile,
    12,
    user.onboarding.typicalPostLength as [number, number],
    agentId,
  )
  if (postsForGrading.length === 0) {
    console.error(`[Generate Character File] Error generating posts`)
    return { error: "Error generating posts" }
  }
  progressObject.fineTuning.data[5].progress = 0.59
  await updateDbProgress(progressObject, user.onboarding.id)

  // Generate replies - LinkedIn agents will automatically skip reply generation in sigma engine
  const repliesForGrading = await callManagerGenerateOnboardingReplies(
    refinedData.refinedCharacterFile,
    4,
    user.onboarding.typicalReplyLength as [number, number],
    agentId,
  )

  // Update progress after reply generation (successful or not)
  progressObject.fineTuning.data[5].progress = 1
  await updateDbProgress(progressObject, user.onboarding.id)

  // const [characterRow] = await db
  //   .insert(charactersTable)
  //   .values({
  //     name: user.onboarding.name,
  //     userId: user.id,
  //     system: refinedData.refinedCharacterFile.system,
  //     bio: refinedData.refinedCharacterFile.bio,
  //     lore: refinedData.refinedCharacterFile.lore,
  //     adjectives: refinedData.refinedCharacterFile.adjectives,
  //     knowledge: refinedData.refinedCharacterFile.knowledge,
  //     postExamples: refinedData.refinedCharacterFile.postExamples,
  //     topics: refinedData.refinedCharacterFile.topics,
  //     messageExamples: refinedData.refinedCharacterFile.messageExamples,
  //     style: refinedData.refinedCharacterFile.style,
  //   })
  //   .returning({ id: charactersTable.id })

  // delete all existing posts and replies for this specific character
  await db
    .delete(postFeedbackDisplayTable)
    .where(eq(postFeedbackDisplayTable.characterId, characterRow.id))
  // delete all existing posts and replies for this specific character
  await db
    .delete(postFeedbackDisplayTable)
    .where(eq(postFeedbackDisplayTable.characterId, characterRow.id))

  await new Promise((resolve) => setTimeout(resolve, 500))

  await db.insert(postFeedbackDisplayTable).values(
    postsForGrading.map((item) => ({
      userId: user.id,
      characterId: characterRow.id,
      type: "post" as const,
      post: item.post,
      thought: item.thought,
      selectedAdjective: item.selectedAdjective,
      topic: item.selectedTopic,
      agentId: agentId,
    })),
  )

  // DISABLED: Reply insertion removed since reply generation is disabled
  // Only insert replies if we have any
  if (repliesForGrading.length > 0) {
    await db.insert(postFeedbackDisplayTable).values(
      repliesForGrading.map(
        (item: {
          reply: string
          originalPost: string
          thought: string
          selectedAdjective: string
          selectedTopic: string
        }) => ({
          userId: user.id,
          characterId: characterRow.id,
          type: "reply" as const,
          post: item.reply,
          replyingTo: item.originalPost,
          thought: item.thought,
          selectedAdjective: item.selectedAdjective,
          topic: item.selectedTopic,
          agentId: agentId,
        }),
      ),
    )
  }

  // Run training loop if we have sufficient Twitter data
  // console.log(`[Generate Character File] Twitter results length: ${twitterResults.length}`)
  // if (twitterResults.length >= 5) {
  //   console.log(`[Generate Character File] Starting training loop`)
  //   progressObject.fineTuning.data[0].progress = 0.1 // Simulate persona
  // }

  // Run training loop if we have sufficient platform data (≥5 tweets or LinkedIn posts)
  const totalTweets = Array.isArray(twitterResults)
    ? twitterResults.flatMap((userResult: any) => userResult.selectedTweets).length
    : 0
  
  // Handle different linkedinResults structures  
  let totalLinkedInPosts = 0
  if (Array.isArray(linkedinResults)) {
    // Scraped LinkedIn data (from webhooks)
    totalLinkedInPosts = linkedinResults.flatMap((userResult: any) => userResult.selectedPosts).length
  } else if (linkedinResults && (linkedinResults.scrapingInitiated || linkedinResults.scrapingFailed)) {
    // LinkedIn scraping was attempted (initiated or failed), no posts available yet
    totalLinkedInPosts = 0
  }

  console.log(
    `[Generate Character File] Twitter users: ${Array.isArray(twitterResults) ? twitterResults.length : 0}, Total tweets: ${totalTweets}`,
  )
  
  // Better logging for LinkedIn status
  if (Array.isArray(linkedinResults)) {
    console.log(
      `[Generate Character File] LinkedIn data: ${linkedinResults.length} results, Total posts: ${totalLinkedInPosts}`,
    )
  } else if (linkedinResults && linkedinResults.scrapingInitiated) {
    console.log(
      `[Generate Character File] LinkedIn scraping: Successfully initiated, waiting for webhook results`,
    )
  } else if (linkedinResults && linkedinResults.scrapingFailed) {
    console.log(
      `[Generate Character File] LinkedIn scraping: Failed to initiate - ${linkedinResults.error}`,
    )
  } else {
    console.log(
      `[Generate Character File] LinkedIn data: No scraping attempted or no data available`,
    )
  }
  
  console.log(
    `[Generate Character File] Platform priority: LinkedIn (${totalLinkedInPosts} posts) vs Twitter (${totalTweets} tweets)`,
  )

  // Determine platform and content for training
  let trainingPlatform: "twitter" | "linkedin" | null = null
  let trainingContent: any = null

  // Priority: Use scraped data first, then form data as fallback
  // Check for scraped LinkedIn data first
  if (Array.isArray(linkedinResults) && totalLinkedInPosts >= 5) {
    trainingPlatform = "linkedin"
    trainingContent = {
      username: user.onboarding.linkedinUrl || "unknown",
      displayName: user.onboarding.name,
      bio: user.onboarding.shortDescription || null,
      selectedContent: linkedinResults
        .flatMap((userResult: any) => userResult.selectedPosts)
        .slice(0, 50),
      platform: "linkedin",
    }
    console.log(
      `[Generate Character File] Selected LinkedIn for training (${totalLinkedInPosts} scraped posts ≥ 5)`,
    )
  } else if (Array.isArray(twitterResults) && totalTweets >= 5) {
    trainingPlatform = "twitter"
    trainingContent = {
      username: user.onboarding.mainTwitterAccount || "unknown",
      displayName: user.onboarding.name,
      bio: user.onboarding.shortDescription || null,
      selectedContent: twitterResults
        .flatMap((userResult: any) => userResult.selectedTweets)
        .slice(0, 50),
      platform: "twitter",
    }
    console.log(
      `[Generate Character File] Selected Twitter for training (${totalTweets} tweets ≥ 5, LinkedIn: ${totalLinkedInPosts} posts)`,
    )
  } 
  // Check if LinkedIn scraping was initiated successfully but results are pending
  else if (user.onboarding.linkedinUrl && linkedinResults && linkedinResults.scrapingInitiated) {
    console.log(
      `[Generate Character File] LinkedIn scraping initiated successfully for ${user.onboarding.linkedinUrl}. Setting generation status to pending and waiting for webhook results.`
    )
    
    // Set generation status to pending to wait for webhook results
    await db
      .update(onboardingTable)
      .set({
        generationStatus: "pending",
        generationStepData: progressObject,
        generationStartedAt: new Date(), // Track when we started waiting
      })
      .where(eq(onboardingTable.id, user.onboarding.id))
    
    console.log(`[Generate Character File] Generation paused for user ${user.id}. Will resume when LinkedIn webhooks arrive with real data.`)
    
    // Set up a fallback timeout (5 minutes) to use mock data if webhooks don't arrive
    setTimeout(async () => {
      try {
        // Check if generation is still pending (hasn't been resumed by webhooks)
        const currentOnboarding = await db.query.onboardingTable.findFirst({
          where: eq(onboardingTable.id, user.onboarding.id),
        })
        
        if (currentOnboarding?.generationStatus === "pending") {
          console.log(`[Generate Character File] LinkedIn webhook timeout for user ${user.id}. Falling back to mock data.`)
          
          // Create mock LinkedIn data as fallback
          const mockLinkedInProfile: MockLinkedInProfile = {
            name: user.onboarding.name,
            about: user.onboarding.shortDescription || "Professional with expertise in technology and innovation.",
            position: user.onboarding.background || "Technology Professional",
            experience: [
              {
                title: user.onboarding.background || "Technology Professional",
                company: user.onboarding.companyOrOrganization || "Tech Company",
                description: user.onboarding.shortDescription || "Professional experience in technology and innovation.",
                start_date: "2020-01-01",
                end_date: "Present",
                location: user.onboarding.location || "Remote"
              }
            ]
          }
          
          // Create mock LinkedIn posts based on onboarding data
          const mockLinkedInPosts: MockLinkedInPost[] = createLinkedInTrainingContent(user).selectedContent.map((post: string, index: number) => ({
            id: `mock-post-${index}`,
            post_text: post,
            date_posted: new Date(Date.now() - index * 24 * 60 * 60 * 1000).toISOString(),
            user_id: "mock-user",
            num_likes: Math.floor(Math.random() * 100),
            num_comments: Math.floor(Math.random() * 20),
            hashtags: [],
            tagged_companies: [],
            tagged_people: [],
          }))
          
          // Create LinkedIn results format with mock data
          const fallbackLinkedInResults = [{
            profile: mockLinkedInProfile,
            posts: mockLinkedInPosts,
            selectedPosts: mockLinkedInPosts.map((post: MockLinkedInPost) => post.post_text),
            profileUrl: user.onboarding.linkedinUrl,
          }]
          
          console.log(`[Generate Character File] Created fallback mock LinkedIn data with ${mockLinkedInPosts.length} posts`)
          
          // Find the agent for this user
          const agent = await db.query.agentsTable.findFirst({
            where: eq(agentsTable.userId, user.id),
          })
          
          if (agent) {
            // Resume character generation with mock data
            const fallbackResult = await generateCharacterFile(
              user,
              agent.id,
              fallbackLinkedInResults
            )
            
            if (fallbackResult.success) {
              console.log(`[Generate Character File] Successfully completed character generation with mock data fallback for user ${user.id}`)
            } else {
              console.error(`[Generate Character File] Failed to complete character generation with mock data fallback: ${fallbackResult.error}`)
            }
          }
        }
      } catch (error) {
        console.error(`[Generate Character File] Error in LinkedIn fallback timeout for user ${user.id}:`, error)
      }
    }, 5 * 60 * 1000) // 5 minute timeout
    
    // Return early - character generation will be resumed by resumeLinkedInCharacterGeneration when webhooks arrive
    return { 
      success: false, 
      pending: true, 
      message: "LinkedIn scraping initiated. Character generation will resume when data is available." 
    }
  }
  // Check if LinkedIn scraping failed - log error and don't use mock data
  else if (user.onboarding.linkedinUrl && linkedinResults && linkedinResults.scrapingFailed) {
    console.error(
      `[Generate Character File] LinkedIn scraping failed for ${user.onboarding.linkedinUrl}: ${linkedinResults.error}. Will not use mock data.`
    )
    // Reset linkedinResults to proceed with other fallbacks
    linkedinResults = null
  }
  // Fallback to LinkedIn form data if it's a LinkedIn onboarding but no scraped data
  else if (isLinkedInOnboarding(user)) {
    trainingPlatform = "linkedin"
    trainingContent = createLinkedInTrainingContent(user)
    console.log(
      `[Generate Character File] Using LinkedIn form-based fallback training (${trainingContent.selectedContent.length} synthetic posts)`,
    )
    console.log(`[Generate Character File] Note: Using form data since no scraped LinkedIn posts were available`)
  }
  else {
    console.log(
      `[Generate Character File] No platform has sufficient data for training (LinkedIn: ${totalLinkedInPosts} posts, Twitter: ${totalTweets} tweets, need ≥5 of either)`,
    )
  }

  if (trainingPlatform && trainingContent) {
    console.log(
      `[Generate Character File] Starting ${trainingPlatform} training loop for character refinement`,
    )
    progressObject.fineTuning.data[0].progress = 0.1 // Starting training
    await updateDbProgress(progressObject, user.onboarding.id)

    progressObject.fineTuning.data[1].progress = 0.2 // Preparing training data
    await updateDbProgress(progressObject, user.onboarding.id)

    try {
      console.log(
        `[Generate Character File] Calling training API at ${process.env.SIGMA_URL}/train/loop`,
      )

      // Retry logic for training API call
      let trainingResponse: Response | null = null
      const maxRetries = 2
      const retryDelay = 5000 // 5 seconds

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`[Generate Character File] Training attempt ${attempt}/${maxRetries}`)

          // Create AbortController for timeout management
          const controller = new AbortController()
          const timeoutId = setTimeout(() => controller.abort(), 20 * 60 * 1000) // 20 minutes timeout

          trainingResponse = await fetch(`${process.env.SIGMA_URL}/train/loop`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Sigma-Secret": process.env.SIGMA_SECRET!,
            },
            body: JSON.stringify({
              agentId: agentId,
              characterId: characterRow.id,
              userId: user.id,
              platform: trainingPlatform,
              platformContent: trainingContent,
            }),
            signal: controller.signal,
          })

          clearTimeout(timeoutId)

          // If successful, break out of retry loop
          if (trainingResponse.ok) {
            break
          } else {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} failed with status: ${trainingResponse.status}`,
            )
            if (attempt === maxRetries) {
              console.error(
                `[Generate Character File] All training attempts failed after ${maxRetries} tries`,
              )
            }
          }
        } catch (fetchError) {
          if (fetchError instanceof Error && fetchError.name === "AbortError") {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} timed out after 20 minutes`,
            )
          } else {
            console.warn(
              `[Generate Character File] Training attempt ${attempt} failed with error: ${fetchError}`,
            )
          }

          if (attempt < maxRetries) {
            console.log(`[Generate Character File] Retrying in ${retryDelay}ms...`)
            await new Promise((resolve) => setTimeout(resolve, retryDelay))
          } else {
            console.error(
              `[Generate Character File] All training attempts failed after ${maxRetries} tries`,
            )
            throw fetchError
          }
        }
      }

      progressObject.fineTuning.data[2].progress = 0.6 // Running training iterations
      await updateDbProgress(progressObject, user.onboarding.id)

      if (trainingResponse && trainingResponse.ok) {
        console.log(
          `[Generate Character File] Training API response status: ${trainingResponse.status}`,
        )
        const trainingData = await trainingResponse.json()
        console.log(
          `[Generate Character File] ${trainingPlatform} training completed: ${trainingData.data?.memoriesCreated || 0} memories created`,
        )

        progressObject.fineTuning.data[3].progress = 1 // Training completed - character refined
        progressObject.fineTuning.data[4].progress = 1 // Memories created for agent
        progressObject.fineTuning.data[5].progress = 1 // Final post generation completed
      } else {
        console.error(
          `[Generate Character File] Training failed: ${trainingResponse?.statusText || "No response received"}`,
        )

        // Mark as completed even if training fails
        progressObject.fineTuning.data[3].progress = 1
        progressObject.fineTuning.data[4].progress = 1
        progressObject.fineTuning.data[5].progress = 1
      }
    } catch (error) {
      console.error(`[Generate Character File] Training error after all retries: ${error}`)

      // Mark as completed even if training fails
      progressObject.fineTuning.data[2].progress = 1
      progressObject.fineTuning.data[3].progress = 1
      progressObject.fineTuning.data[4].progress = 1
      progressObject.fineTuning.data[5].progress = 1
    }

    await updateDbProgress(progressObject, user.onboarding.id)
  } else {
    console.log(
      `[Generate Character File] Insufficient content for training (${totalTweets} tweets, ${totalLinkedInPosts} LinkedIn posts, need ≥5 of either), skipping training loop`,
    )
    console.log(
      `[Generate Character File] Character will be used as-is without training refinement`,
    )

    // Mark fine-tuning as skipped
    progressObject.fineTuning.data.forEach((item) => {
      item.progress = 1
    })
    await updateDbProgress(progressObject, user.onboarding.id)
  }

  // this will be the final thing that happens
  console.log(`[Generate Character File] Checking if email should be sent for onboarding ${user.onboarding.id}`)
  const notifyUser = await db
    .select({
      notifyUserOnComplete: onboardingTable.notifyUserOnComplete,
    })
    .from(onboardingTable)
    .where(eq(onboardingTable.id, user.onboarding.id))
  
  console.log(`[Generate Character File] notifyUserOnComplete flag: ${notifyUser[0]?.notifyUserOnComplete}`)
  
  if (notifyUser[0]?.notifyUserOnComplete) {
    try {
      console.log(`[Generate Character File] Sending completion email to ${user.email}`)
      const { success, error } = await sendEmailOnCompletion(user)
      if (!success || error) {
        console.error(`[Generate Character File] Error sending email: `, error)
      } else {
        console.log(`[Generate Character File] Successfully sent completion email to ${user.email}`)
      }
    } catch (error) {
      console.error(`[Generate Character File] Error sending email: `, error)
    }
  } else {
    console.log(`[Generate Character File] Email notification not requested by user`)
  }

  // set all values in progress object to 1 incase some bugged out
  progressObject.scrapingTwitter.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.scrapingWebsite.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.scrapingLinkedIn.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.parseFiles.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.generation.data.forEach((item) => {
    item.progress = 1
  })
  progressObject.fineTuning.data.forEach((item) => {
    item.progress = 1
  })

  await db
    .update(onboardingTable)
    .set({
      generationStepData: progressObject,
      generationStatus: "completed",
      generationCompletedAt: new Date(),
      characterId: characterRow.id,
    })
    .where(eq(onboardingTable.id, user.onboarding.id))

  return { success: true }
}

// Export function to resume character generation with LinkedIn data (called from webhook)
export async function resumeLinkedInCharacterGeneration(
  userId: string,
  linkedinUrl: string,
  linkedinPosts: string[],
  profileData: any,
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    console.log(`[Resume LinkedIn Generation] Starting for user ${userId} with ${linkedinPosts.length} LinkedIn posts`)
    
    // Find the pending onboarding record
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
      with: {
        onboarding: {
          where: eq(onboardingTable.generationStatus, "pending"),
        },
      },
    })
    
    if (!user || !user.onboarding || user.onboarding.length === 0) {
      console.log(`[Resume LinkedIn Generation] No pending onboarding found for user ${userId}`)
      return { success: false, error: "No pending onboarding found" }
    }
    
    const onboarding = user.onboarding[0]
    
    // Create LinkedIn results format
    const linkedinResults = [{
      selectedPosts: linkedinPosts,
      profile: profileData,
      profileUrl: linkedinUrl,
    }]
    
    // Find the agent for this user
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.userId, userId),
    })
    
    if (!agent) {
      console.log(`[Resume LinkedIn Generation] No agent found for user ${userId}`)
      return { success: false, error: "No agent found" }
    }
    
    console.log(`[Resume LinkedIn Generation] Found agent ${agent.id}, resuming character generation`)
    
    // Resume character generation with LinkedIn data
    const resumeResult = await generateCharacterFile(
      { ...user, onboarding } as UserInfoWithOnboarding,
      agent.id,
      linkedinResults, // Pass the LinkedIn results
    )
    
    if (resumeResult.success) {
      console.log(`[Resume LinkedIn Generation] Successfully resumed character generation for user ${userId}`)
      return { success: true, message: "Character generation resumed successfully" }
    } else {
      console.log(`[Resume LinkedIn Generation] Failed to resume character generation: ${resumeResult.error}`)
      return { success: false, error: resumeResult.error }
    }
    
  } catch (error) {
    console.error(`[Resume LinkedIn Generation] Error:`, error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error"
    }
  }
}
