import { Tweet } from "rettiwt-api"

const CHARACTER_BUILD_CONFIG = {
  TWEET_FILTER_MODEL: "anthropic" as LLMProvider,
  CHARACTER_FILE_GEN_MODEL: "anthropic" as LLMProvider,
  POST_GEN_MODEL: "anthropic" as LLMProvider,
  REFINEMENT_MODEL: "anthropic" as LLMProvider,

  REFINEMENT_CONFIG: {
    // Sample sizes
    maxGeneratedPostsForEvaluation: 8,
    maxRealPostsForEvaluation: 80,
    tweetsPerAdditionalUser: 10,
    maxGeneratedPostsForBERT: 8,
    maxRealPostsForBERT: 15,
    maxGeneratedPostsForCosine: 10,
    maxRealPostsForCosine: 20,

    // API limits
    embeddingBatchSize: 100,
    maxTokensForEmbedding: 1000,
    parallelMetricCalculation: true,

    // Training
    defaultMaxIterations: 3,
    earlyStoppingScore: 9,
    iterationDelay: 2000,
    maxImprovementRetries: 2,
    testImprovementsBeforeApplying: true, // Test improvements before applying them
    improvementTestPostCount: 5, // Number of posts to generate for testing improvements

    // Diversity
    enableSemanticDiversity: true,
    diversityTopicThreshold: 0.7,
    diversityVocabularyThreshold: 0.6,

    // Validation
    enableRedundancyDetection: true,
    redundancySimilarityThreshold: 0.85,
    minCharacterFileCompleteness: {
      bio: 3,
      lore: 5,
      knowledge: 10,
      postExamples: 8,
      topics: 10,
      adjectives: 15,
      styleAll: 5,
      stylePost: 5,
    },

    // BERT
    useSentenceTransformers: false, // Together.ai doesn't support sentence-transformers models
    bertWeightImportantTokens: true,
    importantTokenTypes: ["NOUN", "VERB", "ADJ", "ADV"],
  },
}

export default CHARACTER_BUILD_CONFIG

// types below
export type LLMProvider = "together" | "anthropic" | "openai"

export type RettiwtScrapeResult = {
  tweets: Tweet[]
  cursors: string[]
  contentStrings: string[]
  topContentStrings: string[]
  username: string
  authorId: string
  twitterName: string
  bio: string
}

export type CharacterFile = {
  system: string // the system prompt for the character
  bio: string[] // the users background
  lore: string[] // the users backstory and lore
  knowledge: string[] // things that the user knows about
  messageExamples: {
    user: string
    content: { text: string }
  }[][] // examples of a conversation the user has had
  postExamples: string[] // examples of posts the user has made
  topics: string[] // topics the user is interested in or likes to talk about
  style: {
    all: string[] // the users overall style of writing
    chat: string[] // the users style of writing when in a conversation
    post: string[] // the users style of writing when posting
  }
  adjectives: string[] // adjectives that describe the user and their writing
}

export type RefinementConfig = typeof CHARACTER_BUILD_CONFIG.REFINEMENT_CONFIG
