import { GenerationStepData } from "@squib/db/src/schema/onboarding/onboarding-schema"
import { CharacterFile } from "../initial/createInitialCharacterFile"
import { UserInfoWithOnboarding } from "../../../../types"
import { LinkedInProfile } from "../../scraping/scrapeLinkedIn"
import { FilteredTweet } from "../../data_processing/filterTweetsWithLLM"
import { callManagerGenerateOnboardingPosts, callManagerGenerateOnboardingReplies } from "../../utils/callManager"
import callLLM from "@squib/llm"
import getCosineSimilarity from "../../utils/getCosineSimilarity"
import CHARACTER_GEN_CONFIG from "../../character-gen-config"
import updateDbProgress from "../../utils/updateDbProgress"
import z from "zod"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"

type ScoringResults = {
  voiceAuthenticity: number // 1-10: How well the generated content matches the user's voice
  topicAlignment: number // 1-10: How well topics align with user's interests
  styleConsistency: number // 1-10: Consistency with user's writing style
  personalityReflection: number // 1-10: How well personality traits are reflected
  lengthAppropriate: number // 1-10: Whether length matches user preferences
  overall: number // 1-10: Overall similarity score
  cosineSimilarity: number // 0-1: Semantic similarity via embeddings
  reasoning: string // Explanation of scores
}

type ImprovementSuggestion = {
  property: keyof CharacterFile
  subcategory?: "all" | "chat" | "post" // for style property
  action: "add" | "remove" | "modify"
  items: string[]
  reasoning: string
  priority: number // 1-5: how important this change is
}

type ScoreComparison = {
  before: {
    llmScore: number // Overall LLM score (1-10)
    cosineScore: number // Cosine similarity (0-1)
  }
  after: {
    llmScore: number // Overall LLM score (1-10)
    cosineScore: number // Cosine similarity (0-1)
  }
}

type RefinementIteration = {
  iteration: number
  beforeScore: ScoringResults
  afterScore: ScoringResults
  improvements: ImprovementSuggestion[]
  keptChanges: boolean
  tweetSubset: string[] // Which tweets were used for this iteration
  iterationType: "broad" | "focused" // Progressive refinement strategy
}

function getRandomSample<T>(array: T[], count: number): T[] {
  const shuffled = [...array].sort(() => 0.5 - Math.random())
  return shuffled.slice(0, Math.min(count, array.length))
}

// Score generated content against real user tweets
async function scoreGeneratedContent(
  generatedPosts: string[],
  generatedReplies: string[],
  realTweets: string[],
  user: UserInfoWithOnboarding,
  linkedinData?: LinkedInProfile,
): Promise<ScoringResults | null> {
  const isLinkedIn = !!linkedinData
  const platform = isLinkedIn ? "LinkedIn" : "Twitter"
  const contentType = isLinkedIn ? "posts" : "tweets"
  
  const prompt = `Evaluate how well the generated content matches the user's authentic voice and style.

**USER CONTEXT:**
Name: ${user.onboarding.name}
Industry: ${user.onboarding.industry || "Not specified"}
Background: ${user.onboarding.background || "Not specified"}
Goals: ${user.onboarding.overallGoals.join(", ")}

Personality Traits (0-100 scale):
- Humor: ${user.onboarding.humorScale}/100
- Sarcasm: ${user.onboarding.sarcasmScale}/100  
- Imagination: ${user.onboarding.imaginationScale}/100
- Optimism: ${user.onboarding.optimismScale}/100
- Empathy: ${user.onboarding.empathyScale}/100
- Humility: ${user.onboarding.humilityScale}/100

Post Length Preference: ${user.onboarding.typicalPostLength[0] * 4}-${user.onboarding.typicalPostLength[1] * 4} characters${!isLinkedIn ? `\nReply Length Preference: ${user.onboarding.typicalReplyLength[0] * 4}-${user.onboarding.typicalReplyLength[1] * 4} characters` : ""}

${linkedinData ? `LinkedIn Profile: ${linkedinData.headline}` : ""}

**REAL ${contentType.toUpperCase()} FROM USER:**
${realTweets
  .slice(0, 15)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}

**GENERATED POSTS:**
${generatedPosts.map((post, i) => `${i + 1}. ${post}`).join("\n")}

${!isLinkedIn ? `**GENERATED REPLIES:**
${generatedReplies.map((reply, i) => `${i + 1}. ${reply}`).join("\n")}` : ""}

Score the generated content on these factors (1-10 scale):

1. **Voice Authenticity** (1-10): How naturally the generated content sounds like the user
2. **Topic Alignment** (1-10): How well generated topics match user's interests  
3. **Style Consistency** (1-10): Consistency with user's writing patterns and word choice
4. **Personality Reflection** (1-10): How well the personality traits are reflected
5. **Length Appropriateness** (1-10): Whether content length matches user preferences

${isLinkedIn ? `**Note:** This is for ${platform} content. Focus only on evaluating the generated posts, as replies are not relevant for LinkedIn.` : ""}

Provide detailed reasoning for each score, comparing specific examples.

Return only this JSON format:
{
  "voiceAuthenticity": 7,
  "topicAlignment": 8,
  "styleConsistency": 6,
  "personalityReflection": 7,
  "lengthAppropriate": 9,
  "overall": 7,
  "reasoning": "Detailed explanation of scores with specific examples..."
}`

  try {
    const scoringSchema = z.object({
      voiceAuthenticity: z.number(),
      topicAlignment: z.number(),
      styleConsistency: z.number(),
      personalityReflection: z.number(),
      lengthAppropriate: z.number(),
      overall: z.number(),
      reasoning: z.string(),
    })

    const response = await callLLM<z.infer<typeof scoringSchema>>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 4000,
      zodSchema: scoringSchema,
    })
    if (!response) return null

    // Calculate cosine similarity for semantic comparison
    const allGeneratedContent = isLinkedIn ? generatedPosts : [...generatedPosts, ...generatedReplies]
    const cosineSimilarity = await getCosineSimilarity(allGeneratedContent, realTweets)

    return {
      ...response,
      cosineSimilarity,
    }
  } catch (error) {
    console.error("[Score Generated Content] Error:", error)
    return null
  }
}

// Generate improvement suggestions based on scoring results
async function generateImprovementSuggestions(
  characterFile: CharacterFile,
  scoringResults: ScoringResults,
  realTweets: string[],
  user: UserInfoWithOnboarding,
  iterationType: "broad" | "focused" = "broad",
  linkedinData?: LinkedInProfile,
): Promise<ImprovementSuggestion[]> {
  const isLinkedIn = !!linkedinData
  const platform = isLinkedIn ? "LinkedIn" : "Twitter"
  const contentType = isLinkedIn ? "posts" : "tweets"
  
  const prompt = `Based on the scoring results, generate specific improvements for the character file to make generated content more authentic.

**CURRENT CHARACTER FILE:**
System: ${characterFile.system}
Bio: ${characterFile.bio.join(", ")}
Lore: ${characterFile.lore.join(", ")}
Knowledge: ${characterFile.knowledge.join(", ")}
Topics: ${characterFile.topics.join(", ")}
Adjectives: ${characterFile.adjectives.join(", ")}
Style (all): ${characterFile.style.all.join(", ")}
Style (chat): ${characterFile.style.chat.join(", ")}
Style (post): ${characterFile.style.post.join(", ")}

**SCORING RESULTS:**
Voice Authenticity: ${scoringResults.voiceAuthenticity}/10
Topic Alignment: ${scoringResults.topicAlignment}/10
Style Consistency: ${scoringResults.styleConsistency}/10
Personality Reflection: ${scoringResults.personalityReflection}/10
Length Appropriateness: ${scoringResults.lengthAppropriate}/10
Overall: ${scoringResults.overall}/10

Reasoning: ${scoringResults.reasoning}

**REAL ${contentType.toUpperCase()} FOR REFERENCE:**
${realTweets
  .slice(0, 10)
  .map((tweet, i) => `${i + 1}. ${tweet}`)
  .join("\n")}

**USER CONTEXT:**
Name: ${user.onboarding.name}
Personality scales: Humor(${user.onboarding.humorScale}), Sarcasm(${user.onboarding.sarcasmScale}), Imagination(${user.onboarding.imaginationScale}), Optimism(${user.onboarding.optimismScale}), Empathy(${user.onboarding.empathyScale}), Humility(${user.onboarding.humilityScale})

**PLATFORM CONTEXT:** ${platform}
${isLinkedIn ? `**Note:** This is for LinkedIn content. Focus on professional tone, thought leadership, and networking engagement. Do not suggest reply-related improvements as replies are not applicable to LinkedIn.` : ""}

**ITERATION STRATEGY:** ${iterationType.toUpperCase()}
${
  iterationType === "broad"
    ? "Focus on high-impact changes that address fundamental mismatches in voice and style. Target priority 4-5 improvements that make broad improvements to authenticity."
    : "Focus on fine-tuning and subtle adjustments. Target priority 2-4 improvements that polish specific aspects of the character file."
}

Focus on the lowest-scoring areas and generate 3-6 specific, actionable improvements:

**VALID CHARACTER FILE PROPERTIES ONLY:**
- "bio" - biographical statements about the user
- "lore" - background stories and personal history  
- "knowledge" - areas of expertise and things they know
- "topics" - discussion topics they're interested in
- "adjectives" - descriptive words for their personality
- "postExamples" - example posts they might create
- "style" with subcategories "all", "chat", or "post" - communication guidelines

**DO NOT USE:** personality, writing_style, communication_style, content_approach, boundaries, or any other property names.

For each improvement, specify:
- Which character file property to modify (from valid list above)
- Whether to add, remove, or modify content
- Specific items/changes to make
- Why this will improve the scores
- Priority level (1-5)

Return only this JSON format:
[
  {
    "property": "style",
    "subcategory": "post",
    "action": "add",
    "items": ["Use more questions to engage audience", "Include personal anecdotes"],
    "reasoning": "Real ${contentType} show more engagement patterns and personal stories",
    "priority": 4
  },
  {
    "property": "adjectives", 
    "action": "modify",
    "items": ["Replace 'professional' with 'approachable'"],
    "reasoning": "User's ${contentType} show more casual, approachable tone than formal professional tone",
    "priority": 3
  }
]`

  try {
    const improvementSchema = z.array(
      z.object({
        property: z.string(),
        subcategory: z.string().optional(),
        action: z.string(),
        items: z.array(z.string()),
        reasoning: z.string(),
        priority: z.number(),
      }),
    )
    const response = await callLLM<z.infer<typeof improvementSchema>>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 3000,
      zodSchema: improvementSchema,
    })

    if (!response) return []

    return response.map((item) => ({
      ...item,
      property: item.property as keyof CharacterFile,
      subcategory: item.subcategory as "all" | "chat" | "post",
      action: item.action as "add" | "remove" | "modify",
    }))
  } catch (error) {
    console.error("[Generate Improvement Suggestions] Error:", error)
    return []
  }
}

// Apply improvements to character file
async function applyImprovements(
  characterFile: CharacterFile,
  improvements: ImprovementSuggestion[],
): Promise<CharacterFile> {
  const improved = JSON.parse(JSON.stringify(characterFile)) as CharacterFile

  // Valid properties for character file
  const validProperties: (keyof CharacterFile)[] = [
    "system",
    "bio",
    "lore",
    "knowledge",
    "messageExamples",
    "postExamples",
    "topics",
    "style",
    "adjectives",
  ]

  for (const improvement of improvements) {
    console.log(
      `[Apply Improvements] ${improvement.action} ${improvement.property}${improvement.subcategory ? ` (${improvement.subcategory})` : ""}: ${improvement.reasoning}`,
    )

    // Validate property exists
    if (!validProperties.includes(improvement.property)) {
      console.warn(
        `[Apply Improvements] Skipping invalid property: ${improvement.property}. Valid properties are: ${validProperties.join(", ")}`,
      )
      continue
    }

    try {
      if (improvement.property === "style" && improvement.subcategory) {
        // Validate style subcategory
        const validSubcategories = ["all", "chat", "post"]
        if (!validSubcategories.includes(improvement.subcategory)) {
          console.warn(
            `[Apply Improvements] Invalid style subcategory: ${improvement.subcategory}. Valid subcategories are: ${validSubcategories.join(", ")}`,
          )
        } else {
          // Handle style subcategories
          if (improvement.action === "add") {
            improved.style[improvement.subcategory].push(...improvement.items)
          } else if (improvement.action === "remove") {
            improved.style[improvement.subcategory] = improved.style[
              improvement.subcategory
            ].filter(
              (item) =>
                !improvement.items.some((removeItem) =>
                  item.toLowerCase().includes(removeItem.toLowerCase()),
                ),
            )
          } else if (improvement.action === "modify") {
            // For modify, use LLM to intelligently update the items
            const modifiedItems = await modifyStyleItems(
              improved.style[improvement.subcategory],
              improvement.items,
            )
            improved.style[improvement.subcategory] = modifiedItems
          }
        }
      } else if (improvement.property === "style" && !improvement.subcategory) {
        console.warn(
          `[Apply Improvements] Style property requires a subcategory (all, chat, or post). Skipping.`,
        )
      } else if (improvement.property !== "style") {
        // Handle different property types
        if (improvement.property === "system") {
          // System is a string, not an array
          if (improvement.action === "modify" && improvement.items.length > 0) {
            improved.system = improvement.items[0]
          }
        } else if (improvement.property === "messageExamples") {
          // messageExamples is complex, skip for now
          console.warn(
            `[Apply Improvements] Skipping messageExamples modification - complex structure not supported`,
          )
        } else {
          // Handle array properties (bio, lore, knowledge, topics, adjectives, postExamples)
          const targetArray = improved[improvement.property] as string[]

          // Safety check - ensure property is an array
          if (!Array.isArray(targetArray)) {
            console.warn(
              `[Apply Improvements] Property ${improvement.property} is not an array, skipping`,
            )
          } else {
            if (improvement.action === "add") {
              targetArray.push(...improvement.items)
            } else if (improvement.action === "remove") {
              const filtered = targetArray.filter(
                (item) =>
                  !improvement.items.some((removeItem) =>
                    item.toLowerCase().includes(removeItem.toLowerCase()),
                  ),
              )
              ;(improved[improvement.property] as string[]) = filtered
            } else if (improvement.action === "modify") {
              // For modify, replace similar items or add if not found
              for (const newItem of improvement.items) {
                const existingIndex = targetArray.findIndex((item) =>
                  item.toLowerCase().includes(newItem.split(" ")[0].toLowerCase()),
                )
                if (existingIndex >= 0) {
                  targetArray[existingIndex] = newItem
                } else {
                  targetArray.push(newItem)
                }
              }
            }
          }
        }
      }
    } catch (error) {
      console.error(
        `[Apply Improvements] Failed to apply improvement to ${improvement.property}:`,
        error,
      )
    }
  }

  return improved
}

// Helper function to intelligently modify style items
async function modifyStyleItems(
  currentItems: string[],
  modifications: string[],
): Promise<string[]> {
  const prompt = `Intelligently update these style guidelines based on the suggested modifications:

Current Style Items:
${currentItems.map((item, i) => `${i + 1}. ${item}`).join("\n")}

Suggested Modifications:
${modifications.join(", ")}

Return an updated list that incorporates the modifications while keeping the best existing items. Aim for 6-10 total items.

Return only a JSON array: ["updated item 1", "updated item 2", ...]`

  try {
    const response = await callLLM<string[]>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2000,
      zodSchema: z.array(z.string()),
    })
    return response || currentItems
  } catch (error) {
    console.error("[Modify Style Items] Error:", error)
    return currentItems
  }
}

export default async function refineCharacterFile(
  characterFile: CharacterFile,
  data: {
    user: UserInfoWithOnboarding
    tweets?: FilteredTweet[]
    linkedinData?: LinkedInProfile
    websiteData?: any
    progressObject: GenerationStepData
    onboardingId: string
  },
) {
  console.log(
    `[Refine Character File] Starting reinforcement learning loop for ${data.user.onboarding.name}`,
  )

  if (!data.tweets || data.tweets.length === 0) {
    console.log("[Refine Character File] No tweets available for refinement")
    return {
      refinedCharacterFile: characterFile,
      newProgressObject: data.progressObject,
    }
  }

  // Collect all real tweets
  const allRealTweets = data.tweets.flatMap((tweet) => tweet.selectedTweets)
  if (allRealTweets.length < 10) {
    console.log("[Refine Character File] Insufficient tweets for meaningful refinement")
    return {
      refinedCharacterFile: characterFile,
      newProgressObject: data.progressObject,
    }
  }

  let currentCharacterFile = JSON.parse(JSON.stringify(characterFile)) as CharacterFile
  const iterations: RefinementIteration[] = []
  const scoreComparisons: ScoreComparison[] = []

  // if max iterations is increased, make sure to add more items to the progress object
  const maxIterations = CHARACTER_GEN_CONFIG.refinement.maxIterations

  // Split tweets for cross-validation if enabled
  const scoringTweets = CHARACTER_GEN_CONFIG.refinement.crossValidation
    ? getRandomSample(allRealTweets, Math.floor(allRealTweets.length * 0.7))
    : allRealTweets
  const improvementTweets = CHARACTER_GEN_CONFIG.refinement.crossValidation
    ? allRealTweets.filter((tweet) => !scoringTweets.includes(tweet))
    : allRealTweets

  for (let i = 0; i < maxIterations; i++) {
    console.log(`[Refine Character File] Starting iteration ${i + 1}/${maxIterations}`)
    data.progressObject.fineTuning.data[i].progress = Math.random() * 0.04 + 0.01 // random between 0.01 and 0.05
    await updateDbProgress(data.progressObject, data.onboardingId)

    try {
      // Determine iteration strategy (progressive refinement)
      const iterationType: "broad" | "focused" =
        i < Math.floor(maxIterations / 2) ? "broad" : "focused"

      // Sample different tweets for each iteration (use cross-validation if enabled)
      const tweetsToUse = CHARACTER_GEN_CONFIG.refinement.crossValidation
        ? i % 2 === 0
          ? scoringTweets
          : improvementTweets
        : allRealTweets
      const iterationTweets = getRandomSample(
        tweetsToUse,
        CHARACTER_GEN_CONFIG.refinement.realTweetsPerIteration,
      )

      // Generate content with current character file
      console.log(`[Refine Character File] Generating posts and replies for iteration ${i + 1}`)

      const postsResult = await callManagerGenerateOnboardingPosts(
        currentCharacterFile,
        CHARACTER_GEN_CONFIG.refinement.generatedPostsPerIteration,
        [data.user.onboarding.typicalPostLength[0], data.user.onboarding.typicalPostLength[1]],
      )

      // Only generate replies for Twitter, not LinkedIn
      let repliesResult: any[] = []
      if (!data.linkedinData) {
        repliesResult = await callManagerGenerateOnboardingReplies(
          currentCharacterFile,
          CHARACTER_GEN_CONFIG.refinement.generatedRepliesPerIteration,
          [data.user.onboarding.typicalReplyLength[0], data.user.onboarding.typicalReplyLength[1]],
        )
      } else {
        console.log(`[Refine Character File] Skipping reply generation for LinkedIn in iteration ${i + 1}`)
      }
      data.progressObject.fineTuning.data[i].progress = Math.random() * 0.08 + 0.16
      await updateDbProgress(data.progressObject, data.onboardingId)

      if (postsResult.length === 0 || (!data.linkedinData && repliesResult.length === 0)) {
        console.error(`[Refine Character File] Failed to generate content for iteration ${i + 1}`)
        continue
      }

      const generatedPosts = postsResult.map((p) => p.post)
      const generatedReplies = repliesResult.map((r) => r.reply)

      // Score the generated content
      console.log(`[Refine Character File] Scoring content for iteration ${i + 1}`)
      const beforeScore = await scoreGeneratedContent(
        generatedPosts,
        generatedReplies,
        iterationTweets,
        data.user,
        data.linkedinData,
      )

      if (!beforeScore) {
        console.error(`[Refine Character File] Failed to score content for iteration ${i + 1}`)
        continue
      }

      console.log(
        `[Refine Character File] Iteration ${i + 1} before score: ${beforeScore.overall}/10 (cosine: ${beforeScore.cosineSimilarity.toFixed(3)}) [${iterationType}]`,
      )

      // Generate improvement suggestions with progressive refinement
      const improvements = await generateImprovementSuggestions(
        currentCharacterFile,
        beforeScore,
        iterationTweets,
        data.user,
        iterationType,
        data.linkedinData,
      )

      data.progressObject.fineTuning.data[i].progress = Math.random() * 0.1 + 0.36 // random between 0.36 and 0.46
      await updateDbProgress(data.progressObject, data.onboardingId)

      if (improvements.length === 0) {
        console.log(`[Refine Character File] No improvements suggested for iteration ${i + 1}`)
        iterations.push({
          iteration: i + 1,
          beforeScore,
          afterScore: beforeScore,
          improvements: [],
          keptChanges: false,
          tweetSubset: iterationTweets,
          iterationType, // Progressive refinement
        })
        continue
      }

      console.log(
        `[Refine Character File] Generated ${improvements.length} improvement suggestions`,
      )

      // Apply improvements
      const improvedCharacterFile = await applyImprovements(currentCharacterFile, improvements)

      data.progressObject.fineTuning.data[i].progress = Math.random() * 0.08 + 0.56 // random between 0.56 and 0.64
      await updateDbProgress(data.progressObject, data.onboardingId)

      // Generate content with improved character file
      console.log(`[Refine Character File] Testing improved character file for iteration ${i + 1}`)

      const improvedPostsResult = await callManagerGenerateOnboardingPosts(
        improvedCharacterFile,
        CHARACTER_GEN_CONFIG.refinement.generatedPostsPerIteration,
        [data.user.onboarding.typicalPostLength[0], data.user.onboarding.typicalPostLength[1]],
      )

      // Only generate improved replies for Twitter, not LinkedIn
      let improvedRepliesResult: any[] = []
      if (!data.linkedinData) {
        improvedRepliesResult = await callManagerGenerateOnboardingReplies(
          improvedCharacterFile,
          CHARACTER_GEN_CONFIG.refinement.generatedRepliesPerIteration,
          [data.user.onboarding.typicalReplyLength[0], data.user.onboarding.typicalReplyLength[1]],
        )
      } else {
        console.log(`[Refine Character File] Skipping improved reply generation for LinkedIn in iteration ${i + 1}`)
      }

      data.progressObject.fineTuning.data[i].progress = Math.random() * 0.08 + 0.72 // random between 0.72 and 0.80
      await updateDbProgress(data.progressObject, data.onboardingId)

      if (improvedPostsResult.length === 0 || (!data.linkedinData && improvedRepliesResult.length === 0)) {
        console.error(
          `[Refine Character File] Failed to generate improved content for iteration ${i + 1}`,
        )
        continue
      }

      const improvedPosts = improvedPostsResult.map((p) => p.post)
      const improvedReplies = improvedRepliesResult.map((r) => r.reply)

      // Score the improved content
      const afterScore = await scoreGeneratedContent(
        improvedPosts,
        improvedReplies,
        iterationTweets,
        data.user,
        data.linkedinData,
      )

      if (!afterScore) {
        console.error(
          `[Refine Character File] Failed to score improved content for iteration ${i + 1}`,
        )
        continue
      }

      console.log(
        `[Refine Character File] Iteration ${i + 1} after score: ${afterScore.overall}/10 (cosine: ${afterScore.cosineSimilarity.toFixed(3)})`,
      )

      // Track score comparisons for analysis
      scoreComparisons.push({
        before: {
          llmScore: beforeScore.overall,
          cosineScore: beforeScore.cosineSimilarity,
        },
        after: {
          llmScore: afterScore.overall,
          cosineScore: afterScore.cosineSimilarity,
        },
      })

      // Decide whether to keep changes
      const keepChanges = afterScore.overall > beforeScore.overall

      if (keepChanges) {
        currentCharacterFile = improvedCharacterFile
        console.log(
          `[Refine Character File] ✅ Keeping improvements for iteration ${i + 1} (${beforeScore.overall} → ${afterScore.overall})`,
        )
      } else {
        console.log(
          `[Refine Character File] ❌ Discarding improvements for iteration ${i + 1} (${beforeScore.overall} → ${afterScore.overall})`,
        )
      }

      iterations.push({
        iteration: i + 1,
        beforeScore,
        afterScore,
        improvements,
        keptChanges: keepChanges,
        tweetSubset: iterationTweets,
        iterationType, // Progressive refinement
      })

      // Small delay between iterations
      await new Promise((resolve) =>
        setTimeout(resolve, CHARACTER_GEN_CONFIG.refinement.delayBetweenIterations),
      )
      data.progressObject.fineTuning.data[i].progress = 1
      await updateDbProgress(data.progressObject, data.onboardingId)
    } catch (error) {
      console.error(`[Refine Character File] Error in iteration ${i + 1}:`, error)
      data.progressObject.fineTuning.data[i].progress = 1
      await updateDbProgress(data.progressObject, data.onboardingId)
    }
  }

  // Log summary
  const keptIterations = iterations.filter((iter) => iter.keptChanges)
  const initialScore = iterations[0]?.beforeScore?.overall || 0
  const finalScore = iterations[iterations.length - 1]?.afterScore?.overall || initialScore
  const initialCosine = iterations[0]?.beforeScore?.cosineSimilarity || 0
  const finalCosine =
    iterations[iterations.length - 1]?.afterScore?.cosineSimilarity || initialCosine

  const broadIterations = iterations.filter((iter) => iter.iterationType === "broad").length
  const focusedIterations = iterations.filter((iter) => iter.iterationType === "focused").length

  console.log(`[Refine Character File] Refinement complete:`)
  console.log(
    `- Total iterations: ${iterations.length} (${broadIterations} broad, ${focusedIterations} focused)`,
  )
  console.log(`- Improvements kept: ${keptIterations.length}`)
  console.log(
    `- LLM score improvement: ${initialScore.toFixed(1)} → ${finalScore.toFixed(1)} (+${(finalScore - initialScore).toFixed(1)})`,
  )
  console.log(
    `- Cosine similarity improvement: ${initialCosine.toFixed(3)} → ${finalCosine.toFixed(3)} (+${(finalCosine - initialCosine).toFixed(3)})`,
  )

  return {
    refinedCharacterFile: currentCharacterFile,
    newProgressObject: data.progressObject,
    refinementSummary: {
      iterations,
      scoreComparisons,
      initialScore,
      finalScore,
      initialCosine,
      finalCosine,
      improvementsKept: keptIterations.length,
      strategy: {
        crossValidation: CHARACTER_GEN_CONFIG.refinement.crossValidation,
        progressiveRefinement: CHARACTER_GEN_CONFIG.refinement.progressiveRefinement,
        broadIterations,
        focusedIterations,
      },
    },
  }
}
