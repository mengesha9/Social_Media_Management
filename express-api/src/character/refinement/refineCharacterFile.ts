import { TargetCharacterAttributes } from "../initial-creation/createInitialCharacterFileFromTweets"
import { applyRefinementsToCharacterFile } from "./tests/applyToCharacterFile"
import { generateExamplePosts } from "./generateExamplePosts"
import { getCosineSimilarity } from "./utils/getCosineSimilarity"
import getTweetSimilarity from "./utils/getTweetSimilarity"
import createRefinementSuggestions, {
  RefinementSuggestion,
} from "./utils/createRefinementSuggestions"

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
  let firstLoopGeneratedTweets: { adjective: string; post: string }[] = []
  const initialCharacterFile = { ...characterFile }
  let currentCharacterFile = { ...characterFile }
  let currentGeneratedTweets: { adjective: string; post: string }[] = []

  let similarityScores = []
  let loopCount = 0

  // randomly select 10 tweets from realTweets

  // looping 5 times, if we can find a way to make this faster we can increase this
  while (loopCount < 10) {
    const initialGeneratedTweets = await generateExamplePosts(
      name,
      twitterUsername,
      currentCharacterFile
    )
    const initialTweetStrings = initialGeneratedTweets.map((item) =>
      typeof item === "string" ? item : item.post
    )

    if (initialTweetStrings.length !== characterFile.topics.length) {
      console.log(
        "[WARN] (refineCharacterFile): Length of generated tweets isnt equal to topics, something went wrong with generation"
      )
    }
    if (loopCount === 0) {
      firstLoopGeneratedTweets = initialGeneratedTweets
    }

    let randomTweets = getRandomTweets(realTweets, initialTweetStrings.length)

    const initialCosineSimilarity = await getCosineSimilarity(
      realTweets,
      initialGeneratedTweets.map((t) => t.post)
    )

    const similarityResult = getTweetSimilarity(
      realTweets,
      initialCosineSimilarity,
      initialGeneratedTweets.map((t) => t.post)
    )

    const suggestions = await createRefinementSuggestions(
      currentCharacterFile,
      similarityResult,
      realTweets.slice(0, initialGeneratedTweets.length),
      initialGeneratedTweets.map((t) => t.post)
    )

    if ("code" in suggestions) {
      console.log("Error generating refinements, quitting now")
      return suggestions
    }

    const refinedCharacterFile = await applyRefinementsToCharacterFile(
      currentCharacterFile,
      suggestions as RefinementSuggestion[]
    )

    if ("code" in refinedCharacterFile) {
      console.log("Error applying refinements, quitting now")
      return refinedCharacterFile
    }

    const finalGeneratedTweets = await generateExamplePosts(
      name,
      twitterUsername,
      refinedCharacterFile
    )

    const finalTweetStrings = finalGeneratedTweets.map((item) =>
      typeof item === "string" ? item : item.post
    )

    // if (finalTweetStrings.length !== initialTweetStrings.length) {
    //   randomTweets = adjustRandomTweets(
    //     realTweets,
    //     randomTweets,
    //     finalTweetStrings.length - initialTweetStrings.length
    //   )
    // }

    const finalCosineSimilarity = await getCosineSimilarity(
      realTweets,
      finalGeneratedTweets.map((t) => t.post)
    )

    similarityScores.push({
      overall: similarityResult.overallScore,
      cosineSimilarity: {
        initial: initialCosineSimilarity,
        final: finalCosineSimilarity,
      },
    })

    if (finalCosineSimilarity > initialCosineSimilarity) {
      console.log(
        `Final cosine (${finalCosineSimilarity.toFixed(3)}) is higher than initial (${initialCosineSimilarity.toFixed(3)}), saving changes`
      )
      currentGeneratedTweets = finalGeneratedTweets
      currentCharacterFile = { ...refinedCharacterFile }
    } else {
      console.log(
        `Final cosine (${finalCosineSimilarity.toFixed(3)}) is lower than initial (${initialCosineSimilarity.toFixed(3)}), moving on`
      )
    }

    loopCount++
  }

  return {
    finalCharacterFile: currentCharacterFile, // this is the final character file
    initialCharacterFile: initialCharacterFile,
    initialPosts: firstLoopGeneratedTweets,
    finalPosts: currentGeneratedTweets,
    similarityScores,
  }
}

const adjustRandomTweets = (
  realTweets: string[],
  currentRandomTweets: string[][],
  diff: number
) => {
  console.log(
    "Adjusting random tweet length, starting with length: ",
    currentRandomTweets.length
  )
  if (diff > 0) {
    // we have to add 'diff' tweets to each list in randomTweets
    let newRandomTweets: string[][] = []
    currentRandomTweets.forEach((tweets) => {
      let newTweets = [...tweets]
      // add 'diff' tweets by randomly selecting from realTweets, and make sure there are no duplicates
      while (newTweets.length < currentRandomTweets.length + diff) {
        const randomTweet =
          realTweets[Math.floor(Math.random() * realTweets.length)]
        if (!newTweets.includes(randomTweet)) {
          newTweets.push(randomTweet)
        }
      }
      newRandomTweets.push(newTweets)
    })
    console.log(
      "Adjusting random tweet length, ending with length: ",
      newRandomTweets.length
    )
    return newRandomTweets
  } else {
    // this is easy, just randomly drop items from each list until they are the same length
    const newR = currentRandomTweets.map((tweet) => {
      return tweet
        .sort(() => Math.random() - 0.5)
        .slice(0, currentRandomTweets.length + diff)
    })
    console.log(
      "Adjusting random tweet length, ending with length: ",
      newR.length
    )
    return newR
  }
}

const getRandomTweets = (tweets: string[], size: number) => {
  // this will create up to 10 lists of size 'size' of randomly selected tweets without replacement
  // but lets say size is 10 and there are only 80 items in tweets, then the loop will only run 8 times
  // and the last 2 lists will have less than size items
  const lists = []
  let tweetsCopy = [...tweets]
  for (let i = 0; i < 10; i++) {
    if (tweetsCopy.length < size) {
      break
    }
    const list = tweetsCopy.sort(() => Math.random() - 0.5).slice(0, size)
    lists.push(list)
    tweetsCopy = tweetsCopy.filter((tweet) => !list.includes(tweet))
  }
  return lists
}
