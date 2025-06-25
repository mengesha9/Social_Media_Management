// import { InferSelectModel } from "drizzle-orm"
// import { CharacterFile } from "../../data/CONFIG-character-build"
// import { charactersTable, db, TEMP_postFeedbackDisplayTable } from "@squib/db"
// import { postFeedbackTable } from "@squib/db"
// import generatePosts from "../generation/generatePosts"
// import generateReplies from "../generation/generateReplies"

// type ApplyFeedbackResult = {
//   data: {
//     updatedCharacterFile: CharacterFile
//     newPosts: any[]
//     newReplies: any[]
//     characterId: string
//     feedbackInsights: {
//       approvalRate: number
//       mainIssuesFixed: string[]
//       successfulPatterns: number
//       totalFeedbackProcessed: number
//     }
//   } | null
//   error: string | null
// }

// function analyzeFeedbackPatterns(
//   postsWithFeedback: InferSelectModel<typeof postFeedbackTable>[]
// ) {
//   const rejectedPosts = postsWithFeedback.filter((p) => p.wasApproved === false)
//   const approvedPosts = postsWithFeedback.filter((p) => p.wasApproved === true)

//   // Analyze common feedback themes
//   const feedbackThemes = {
//     casualityIssues: rejectedPosts.filter(
//       (p) =>
//         p.feedback?.toLowerCase().includes("casual") ||
//         p.feedback?.toLowerCase().includes("professional")
//     ),
//     profanityIssues: rejectedPosts.filter(
//       (p) =>
//         p.feedback?.toLowerCase().includes("curse") ||
//         p.feedback?.toLowerCase().includes("profanity") ||
//         p.feedback?.toLowerCase().includes("swear")
//     ),
//     capitalizationIssues: rejectedPosts.filter(
//       (p) =>
//         p.feedback?.toLowerCase().includes("capitalize") ||
//         p.feedback?.toLowerCase().includes("capital")
//     ),
//     toneIssues: rejectedPosts.filter(
//       (p) =>
//         p.feedback?.toLowerCase().includes("tone") ||
//         p.feedback?.toLowerCase().includes("formal")
//     ),
//   }

//   // Successful adjective/topic combinations
//   const successfulCombinations = approvedPosts.map((p) => ({
//     adjective: p.adjective,
//     topic: p.topic,
//     post: p.post,
//   }))

//   // Problematic adjective/topic combinations
//   const problematicCombinations = rejectedPosts.map((p) => ({
//     adjective: p.adjective,
//     topic: p.topic,
//     post: p.post,
//     feedback: p.feedback,
//   }))

//   return {
//     feedbackThemes,
//     successfulCombinations,
//     problematicCombinations,
//     totalApproved: approvedPosts.length,
//     totalRejected: rejectedPosts.length,
//   }
// }

// function generateStyleImprovements(
//   patterns: ReturnType<typeof analyzeFeedbackPatterns>
// ) {
//   const improvements = []

//   // Add specific style guidelines based on feedback
//   if (patterns.feedbackThemes.casualityIssues.length > 0) {
//     improvements.push("maintain professional tone even in casual contexts")
//     improvements.push("avoid overly informal language in business discussions")
//   }

//   if (patterns.feedbackThemes.profanityIssues.length > 0) {
//     improvements.push("never use profanity or strong language")
//     improvements.push(
//       "replace casual expletives with professional alternatives"
//     )
//     improvements.push("maintain clean, professional vocabulary at all times")
//   }

//   if (patterns.feedbackThemes.capitalizationIssues.length > 0) {
//     improvements.push("always capitalize the first letter of sentences")
//     improvements.push("use proper sentence structure and punctuation")
//     improvements.push("maintain consistent capitalization throughout")
//   }

//   if (patterns.feedbackThemes.toneIssues.length > 0) {
//     improvements.push("balance confidence with professionalism")
//     improvements.push("avoid overly casual tone in technical discussions")
//   }

//   return improvements
// }

// async function callAnthropicForFeedbackAnalysis(
//   characterFile: CharacterFile,
//   postsWithFeedback: InferSelectModel<typeof postFeedbackTable>[]
// ): Promise<CharacterFile | null> {
//   try {
//     const Anthropic = (await import("@anthropic-ai/sdk")).default
//     const apiKey = process.env.ANTHROPIC_API_KEY
//     if (!apiKey) throw new Error("ANTHROPIC_API_KEY not set")

//     const client = new Anthropic({ apiKey })

//     // Analyze feedback patterns
//     const patterns = analyzeFeedbackPatterns(postsWithFeedback)
//     const styleImprovements = generateStyleImprovements(patterns)

//     // Prepare feedback analysis
//     const approvedPosts = postsWithFeedback.filter(
//       (p) => p.wasApproved === true
//     )
//     const rejectedPosts = postsWithFeedback.filter(
//       (p) => p.wasApproved === false
//     )

//     const prompt = `# Task: Analyze user feedback and improve a Twitter character file

// You are helping to refine a character file for a Twitter personality based on user feedback on generated posts and replies.

// ## Current Character File:
// **Bio:** ${characterFile.bio.join(", ")}
// **Backstory/Lore:** ${characterFile.lore.join(", ")}
// **Adjectives:** ${characterFile.adjectives.join(", ")}
// **Knowledge Areas:** ${characterFile.knowledge.join(", ")}
// **Topics:** ${characterFile.topics.join(", ")}
// **Post Examples:** ${characterFile.postExamples.join(" | ")}
// **Writing Style (All):** ${characterFile.style.all.join(", ")}
// **Writing Style (Posts):** ${characterFile.style.post.join(", ")}
// **Writing Style (Chat):** ${characterFile.style.chat.join(", ")}

// ## Feedback Analysis Results:
// **Total Approved:** ${patterns.totalApproved} posts/replies
// **Total Rejected:** ${patterns.totalRejected} posts/replies

// ### Successful Patterns (REINFORCE THESE):
// ${patterns.successfulCombinations
//   .map((combo) => `- ${combo.adjective} + ${combo.topic}: "${combo.post}"`)
//   .join("\n")}

// ### Problematic Patterns (AVOID THESE):
// ${patterns.problematicCombinations
//   .map(
//     (combo) =>
//       `- ${combo.adjective} + ${combo.topic}: "${combo.post}"
//     Issue: ${combo.feedback}`
//   )
//   .join("\n")}

// ### Specific Style Improvements Needed:
// ${styleImprovements.map((imp) => `- ${imp}`).join("\n")}

// ## User Feedback Analysis:

// ### Approved Posts/Replies (${approvedPosts.length} items):
// ${approvedPosts.map((p) => `- ${p.type.toUpperCase()}: "${p.post}" (Topic: ${p.topic}, Adjective: ${p.adjective})`).join("\n")}

// ### Rejected Posts/Replies with Feedback (${rejectedPosts.length} items):
// ${rejectedPosts
//   .map(
//     (p) => `- ${p.type.toUpperCase()}: "${p.post}"
//   Topic: ${p.topic}, Adjective: ${p.adjective}
//   User Feedback: "${p.feedback || "No specific feedback provided"}"
// `
//   )
//   .join("\n")}

// ## Instructions:
// Based on the feedback analysis, intelligently modify the character file to:

// 1. **Reinforce successful patterns** from approved posts (specific adjective+topic combinations that worked)
// 2. **Address specific issues** identified in the feedback analysis
// 3. **Add the style improvements** listed above to prevent future similar issues
// 4. **Update adjectives** to remove or modify ones that consistently led to problems
// 5. **Refine post examples** by replacing problematic ones with successful patterns
// 6. **Update topics** to emphasize successful areas and de-emphasize problematic ones

// Key Focus Areas:
// - If profanity issues were found, add strict language guidelines
// - If casualness was criticized, add professionalism requirements
// - If capitalization was mentioned, add proper formatting rules
// - Learn from successful adjective+topic combinations

// ## Response Format:
// Return a JSON object with the updated character file in this exact structure:

// {
//   "bio": ["array", "of", "bio", "elements"],
//   "lore": ["array", "of", "backstory", "elements"],
//   "adjectives": ["array", "of", "personality", "adjectives"],
//   "knowledge": ["array", "of", "knowledge", "areas"],
//   "topics": ["array", "of", "discussion", "topics"],
//   "postExamples": ["array", "of", "example", "posts"],
//   "style": {
//     "all": ["general", "style", "guidelines"],
//     "post": ["post-specific", "style", "guidelines"],
//     "chat": ["chat-specific", "style", "guidelines"]
//   },
//   "messageExamples": []
// }

// Return ONLY the JSON object, no additional text or explanation.`

//     const response = await client.messages.create({
//       model: "claude-3-5-sonnet-20241022",
//       max_tokens: 3000,
//       temperature: 0.2, // Lower temperature for more consistent improvements
//       messages: [{ role: "user", content: prompt }],
//     })

//     const responseText =
//       response.content[0]?.type === "text"
//         ? response.content[0].text.trim()
//         : null
//     if (!responseText) {
//       console.error("Empty response from Anthropic")
//       return null
//     }

//     try {
//       const updatedCharacterFile = JSON.parse(responseText) as CharacterFile

//       // Validate the structure
//       if (
//         !updatedCharacterFile.bio ||
//         !updatedCharacterFile.lore ||
//         !updatedCharacterFile.adjectives ||
//         !updatedCharacterFile.knowledge ||
//         !updatedCharacterFile.topics ||
//         !updatedCharacterFile.postExamples ||
//         !updatedCharacterFile.style
//       ) {
//         console.error("Invalid character file structure returned from LLM")
//         return null
//       }

//       console.log(
//         `[Feedback Analysis] Applied ${styleImprovements.length} style improvements`
//       )
//       console.log(
//         `[Feedback Analysis] Analyzed ${patterns.totalApproved} approved, ${patterns.totalRejected} rejected patterns`
//       )

//       return updatedCharacterFile
//     } catch (parseError) {
//       console.error("Failed to parse LLM response as JSON:", parseError)
//       console.error("Raw response:", responseText)
//       return null
//     }
//   } catch (error) {
//     console.error("Error calling Anthropic for feedback analysis:", error)
//     return null
//   }
// }

// export default async function applyFeedback(
//   character: InferSelectModel<typeof charactersTable>,
//   postsWithFeedback: InferSelectModel<typeof postFeedbackTable>[],
//   userId: string
// ): Promise<ApplyFeedbackResult> {
//   try {
//     console.log(
//       `[Apply Feedback] Starting feedback application for user ${userId}`
//     )

//     // Convert character to character file
//     const characterFile: CharacterFile = {
//       bio: character.bio,
//       lore: character.lore,
//       knowledge: character.knowledge,
//       postExamples: character.postExamples,
//       topics: character.topics,
//       style: character.style,
//       adjectives: character.adjectives,
//       messageExamples: character.messageExamples,
//     }

//     // If no feedback provided, return error
//     if (postsWithFeedback.length === 0) {
//       return {
//         data: null,
//         error: "No feedback provided to apply",
//       }
//     }

//     console.log(
//       `[Apply Feedback] Analyzing ${postsWithFeedback.length} feedback items`
//     )

//     // Analyze patterns before LLM call for additional insights
//     const patterns = analyzeFeedbackPatterns(postsWithFeedback)
//     const styleImprovements = generateStyleImprovements(patterns)

//     console.log(
//       `[Apply Feedback] Identified ${styleImprovements.length} style improvements`
//     )
//     console.log(
//       `[Apply Feedback] Success rate: ${patterns.totalApproved}/${patterns.totalApproved + patterns.totalRejected} (${Math.round((patterns.totalApproved / (patterns.totalApproved + patterns.totalRejected)) * 100)}%)`
//     )

//     // Call LLM to analyze feedback and update character file
//     const updatedCharacterFile = await callAnthropicForFeedbackAnalysis(
//       characterFile,
//       postsWithFeedback
//     )

//     if (!updatedCharacterFile) {
//       return {
//         data: null,
//         error: "Failed to generate updated character file from feedback",
//       }
//     }

//     console.log(`[Apply Feedback] Successfully updated character file`)

//     // Save updated character file to database with feedback metadata
//     const feedbackSummary = {
//       totalFeedbackItems: postsWithFeedback.length,
//       approvalRate:
//         patterns.totalApproved /
//         (patterns.totalApproved + patterns.totalRejected),
//       mainIssues: styleImprovements,
//       successfulCombinations: patterns.successfulCombinations.slice(0, 5), // Top 5
//       appliedAt: new Date().toISOString(),
//     }

//     const newCharacterRecord = await db
//       .insert(charactersTable)
//       .values({
//         userId: userId,
//         name: `Feedback-improved character ${new Date().toISOString()}`,
//         username: character.username,
//         websites: character.websites || "",
//         error: null,
//         finishedAt: new Date(),
//         system: `Improved from feedback. ${JSON.stringify(feedbackSummary)}`,
//         bio: updatedCharacterFile.bio,
//         lore: updatedCharacterFile.lore,
//         adjectives: updatedCharacterFile.adjectives,
//         knowledge: updatedCharacterFile.knowledge,
//         postExamples: updatedCharacterFile.postExamples,
//         topics: updatedCharacterFile.topics,
//         messageExamples: updatedCharacterFile.messageExamples,
//         style: updatedCharacterFile.style,
//       })
//       .returning({ id: charactersTable.id })

//     const characterId = newCharacterRecord[0].id

//     console.log(
//       `[Apply Feedback] Saved updated character to database with ID: ${characterId}`
//     )

//     // Generate new posts with updated character file - fewer initially to test improvements
//     const { data: newPostsData, error: postsError } = await generatePosts(
//       updatedCharacterFile,
//       30, // Reduced from 20 to 15 for initial testing
//       "anthropic",
//       character.username || "user",
//       character.username || "user"
//     )

//     let newPosts: any[] = []
//     if (postsError || !newPostsData) {
//       console.error(
//         `[Apply Feedback] Error generating new posts: ${postsError}`
//       )
//     } else {
//       newPosts = newPostsData
//       // Save new posts to display table with feedback tracking
//       await db.insert(TEMP_postFeedbackDisplayTable).values(
//         newPostsData.map((post) => ({
//           userId: userId,
//           type: "post" as const,
//           post: post.post,
//           adjectiveExamples: post.context.adjectiveExamples,
//           selectedAdjective: post.context.selectedAdjective,
//           topic: post.context.selectedTopic,
//           display: true,
//           thought: post.thought,
//         }))
//       )
//       console.log(
//         `[Apply Feedback] Generated and saved ${newPostsData.length} new posts`
//       )
//     }

//     // Generate new replies with updated character file
//     const { data: newRepliesData, error: repliesError } = await generateReplies(
//       updatedCharacterFile,
//       15, // Reduced from 10 to 8 for initial testing
//       "anthropic",
//       character.username || "user",
//       character.username || "user"
//     )

//     let newReplies: any[] = []
//     if (repliesError || !newRepliesData) {
//       console.error(
//         `[Apply Feedback] Error generating new replies: ${repliesError}`
//       )
//     } else {
//       newReplies = newRepliesData
//       // Save new replies to display table
//       await db.insert(TEMP_postFeedbackDisplayTable).values(
//         newRepliesData.map((reply) => ({
//           userId: userId,
//           type: "reply" as const,
//           post: reply.reply,
//           replyingTo: reply.originalPost,
//           adjectiveExamples: reply.context.adjectiveExamples,
//           selectedAdjective: reply.context.selectedAdjective,
//           topic: reply.context.selectedTopic,
//           display: true,
//           thought: reply.thought,
//         }))
//       )
//       console.log(
//         `[Apply Feedback] Generated and saved ${newRepliesData.length} new replies`
//       )
//     }

//     console.log(
//       `[Apply Feedback] Successfully completed feedback application for user ${userId}`
//     )
//     console.log(
//       `[Apply Feedback] Summary: ${patterns.totalApproved} approved, ${patterns.totalRejected} rejected, ${styleImprovements.length} improvements applied`
//     )

//     return {
//       data: {
//         updatedCharacterFile,
//         newPosts,
//         newReplies,
//         characterId,
//         // Add feedback insights to response
//         feedbackInsights: {
//           approvalRate:
//             patterns.totalApproved /
//             (patterns.totalApproved + patterns.totalRejected),
//           mainIssuesFixed: styleImprovements,
//           successfulPatterns: patterns.successfulCombinations.length,
//           totalFeedbackProcessed: postsWithFeedback.length,
//         },
//       },
//       error: null,
//     }
//   } catch (error) {
//     console.error("[Apply Feedback] Error in applyFeedback:", error)
//     return {
//       data: null,
//       error: error instanceof Error ? error.message : "Unknown error occurred",
//     }
//   }
// }
