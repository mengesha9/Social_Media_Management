import { TargetCharacterAttributes } from "../initial-creation/createInitialCharacterFileFromTweets"
import { applyRefinementsToCharacterFile } from "./tests/applyToCharacterFile"
import {
  assessTweetSimilarity,
  generateCharacterRefinementSuggestions,
} from "./tests/similarity"
import { generateExamplePosts } from "./generateExamplePosts"

export default async function refineCharacterFile(
  characterFile: TargetCharacterAttributes,
  realTweets: string[],
  {
    name,
    twitterUsername,
  }: {
    name: string
    twitterUsername: string
  }
) {
  let initialGeneratedTweets: string[] = []
  const initialCharacterFile = { ...characterFile }
  let currentCharacterFile = { ...characterFile }
  let currentGeneratedTweets: string[] = []
  let similarityScores = []
  let loopCount = 0

  while (loopCount < 3) {
    // First generate a set of posts from the character file
    // and try to mimic exactly how eliza does it
    console.log("Generating posts for loop")
    currentGeneratedTweets = await generateExamplePosts(
      name,
      twitterUsername,
      currentCharacterFile
    )
    if (loopCount === 0) {
      initialGeneratedTweets = currentGeneratedTweets
    }

    console.log("Assessing similarity for loop")
    let similarityResult = await assessTweetSimilarity(
      realTweets,
      currentGeneratedTweets
    )

    // Generate refinement suggestions
    console.log("Generating refinement suggestions for loop")
    let suggestions = await generateCharacterRefinementSuggestions(
      currentCharacterFile,
      similarityResult,
      realTweets,
      currentGeneratedTweets
    )

    console.log("Applying refinements to character file for loop")
    let refinedCharacterFile = await applyRefinementsToCharacterFile(
      currentCharacterFile,
      suggestions
    )

    similarityScores.push({
      overall: similarityResult.overallScore,
      cosineSimilarity: similarityResult.detailedScores.cosineSimilarity,
    })

    currentCharacterFile = { ...refinedCharacterFile }
    console.log(
      "Finished first loop with cosine: ",
      similarityResult.detailedScores.cosineSimilarity,
      ", Gonna wait 2 seconds before next iteration"
    )

    loopCount++
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }

  return {
    finalCharacterFile: currentCharacterFile, // this is the final character file
    initialCharacterFile: initialCharacterFile,
    initialPosts: initialGeneratedTweets,
    finalPosts: currentGeneratedTweets,
    similarityScores,
  }
}
