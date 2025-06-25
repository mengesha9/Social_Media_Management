// import { charactersTable, db, TEMP_postFeedbackDisplayTable } from "@squib/db"
// import CHARACTER_BUILD_CONFIG from "../data/CONFIG-character-build"
// import getTwitterTimelineByUsername from "./utils/getTwitterTimelineByUsername"
// import filterTweetsWithLLM from "./utils/filterTweetsWithLLM"
// import createCharacterFile from "./utils/createCharacter"
// import refineCharacter from "./refineCharacter/refineCharacter"
// import generatePosts from "./generation/generatePosts"
// import generateReplies from "./generation/generateReplies"
// import { UserInfo } from "../types"

// const TARGET_USERNAME = "pedanserhii"
// const INSPIRATION_ACCOUNTS = ["rauchg", "shreyas", "businessbarista"]

// export default async function generateCharacterWithPosts(
//   user: UserInfo,
//   characterId: string
// ) {
//   const { data: linkedinData, error: linkedinError } = await scrapeLinkedin(
//     "https://www.linkedin.com/in/dominic-clerici/"
//   )

//   // const { results, errors } = await getTwitterTimelineByUsername(
//   //   [
//   //     user.onboardingProcess.credentials.twitterUsername,
//   //     ...user.business.inspirationAccounts,
//   //   ],
//   //   user.onboardingProcess.credentials.twitterUsername
//   // )
//   const { results, errors } = await getTwitterTimelineByUsername(
//     [TARGET_USERNAME, ...INSPIRATION_ACCOUNTS],
//     TARGET_USERNAME
//   )
//   // const { results, errors } = twitter_shamus

//   if (errors.length > 0) {
//     console.error(
//       `[Character Creation] Error getting users timeline: ${errors}`
//     )
//     await db.insert(charactersTable).values({
//       userId: user.id,
//       name: `New character file ${new Date().toISOString()}`,
//       username: TARGET_USERNAME,
//       websites: "",
//       error: errors.join(", "),
//       finishedAt: new Date(),
//       system: "",
//       bio: [],
//       lore: [],
//       adjectives: [],
//       knowledge: [],
//       postExamples: [],
//       topics: [],
//       messageExamples: [],
//       style: {
//         all: [],
//         chat: [],
//         post: [],
//       },
//     })
//     return {
//       error: "Error getting users timeline",
//     }
//   }

//   const { data: filteredTweets, error: filteredTweetsError } =
//     await filterTweetsWithLLM(
//       results,
//       CHARACTER_BUILD_CONFIG.TWEET_FILTER_MODEL
//     )
//   if (filteredTweetsError || !filteredTweets) {
//     console.error(
//       `[Character Creation] Error filtering tweets: ${filteredTweetsError}`
//     )
//     return {
//       error: "Error filtering tweets",
//     }
//   }

//   const { data: characterFile, error: characterFileError } =
//     await createCharacterFile({
//       filteredTweets,
//       linkedinData: null,
//       model: CHARACTER_BUILD_CONFIG.CHARACTER_FILE_GEN_MODEL,
//     })
//   if (characterFileError || !characterFile) {
//     console.error(
//       `[Character Creation] Error creating character file: ${characterFileError}`
//     )
//     await db.insert(charactersTable).values({
//       userId: user.id,
//       name: `New character file ${new Date().toISOString()}`,
//       username: TARGET_USERNAME,
//       websites: "",
//       error: null,
//       finishedAt: new Date(),
//       system: "",
//       bio: [],
//       lore: [],
//       adjectives: [],
//       knowledge: [],
//       postExamples: [],
//       topics: [],
//       messageExamples: [],
//       style: {
//         all: [],
//         chat: [],
//         post: [],
//       },
//     })
//     return {
//       error: "Error creating character file",
//     }
//   }

//   const {
//     iterations,
//     improvedCharacterFile,
//     finalMetrics,
//     totalImprovement,
//     error,
//   } = await refineCharacter(
//     characterFile,
//     results,
//     CHARACTER_BUILD_CONFIG.REFINEMENT_MODEL,
//     5,
//     CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
//   )

//   await db.insert(charactersTable).values({
//     userId: user.id,
//     name: `New character file ${new Date().toISOString()}`,
//     username: TARGET_USERNAME,
//     websites: "",
//     error: null,
//     finishedAt: new Date(),
//     system: "",
//     bio: improvedCharacterFile.bio,
//     lore: improvedCharacterFile.lore,
//     adjectives: improvedCharacterFile.adjectives,
//     knowledge: improvedCharacterFile.knowledge,
//     postExamples: improvedCharacterFile.postExamples,
//     topics: improvedCharacterFile.topics,
//     messageExamples: improvedCharacterFile.messageExamples,
//     style: improvedCharacterFile.style,
//   })

//   const { data: postsTrained, error: postsTrainedError } = await generatePosts(
//     improvedCharacterFile,
//     30,
//     CHARACTER_BUILD_CONFIG.POST_GEN_MODEL,
//     results[0].twitterName,
//     results[0].username
//   )

//   if (postsTrainedError || !postsTrained) {
//     console.error(
//       `[Character Creation] Error generating posts: ${postsTrainedError}`
//     )
//   } else {
//     await db.insert(TEMP_postFeedbackDisplayTable).values(
//       postsTrained.map((post) => ({
//         userId: user.id,
//         type: "post" as const,
//         post: post.post,
//         adjectiveExamples: post.context.adjectiveExamples,
//         selectedAdjective: post.context.selectedAdjective,
//         topic: post.context.selectedTopic,
//         display: true,
//         thought: post.thought,
//       }))
//     )
//   }

//   // Generate replies using the new function
//   const { data: repliesTrained, error: repliesTrainedError } =
//     await generateReplies(
//       improvedCharacterFile,
//       15,
//       CHARACTER_BUILD_CONFIG.POST_GEN_MODEL,
//       results[0].twitterName,
//       results[0].username
//     )

//   if (repliesTrainedError || !repliesTrained) {
//     console.error(
//       `[Character Creation] Error generating replies: ${repliesTrainedError}`
//     )
//   } else {
//     await db.insert(TEMP_postFeedbackDisplayTable).values(
//       repliesTrained.map((reply) => ({
//         userId: user.id,
//         type: "reply" as const,
//         post: reply.reply,
//         replyingTo: reply.originalPost,
//         adjectiveExamples: reply.context.adjectiveExamples,
//         selectedAdjective: reply.context.selectedAdjective,
//         topic: reply.context.selectedTopic,
//         display: true,
//         thought: reply.thought,
//       }))
//     )
//   }

//   return {
//     iterations,
//     characterFile,
//     improvedCharacterFile,
//     finalMetrics,
//     totalImprovement,
//     error,
//     postsTrained,
//     repliesTrained,
//   }
// }
