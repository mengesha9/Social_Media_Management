const CHARACTER_GEN_CONFIG = {
  llmProvider: "anthropic" as LLMProvider,
  maxTimeout: 120000, // in ms
  maxRetries: 3,

  // finish adding token counting calls under all callLLMWithRetry calls
  countTokens: false,

  feedback: {
    cutoffPassRate: 0.9,
  },

  postGeneration: {
    parallelGenerations: 2,
  },

  initialCharacterFile: {
    delayBetweenGenerations: 2000,
  },

  refinement: {
    maxIterations: 5,
    generatedPostsPerIteration: 5,
    generatedRepliesPerIteration: 5,
    realTweetsPerIteration: 15,
    delayBetweenIterations: 2000,
    ensembleScoring: false, // Use multiple LLMs for scoring (future feature)
    progressiveRefinement: true, // Start with broad changes, then fine-tune
    crossValidation: true, // Use different tweet subsets for scoring vs improvement
  },

  twitterScraper: {
    mainUserTweets: 750,
    otherUserTweets: 250,
    keepCursors: false, // for if we want to try to reverse engineer the cursors
  },

  linkedinScraper: {
    // note that each of these uses 0.5 credits per request.
    includeSkills: true,
    includeCertifications: true,
    includePublications: false,
    includeHonors: false,
    includeVolunteers: false,
    includeProjects: false,
    includePatents: false,
    includeCourses: false,
    includeOrganizations: false,
    includeProfileStatus: false,
    includeCompanyPublicUrl: false,
  },
}

export type LLMProvider = "anthropic" | "openai" | "together"

export default CHARACTER_GEN_CONFIG
