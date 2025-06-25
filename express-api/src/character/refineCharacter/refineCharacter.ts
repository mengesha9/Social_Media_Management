// import { Tweet } from "rettiwt-api"
// import Together from "together-ai"
// import { tokenizeBatch, initializeBertTokenizer } from "../bert/bertTokenizer"
import CHARACTER_BUILD_CONFIG, {
  CharacterFile,
  LLMProvider,
  RefinementConfig,
  RettiwtScrapeResult,
} from "../../data/CONFIG-character-build"
import detectAndRemoveRedundancy from "./detectAndRemoveRedundancy"
import generatePosts from "../generation/generatePosts"
import evaluateAuthenticity from "./evaluateAuthenticity"
// import calculateBERTScore from "./additionalMetrics/calculateBertScore"
// import calculateAdditionalMetrics from "./additionalMetrics/calculateAdditionalMetrics"
import generateImprovements from "./generateImprovements"

// Global embedding cache
const embeddingCache = new Map<string, number[]>()

// Utility function to shuffle array
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

// Tweet selection state for rotation
type TweetSelectionState = {
  mainUserTweets: string[]
  mainUserUsedIndices: Set<number>
  additionalUserTweets: { [userIndex: number]: string[] }
  additionalUserUsedIndices: { [userIndex: number]: Set<number> }
  currentMainUserTweets: string[]
  currentAdditionalUserTweets: { [userIndex: number]: string[] }
}

export type TrainingMetrics = {
  authenticityScore: number // 0-10 how authentic the posts sound
  styleConsistency: number // 0-10 how consistent the style is
  vocabularyMatch: number // 0-10 how well vocabulary matches
  topicAlignment: number // 0-10 how well topics align
  overallScore: number // weighted average of above
  // Additional tracking metrics (not used for evaluation)
  bertScore?: {
    precision: number
    recall: number
    f1: number
    weightedF1?: number // Weighted version with important tokens
  }
  cosineSimilarity?: number
  // Semantic diversity metrics
  semanticDiversity?: {
    topicDiversity: number // 0-1 how diverse topics are
    vocabularyRichness: number // 0-1 lexical diversity
    sentimentDistribution: number // 0-1 how well sentiment patterns match
  }
}

type TrainingIteration = {
  iteration: number
  metrics: TrainingMetrics
  improvements: string[]
  generatedSamples: string[]
}

// Initialize tweet selection state
function initializeTweetSelection(
  realData: RettiwtScrapeResult[],
  config: RefinementConfig
): TweetSelectionState {
  const mainUser = realData[0]
  const additionalUsers = realData.slice(1)

  const tweetsPerAdditionalUser = config.tweetsPerAdditionalUser
  const totalAdditionalTweets = additionalUsers.length * tweetsPerAdditionalUser
  const mainUserTweetCount =
    config.maxRealPostsForEvaluation - totalAdditionalTweets

  console.log(
    `🔄 Tweet distribution: ${mainUserTweetCount} from main user, ${tweetsPerAdditionalUser} each from ${additionalUsers.length} additional users (${totalAdditionalTweets} total)`
  )

  const state: TweetSelectionState = {
    mainUserTweets: mainUser.contentStrings,
    mainUserUsedIndices: new Set(),
    additionalUserTweets: {},
    additionalUserUsedIndices: {},
    currentMainUserTweets: [],
    currentAdditionalUserTweets: {},
  }

  // Initialize additional users
  additionalUsers.forEach((user, index) => {
    state.additionalUserTweets[index] = user.contentStrings
    state.additionalUserUsedIndices[index] = new Set()
    state.currentAdditionalUserTweets[index] = []
  })

  // Select initial tweets
  selectInitialTweets(state, config)

  return state
}

// Select initial tweets for the first iteration
function selectInitialTweets(
  state: TweetSelectionState,
  config: RefinementConfig
) {
  const additionalUsers = Object.keys(state.additionalUserTweets).map((k) =>
    parseInt(k)
  )
  const tweetsPerAdditionalUser = config.tweetsPerAdditionalUser
  const totalAdditionalTweets = additionalUsers.length * tweetsPerAdditionalUser
  const mainUserTweetCount =
    config.maxRealPostsForEvaluation - totalAdditionalTweets

  // Select tweets from main user
  const availableMainTweets = state.mainUserTweets.length
  const mainTweetIndices = shuffleArray(
    Array.from({ length: availableMainTweets }, (_, i) => i)
  ).slice(0, mainUserTweetCount)

  state.currentMainUserTweets = mainTweetIndices.map(
    (i) => state.mainUserTweets[i]
  )
  mainTweetIndices.forEach((i) => state.mainUserUsedIndices.add(i))

  // Select tweets from additional users
  additionalUsers.forEach((userIndex) => {
    const availableAdditionalTweets =
      state.additionalUserTweets[userIndex].length
    const additionalTweetIndices = shuffleArray(
      Array.from({ length: availableAdditionalTweets }, (_, i) => i)
    ).slice(0, tweetsPerAdditionalUser)

    state.currentAdditionalUserTweets[userIndex] = additionalTweetIndices.map(
      (i) => state.additionalUserTweets[userIndex][i]
    )
    additionalTweetIndices.forEach((i) =>
      state.additionalUserUsedIndices[userIndex].add(i)
    )
  })
}

// Rotate tweets for the next iteration
function rotateTweets(state: TweetSelectionState, config: RefinementConfig) {
  const additionalUsers = Object.keys(state.additionalUserTweets).map((k) =>
    parseInt(k)
  )
  const tweetsPerAdditionalUser = config.tweetsPerAdditionalUser
  const totalAdditionalTweets = additionalUsers.length * tweetsPerAdditionalUser
  const mainUserTweetCount =
    config.maxRealPostsForEvaluation - totalAdditionalTweets

  // For main user: remove 1/3 and replace with random tweets
  const mainTweetsToReplace = Math.floor(state.currentMainUserTweets.length / 3)
  const mainTweetsToKeep =
    state.currentMainUserTweets.length - mainTweetsToReplace

  // Keep random selection of current tweets
  const shuffledCurrentMain = shuffleArray(state.currentMainUserTweets)
  const keptMainTweets = shuffledCurrentMain.slice(0, mainTweetsToKeep)

  // Get available unused tweets for main user
  const unusedMainIndices = Array.from(
    { length: state.mainUserTweets.length },
    (_, i) => i
  ).filter((i) => !state.mainUserUsedIndices.has(i))

  // If we don't have enough unused tweets, reset some used ones
  if (unusedMainIndices.length < mainTweetsToReplace) {
    const neededTweets = mainTweetsToReplace - unusedMainIndices.length
    const shuffledUsed = shuffleArray(Array.from(state.mainUserUsedIndices))
    const tweetsToReuse = shuffledUsed.slice(0, neededTweets)
    tweetsToReuse.forEach((i) => state.mainUserUsedIndices.delete(i))
    unusedMainIndices.push(...tweetsToReuse)
  }

  // Select new tweets for main user
  const newMainIndices = shuffleArray(unusedMainIndices).slice(
    0,
    mainTweetsToReplace
  )
  const newMainTweets = newMainIndices.map((i) => state.mainUserTweets[i])
  newMainIndices.forEach((i) => state.mainUserUsedIndices.add(i))

  state.currentMainUserTweets = [...keptMainTweets, ...newMainTweets]

  // For additional users: replace 5 out of 10 tweets
  additionalUsers.forEach((userIndex) => {
    const tweetsToReplace = Math.floor(tweetsPerAdditionalUser / 2) // 5 out of 10
    const tweetsToKeep = tweetsPerAdditionalUser - tweetsToReplace

    // Keep random selection of current tweets
    const shuffledCurrentAdditional = shuffleArray(
      state.currentAdditionalUserTweets[userIndex]
    )
    const keptAdditionalTweets = shuffledCurrentAdditional.slice(
      0,
      tweetsToKeep
    )

    // Get available unused tweets for this additional user
    const unusedAdditionalIndices = Array.from(
      { length: state.additionalUserTweets[userIndex].length },
      (_, i) => i
    ).filter((i) => !state.additionalUserUsedIndices[userIndex].has(i))

    // If we don't have enough unused tweets, reset some used ones
    if (unusedAdditionalIndices.length < tweetsToReplace) {
      const neededTweets = tweetsToReplace - unusedAdditionalIndices.length
      const shuffledUsed = shuffleArray(
        Array.from(state.additionalUserUsedIndices[userIndex])
      )
      const tweetsToReuse = shuffledUsed.slice(0, neededTweets)
      tweetsToReuse.forEach((i) =>
        state.additionalUserUsedIndices[userIndex].delete(i)
      )
      unusedAdditionalIndices.push(...tweetsToReuse)
    }

    // Select new tweets for this additional user
    const newAdditionalIndices = shuffleArray(unusedAdditionalIndices).slice(
      0,
      tweetsToReplace
    )
    const newAdditionalTweets = newAdditionalIndices.map(
      (i) => state.additionalUserTweets[userIndex][i]
    )
    newAdditionalIndices.forEach((i) =>
      state.additionalUserUsedIndices[userIndex].add(i)
    )

    state.currentAdditionalUserTweets[userIndex] = [
      ...keptAdditionalTweets,
      ...newAdditionalTweets,
    ]
  })
}

export default async function refineCharacter(
  characterFile: CharacterFile,
  realData: RettiwtScrapeResult[],
  model: LLMProvider,
  maxIterations: number = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
    .defaultMaxIterations,
  config: RefinementConfig = CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
) {
  try {
    console.log(
      `Starting character training with ${model}, up to ${maxIterations} iterations, and a cutoff score of ${config.earlyStoppingScore}`
    )

    // Apply redundancy detection to initial character file
    let currentCharacterFile = await detectAndRemoveRedundancy(
      characterFile,
      embeddingCache,
      config
    )

    const mainUser = realData[0]

    // Initialize tweet selection state for rotation
    const tweetSelection = initializeTweetSelection(realData, config)

    const iterations: TrainingIteration[] = []
    let previousScore = 0

    console.log(
      `Training data: ${config.maxRealPostsForEvaluation} total posts from @${mainUser.username} and ${realData.length - 1} additional accounts`
    )

    for (let i = 0; i < maxIterations; i++) {
      console.log(`\n[LOOP START] Starting iteration ${i + 1}/${maxIterations}`)

      // Rotate tweets for this iteration (except for the first iteration)
      if (i > 0) {
        console.log(`🔄 Rotating tweets for iteration ${i + 1}...`)
        rotateTweets(tweetSelection, config)
      }

      // Get current real posts for this iteration
      const realPosts = [
        ...tweetSelection.currentMainUserTweets,
        ...Object.values(tweetSelection.currentAdditionalUserTweets).flat(),
      ]

      console.log(
        `📊 Using ${realPosts.length} real posts (${tweetSelection.currentMainUserTweets.length} from main user, ${realPosts.length - tweetSelection.currentMainUserTweets.length} from additional users)`
      )

      // Generate test posts with current character file
      console.log(
        `Generating ${config.maxGeneratedPostsForEvaluation} test posts...`
      )
      const { data: posts, error: generateError } = await generatePosts(
        currentCharacterFile,
        config.maxGeneratedPostsForEvaluation,
        model,
        mainUser.twitterName,
        mainUser.username
      )

      if (generateError || !posts) {
        console.error(
          `[ERROR] Failed to generate test posts in iteration ${i + 1}: ${generateError}`
        )
        break
      }

      const generatedPosts = posts.map((post) => post.post)

      // Evaluate current performance
      console.log(`Evaluating authenticity...`)
      const metrics = (await evaluateAuthenticity(
        generatedPosts,
        realPosts,
        mainUser.twitterName,
        model
      )) as TrainingMetrics

      // Calculate additional tracking metrics with parallel processing
      try {
        // const { bertScore, cosineSimilarity, semanticDiversity } =
        //   await calculateAdditionalMetrics(
        //     generatedPosts,
        //     realPosts,
        //     embeddingCache,
        //     config
        //   )
        // metrics.bertScore = bertScore
        // metrics.cosineSimilarity = cosineSimilarity
        // metrics.semanticDiversity = semanticDiversity
      } catch (error) {
        console.warn("[WARNING] Failed to calculate tracking metrics:", error)
        // Continue without these metrics - they're optional
      }

      const improvement = metrics.overallScore - previousScore
      const loopLog = `====== Iteration ${i + 1} Scores ======
      Authenticity: ${metrics.authenticityScore.toFixed(1)}/10
      Style Consistency: ${metrics.styleConsistency.toFixed(1)}/10
      Vocabulary Match: ${metrics.vocabularyMatch.toFixed(1)}/10
      Topic Alignment: ${metrics.topicAlignment.toFixed(1)}/10
      Overall Score: ${metrics.overallScore.toFixed(1)}/10
      // BERT F1: ${metrics.bertScore?.f1?.toFixed(3)} (P: ${metrics.bertScore?.precision?.toFixed(3)}, R: ${metrics.bertScore?.recall?.toFixed(3)})
      // Weighted BERT F1: ${metrics.bertScore?.weightedF1?.toFixed(3)}
      // Cosine Similarity: ${metrics.cosineSimilarity?.toFixed(3)}
      // Diversity - Topic: ${metrics.semanticDiversity?.topicDiversity?.toFixed(3)}, Vocab: ${metrics.semanticDiversity?.vocabularyRichness?.toFixed(3)}, Sentiment: ${metrics.semanticDiversity?.sentimentDistribution?.toFixed(3)}

      Improvement: ${improvement > 0 ? "+" : ""}${improvement.toFixed(1)}
      `
      console.log(loopLog)

      // Store iteration data first
      let improvements: string[] = []
      iterations.push({
        iteration: i + 1,
        metrics,
        improvements, // Will be updated if improvements are generated
        generatedSamples: generatedPosts.slice(0, 3), // Store first 3 as samples
      })

      // Generate improvements if not the last iteration
      if (i < maxIterations - 1) {
        console.log(`Generating improvements...`)
        const improvementResult = await generateImprovements(
          currentCharacterFile,
          metrics,
          generatedPosts,
          realPosts,
          mainUser.twitterName,
          model,
          config.maxImprovementRetries
        )

        improvements = improvementResult.improvements

        if (config.testImprovementsBeforeApplying) {
          // Test the improved character file to see if it actually performs better
          console.log(`🧪 Testing improved character file...`)
          const { data: testPosts, error: testError } = await generatePosts(
            improvementResult.updatedCharacterFile,
            config.improvementTestPostCount,
            model,
            mainUser.twitterName,
            mainUser.username
          )

          if (testError || !testPosts) {
            console.error(
              `[ERROR] Failed to generate test posts in iteration ${i + 1}: ${testError}`
            )
            break
          }

          const testPostsStrings = testPosts.map((post) => post.post)

          if (testPostsStrings.length > 0) {
            const testMetrics = await evaluateAuthenticity(
              testPostsStrings,
              realPosts,
              mainUser.twitterName,
              model
            )

            console.log(
              `🧪 Test Score: ${testMetrics.overallScore.toFixed(1)}/10 (Current: ${metrics.overallScore.toFixed(1)}/10)`
            )

            // Only keep improvements if they actually improve performance
            if (testMetrics.overallScore > metrics.overallScore) {
              console.log(
                `✅ Improvement confirmed! Keeping updated character file.`
              )
              currentCharacterFile = await detectAndRemoveRedundancy(
                improvementResult.updatedCharacterFile,
                embeddingCache,
                config
              )

              console.log(`✨ Applied ${improvements.length} improvements:`)
              improvements.forEach((imp, idx) =>
                console.log(`   ${idx + 1}. ${imp}`)
              )
            } else {
              console.log(
                `❌ No improvement detected. Keeping original character file.`
              )
              improvements = [] // Clear improvements since they didn't help
            }
          } else {
            console.log(
              `❌ Failed to generate test posts. Keeping original character file.`
            )
            improvements = []
          }
        } else {
          // Apply improvements without testing (original behavior)
          console.log(
            `✨ Applying ${improvements.length} improvements without testing:`
          )
          currentCharacterFile = await detectAndRemoveRedundancy(
            improvementResult.updatedCharacterFile,
            embeddingCache,
            config
          )
          improvements.forEach((imp, idx) =>
            console.log(`   ${idx + 1}. ${imp}`)
          )
        }

        // Update the stored iteration with actual improvements applied
        iterations[iterations.length - 1].improvements = improvements
      }

      previousScore = metrics.overallScore

      // Early stopping if we achieve high scores
      if (metrics.overallScore >= config.earlyStoppingScore) {
        console.log(
          `🎯 Achieved high score (${metrics.overallScore.toFixed(1)}/10), stopping early`
        )
        break
      }

      // Delay between iterations to avoid rate limiting
      if (i < maxIterations - 1) {
        console.log(`⏳ Waiting before next iteration...`)
        await new Promise((resolve) =>
          setTimeout(resolve, config.iterationDelay)
        )
      }
    }

    const finalMetrics = iterations[iterations.length - 1].metrics
    const initialScore = iterations[0]?.metrics.overallScore || 0
    const totalImprovement = finalMetrics.overallScore - initialScore

    console.log(`\n🏁 Training Complete!`)
    console.log(`📊 Final Score: ${finalMetrics.overallScore.toFixed(1)}/10`)
    console.log(
      `📈 Total Improvement: ${totalImprovement > 0 ? "+" : ""}${totalImprovement.toFixed(1)}`
    )
    console.log(`🔄 Iterations: ${iterations.length}`)

    return {
      improvedCharacterFile: currentCharacterFile,
      iterations,
      finalMetrics,
      totalImprovement,
      error: null,
    }
  } catch (error) {
    console.error("❌ Error in trainCharacter:", error)
    return {
      improvedCharacterFile: characterFile,
      iterations: [],
      finalMetrics: {
        authenticityScore: 0,
        styleConsistency: 0,
        vocabularyMatch: 0,
        topicAlignment: 0,
        overallScore: 0,
      },
      totalImprovement: 0,
      error: error instanceof Error ? error.message : "Unknown error",
    }
  }
}
