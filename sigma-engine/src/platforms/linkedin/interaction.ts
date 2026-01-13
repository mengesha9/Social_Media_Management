import {
  actionsTable,
  agentMetricsTable,
  agentUserLogsTable,
  and,
  db,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  LinkedinAgentSettings,
  linkedinAuthorDumpTable,
  LinkedInCredentials,
  linkedinPostDumpTable,
  linkedinPostPoolUsageTable,
  PostVariation,
  sql,
} from "@squib/db"
import { decryptToken } from "@squib/encryption"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { Together } from "together-ai"
import { z } from "zod"
import { SigmaRuntime } from "../../core/SigmaRuntime"
import {
  buildRelevanceProfileFromAgent,
  evaluateCandidateRelevance,
  PersonaRelevanceProfile,
} from "../../engagement/relevanceGate"
import { ANTHROPIC_KEY } from "../../index"
import { MemoryAdapter } from "../../memory/MemoryAdapter"
import { Memory } from "../../memory/types"
import { actionClassificationService } from "../../services/ActionClassificationService"
import { NotificationService } from "../../services/notification-service"
import { FullLinkedinAgent } from "../../types/agent"
import { getActiveDailyTopics } from "../../utils/dailyTopics"
import { buildEnhancedReplyGenerationPromptV3 } from "./replyGenerationPromptV3"
import { sendLinkedInComment, sendLinkedInReaction, sendLinkedInReshare } from "./utils"

type ActionType = "like" | "reply" | "repost"

interface ScoredAction {
  id: string
  type: ActionType
  postId: string
  score: number
  reasoning: string
  content?: string // For comments
  variations?: PostVariation[] // For comment variations
  originalVersion?: PostVariation // For comment original version
  thought?: string // For comment thought process
  priority: number // Higher number = higher priority
  queuedAt: Date
  post: LinkedInPost
  memoryId?: string // ID of the memory storing this action decision
}

interface ActionRateLimits {
  like: { count: number; limit: number; resetAt: Date }
  reply: { count: number; limit: number; resetAt: Date }
  repost: { count: number; limit: number; resetAt: Date }
}

interface LinkedInPost {
  id: string
  postId: string
  content: string
  authorId: string
  authorName: string
  authorTitle: string
  authorUrl?: string
  postedAt: Date
}

// Zod schemas for LLM responses
const topicGenerationSchema = z.object({
  topics: z.array(
    z.object({
      topic: z.string(),
      reasoning: z.string(),
      keywords: z.array(z.string()),
      priority: z.number().min(1).max(10),
    }),
  ),
  overallStrategy: z.string(),
})

const actionScoringSchema = z.object({
  bestAction: z.object({
    type: z.enum(["like", "reply", "repost", "none"]),
    score: z.number().min(0).max(10),
    reasoning: z.string(),
    content: z.string().optional(), // Content for reply if chosen
  }),
  alternativeActions: z
    .array(
      z.object({
        type: z.enum(["like", "reply", "repost"]),
        score: z.number().min(0).max(10),
        reasoning: z.string(),
      }),
    )
    .optional(),
  shouldEngage: z.boolean(),
  engagementAnalysis: z.string(),
  professionalismScore: z.number().min(0).max(10), // LinkedIn-specific professional assessment
})

const replyGenerationSchema = z.object({
  reply: z.string(),
  reasoning: z.string(),
  tone: z.string(),
  professionalLevel: z.enum(["casual", "professional", "executive"]),
})

const replyVariationsSchema = z.object({
  variations: z.array(
    z.object({
      reply: z.string(),
      reasoning: z.string(),
      tone: z.string(),
      style: z.string().optional(),
      objectives: z.array(z.string()).optional(),
      lengthType: z.enum(["shorter", "standard", "longer"]).optional(),
    }),
  ),
})

export class LinkedInInteractionClient {
  private agentData: FullLinkedinAgent
  private settings: LinkedinAgentSettings
  private credentials: LinkedInCredentials
  private memoryAdapter: MemoryAdapter | null = null
  private runtime: SigmaRuntime
  private isRunning: boolean = false
  private processingInterval: NodeJS.Timeout | null = null
  private executionInterval: NodeJS.Timeout | null = null
  private personSub: string = ""
  private togetherClient: Together
  private notificationService: NotificationService

  // Priority queue for actions
  private actionQueue: ScoredAction[] = []

  // Rate limiting tracking
  private rateLimits: ActionRateLimits = {
    like: { count: 0, limit: 0, resetAt: new Date() },
    reply: { count: 0, limit: 0, resetAt: new Date() },
    repost: { count: 0, limit: 0, resetAt: new Date() },
  }

  private readonly PROCESSING_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes - less frequent than Twitter
  private readonly EXECUTION_INTERVAL_MS = 5 * 60 * 1000 // 5 minutes
  private readonly MAX_ACTIONS_PER_PROCESSING = 10 // Conservative for LinkedIn
  private readonly QUEUE_MAX_SIZE = 50

  private readonly ACTION_THRESHOLDS = {
    like: 6, // Higher threshold for LinkedIn reactions
    reply: 7, // Much higher threshold for replies (more personal)
    repost: 8, // Highest threshold for reposts (amplifies to your network)
  }

  constructor(agentData: FullLinkedinAgent, runtime: SigmaRuntime) {
    this.agentData = agentData
    this.settings = agentData.settings.settings
    this.credentials = agentData.credentials.data
    this.runtime = runtime

    // Initialize Together AI client for embeddings
    this.togetherClient = new Together({
      apiKey: process.env.TOGETHER_API_KEY,
    })

    // Initialize notification service
    this.notificationService = new NotificationService()
  }

  async initialize(personSub?: string): Promise<void> {
    try {
      // Set personSub if provided
      if (personSub) {
        this.personSub = personSub
      }

      // Initialize memory system
      this.memoryAdapter = new MemoryAdapter()

      // Initialize rate limits from settings and database
      await this.initializeRateLimits()

      // Load existing action queue from cache
      await this.loadActionQueue()

      logger.info(
        `LinkedInInteractionClient initialized for agent ${this.agentData.id} with processing interval ${this.PROCESSING_INTERVAL_MS / 1000 / 60} minutes`,
      )
    } catch (error) {
      logger.error("Failed to initialize LinkedInInteractionClient:", error)
      throw error
    }
  }

  /**
   * Set the personSub for the interaction client
   */
  setPersonSub(personSub: string): void {
    this.personSub = personSub
  }

  async start(): Promise<void> {
    logger.info("=� LinkedInInteractionClient.start() called")

    if (this.isRunning) {
      logger.warn("LinkedInInteractionClient is already running")
      return
    }

    try {
      this.isRunning = true
      logger.info(
        `Starting LinkedInInteractionClient with ${this.PROCESSING_INTERVAL_MS / 1000 / 60}min processing interval and ${this.EXECUTION_INTERVAL_MS / 1000 / 60}min execution interval...`,
      )

      // Set up periodic processing (discover and score posts)
      this.processingInterval = setInterval(async () => {
        try {
          logger.info("= Processing LinkedIn posts for interactions...")
          await this.processLinkedInPosts()
        } catch (error) {
          logger.error("Error during scheduled LinkedIn post processing:", error)
        }
      }, this.PROCESSING_INTERVAL_MS)

      // Set up periodic action execution
      this.executionInterval = setInterval(async () => {
        try {
          logger.info("� Executing queued LinkedIn actions...")
          await this.executeQueuedActions()
        } catch (error) {
          logger.error("Error during scheduled LinkedIn action execution:", error)
        }
      }, this.EXECUTION_INTERVAL_MS)

      logger.info(" LinkedInInteractionClient started successfully")

      // Trigger initial processing after a short delay
      setTimeout(async () => {
        try {
          logger.info("= Initial processing of LinkedIn posts...")
          await this.processLinkedInPosts()
        } catch (error) {
          logger.error("Error during initial LinkedIn post processing:", error)
        }
      }, 10000) // 10 second delay
    } catch (error) {
      logger.error("Failed to start LinkedInInteractionClient:", error)
      throw error
    }
  }

  async stop(): Promise<void> {
    this.isRunning = false

    if (this.processingInterval) {
      clearInterval(this.processingInterval)
      this.processingInterval = null
    }

    if (this.executionInterval) {
      clearInterval(this.executionInterval)
      this.executionInterval = null
    }

    // Save action queue to cache
    await this.saveActionQueue()

    logger.info("LinkedInInteractionClient stopped")
  }

  private async initializeRateLimits(): Promise<void> {
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
    weekStart.setHours(0, 0, 0, 0)

    const nextWeek = new Date(weekStart)
    nextWeek.setDate(weekStart.getDate() + 7)

    try {
      // Query database for actual action counts this week
      const weeklyActions = await db
        .select({
          type: actionsTable.type,
          count: sql<number>`count(*)::int`,
        })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "linkedin"),
            gte(actionsTable.createdAt, weekStart),
            eq(actionsTable.status, "approved"),
          ),
        )
        .groupBy(actionsTable.type)

      // Convert query results to a map for easy lookup
      const countMap = new Map<string, number>(weeklyActions.map((row) => [row.type, row.count]))

      // Initialize rate limits with actual counts from database
      this.rateLimits = {
        like: {
          count: countMap.get("like") || 0,
          limit: this.settings.maxReactionsPerWeek,
          resetAt: nextWeek,
        },
        reply: {
          count: countMap.get("reply") || 0,
          limit: this.settings.maxRepliesPerWeek,
          resetAt: nextWeek,
        },
        repost: {
          count: countMap.get("repost") || 0,
          limit: Math.floor(this.settings.maxReactionsPerWeek * 0.2), // Much lower limit for reposts
          resetAt: nextWeek,
        },
      }

      logger.info("LinkedIn rate limits initialized from database", {
        agentId: this.agentData.id,
        weekStart: weekStart.toISOString(),
        counts: {
          like: `${this.rateLimits.like.count}/${this.rateLimits.like.limit}`,
          reply: `${this.rateLimits.reply.count}/${this.rateLimits.reply.limit}`,
          repost: `${this.rateLimits.repost.count}/${this.rateLimits.repost.limit}`,
        },
      })
    } catch (error) {
      // If database query fails, fall back to starting at 0 (safe fallback)
      logger.error("Failed to load rate limits from database, starting at 0", {
        agentId: this.agentData.id,
        error: error instanceof Error ? error.message : String(error),
      })

      this.rateLimits = {
        like: {
          count: 0,
          limit: this.settings.maxReactionsPerWeek,
          resetAt: nextWeek,
        },
        reply: {
          count: 0,
          limit: this.settings.maxRepliesPerWeek,
          resetAt: nextWeek,
        },
        repost: {
          count: 0,
          limit: Math.floor(this.settings.maxReactionsPerWeek * 0.2), // Much lower limit for reposts
          resetAt: nextWeek,
        },
      }
    }
  }

  private async processLinkedInPosts(): Promise<void> {
    logger.info("🔄 [LIKE-DEBUG] Starting LinkedIn post processing...")

    if (!this.memoryAdapter) {
      logger.warn("🔄 [LIKE-DEBUG] MemoryAdapter not initialized, cannot process posts")
      return
    }

    // Skip processing if all behaviors are disabled
    if (
      this.settings.reactionBehavior === "disabled" &&
      this.settings.replyBehavior === "disabled"
    ) {
      logger.info(
        "🔄 [LIKE-DEBUG] ❌ All LinkedIn interaction behaviors disabled, skipping processing",
      )
      return
    }

    logger.info("🔄 [LIKE-DEBUG] ✅ Behavior settings check passed", {
      reactionBehavior: this.settings.reactionBehavior,
      replyBehavior: this.settings.replyBehavior,
    })

    try {
      // Step 1: Generate topics of interest based on character
      logger.info("🔄 [LIKE-DEBUG] Step 1: Generating topics of interest...")
      const topics = await this.generateTopicsOfInterest()
      if (!topics || topics.length === 0) {
        logger.warn(
          "🔄 [LIKE-DEBUG] ❌ No topics of interest generated, skipping LinkedIn post processing",
        )
        return
      }

      logger.info(
        `🔄 [LIKE-DEBUG] ✅ Generated ${topics.length} topics of interest for LinkedIn interaction`,
        {
          topics: topics.map((t) => ({ topic: t.topic, priority: t.priority })),
        },
      )

      const relevanceProfile = buildRelevanceProfileFromAgent(this.agentData, {
        platformOverride: "linkedin",
        accountHandles: {
          linkedin: this.credentials?.name ?? null,
        },
      })

      logger.info("🔄 [LIKE-DEBUG] Relevance profile established", {
        minThemeMatches: relevanceProfile.minThemeMatches,
        minKeywordHits: relevanceProfile.minKeywordHits,
        allowTerms: relevanceProfile.allowTerms.slice(0, 10),
        blockTerms: relevanceProfile.blockTerms.slice(0, 10),
      })

      // Step 2: For each topic, find relevant LinkedIn posts
      logger.info("🔄 [LIKE-DEBUG] Step 2: Finding relevant posts for each topic...")
      let totalPostsProcessed = 0
      for (const topic of topics.slice(0, 3)) {
        // Process top 3 topics to avoid overwhelming
        logger.info(`🔄 [LIKE-DEBUG] Processing topic: "${topic.topic}"`)
        if (totalPostsProcessed >= this.MAX_ACTIONS_PER_PROCESSING) {
          logger.info(
            `🔄 [LIKE-DEBUG] Reached max actions per processing (${this.MAX_ACTIONS_PER_PROCESSING}), stopping`,
          )
          break
        }

        const relevantPosts = await this.findRelevantLinkedInPosts(
          topic.topic,
          topic.keywords,
          relevanceProfile,
        )
        logger.info(
          `🔄 [LIKE-DEBUG] Found ${relevantPosts.length} relevant posts for topic: ${topic.topic}`,
        )

        // Step 3: Score actions for each relevant post
        for (const post of relevantPosts.slice(0, 5)) {
          // Top 5 posts per topic - TESTING MODE
          if (totalPostsProcessed >= this.MAX_ACTIONS_PER_PROCESSING) break

          logger.info(
            `🔄 [LIKE-DEBUG] Evaluating post ${post.postId.substring(0, 20)}... from ${post.authorName}`,
          )

          // Skip if we've already processed this post recently
          const existingDecision = await this.getExistingDecision(post.postId)
          if (existingDecision) {
            logger.debug(`Skipping LinkedIn post ${post.postId} - already processed`)
            continue
          }

          await this.processPostForActions(post, topic)
          totalPostsProcessed++
        }
      }

      // Save updated queue
      await this.saveActionQueue()

      logger.info(`=� LinkedIn processing complete: ${totalPostsProcessed} posts processed`)
    } catch (error) {
      logger.error("Failed to process LinkedIn posts:", error)
    }
  }

  private async generateTopicsOfInterest(): Promise<
    Array<{
      topic: string
      reasoning: string
      keywords: string[]
      priority: number
    }>
  > {
    try {
      const character = this.agentData.character
      if (!character) {
        logger.error("No character data available for topic generation")
        return []
      }

      // Get recent memories to avoid repetitive topics
      let recentTopics: string[] = []
      if (this.memoryAdapter) {
        const recentInteractionMemories = await this.memoryAdapter.searchMemories({
          agentId: this.agentData.id,
          action: "interaction",
          platform: "linkedin",
          limit: 10,
          orderBy: "recency",
        })

        recentTopics = recentInteractionMemories.memories
          .map((m) => m.content)
          .filter(Boolean) as string[]
      }

      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const loreText = character.lore?.join(" ") || ""
      const topicsText = character.topics?.join(", ") || ""

      const prompt = `You are ${character.name}, a professional on LinkedIn. Generate topics you would be genuinely interested in engaging with based on your expertise and interests.

<character>
<name>${character.name}</name>
<bio>${bioText}</bio>
<lore>${loreText}</lore>
<topics>${topicsText}</topics>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
</character>

<recent_topics>
Avoid these recently engaged topics: ${recentTopics.length > 0 ? recentTopics.join(", ") : "None"}
</recent_topics>

<task>
Generate 3-5 specific professional topics that would genuinely interest ${character.name} for LinkedIn engagement. 

For each topic:
- Be specific and professional (this is LinkedIn, not Twitter)
- Align with your character's expertise and interests
- Include relevant keywords for semantic search
- Rate priority 1-10 based on relevance to your character
- Provide reasoning for why this topic interests you

Focus on topics that would lead to meaningful professional discussions, not generic content.
</task>`

      const response = await callLLM<z.infer<typeof topicGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 2000,
        temperature: 0.8,
        zodSchema: topicGenerationSchema,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine"],
          metadata: {
            platform: "linkedin",
            operation: "topic-generation",
          },
          userId: this.agentData.userId || this.agentData.id,
        },
      })

      if (!response?.topics) {
        logger.warn("Invalid response from topic generation LLM")
        return []
      }

      // Sort by priority and return
      return response.topics.sort((a, b) => b.priority - a.priority)
    } catch (error) {
      logger.error("Failed to generate topics of interest:", error)
      return []
    }
  }

  private async generateEmbedding(text: string): Promise<number[] | null> {
    try {
      const response = await this.togetherClient.embeddings.create({
        input: text,
        model: "BAAI/bge-large-en-v1.5",
      })

      if (response.data && response.data.length > 0) {
        return response.data[0].embedding
      }

      logger.warn("Empty embedding response from Together AI")
      return null
    } catch (error) {
      logger.error("Failed to generate embedding:", error)
      return null
    }
  }

  private async findRelevantLinkedInPosts(
    topic: string,
    keywords: string[],
    relevanceProfile: PersonaRelevanceProfile,
  ): Promise<LinkedInPost[]> {
    try {
      // Create search queries optimized for how embeddings were stored
      // Posts are embedded with their raw content, so we create a natural content-style query

      const postsWithEmbeddings = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(linkedinPostDumpTable)
        .where(isNotNull(linkedinPostDumpTable.embedding))

      let candidatePosts: Array<{
        id: string
        postId: string
        content: string | null
        postedAt: Date | null
        authorId: string | null
        authorName: string | null
        authorTitle: string | null
        authorUrl: string | null
        similarity?: number | null
        authorSimilarity?: number | null
      }> = []

      if ((postsWithEmbeddings[0]?.count || 0) === 0) {
        logger.warn(
          "⚠️ No posts with embeddings found! Falling back to raw content without vector filtering",
        )
        candidatePosts = await db
          .select({
            id: linkedinPostDumpTable.id,
            postId: linkedinPostDumpTable.postId,
            content: linkedinPostDumpTable.content,
            postedAt: linkedinPostDumpTable.postedAt,
            authorId: linkedinPostDumpTable.authorId,
            authorName: linkedinAuthorDumpTable.name,
            authorTitle: linkedinAuthorDumpTable.title,
            authorUrl: linkedinAuthorDumpTable.authorURL,
          })
          .from(linkedinPostDumpTable)
          .innerJoin(
            linkedinAuthorDumpTable,
            eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id),
          )
          .leftJoin(
            linkedinPostPoolUsageTable,
            and(
              eq(linkedinPostDumpTable.id, linkedinPostPoolUsageTable.postId),
              eq(linkedinPostPoolUsageTable.agentId, this.agentData.id),
            ),
          )
          .where(isNull(linkedinPostPoolUsageTable.id))
          .orderBy(desc(linkedinPostDumpTable.postedAt))
          .limit(10)
      } else {
        const postSearchQuery = `${topic}. ${keywords.join(". ")}. Professional insights and discussion about ${topic}.`
        logger.info(`🔍 Searching LinkedIn posts with query: "${postSearchQuery}"`)

        const postQueryEmbedding = await this.generateEmbedding(postSearchQuery)

        if (!postQueryEmbedding) {
          logger.warn("Failed to generate embedding for search query, using text search fallback")
          candidatePosts = await db
            .select({
              id: linkedinPostDumpTable.id,
              postId: linkedinPostDumpTable.postId,
              content: linkedinPostDumpTable.content,
              postedAt: linkedinPostDumpTable.postedAt,
              authorId: linkedinPostDumpTable.authorId,
              authorName: linkedinAuthorDumpTable.name,
              authorTitle: linkedinAuthorDumpTable.title,
              authorUrl: linkedinAuthorDumpTable.authorURL,
            })
            .from(linkedinPostDumpTable)
            .innerJoin(
              linkedinAuthorDumpTable,
              eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id),
            )
            .leftJoin(
              linkedinPostPoolUsageTable,
              and(
                eq(linkedinPostDumpTable.id, linkedinPostPoolUsageTable.postId),
                eq(linkedinPostPoolUsageTable.agentId, this.agentData.id),
              ),
            )
            .where(
              and(
                isNull(linkedinPostPoolUsageTable.id),
                sql`LOWER(${linkedinPostDumpTable.content}) LIKE ${`%${keywords[0]?.toLowerCase() || topic.toLowerCase()}%`}`,
              ),
            )
            .orderBy(desc(linkedinPostDumpTable.postedAt))
            .limit(10)
        } else {
          const character = this.agentData.character
          const characterExpertise = character?.topics?.join(", ") || ""
          const authorSearchQuery = `Professional with expertise in ${topic}. Experience in ${keywords.join(", ")}. ${
            characterExpertise ? `Related to ${characterExpertise}` : ""
          }`

          const authorQueryEmbedding = await this.generateEmbedding(authorSearchQuery)

          // Use semantic similarity search with embeddings

          const similarityThreshold = 0.3

          logger.info(`🎯 Using similarity threshold: ${similarityThreshold}`)

          candidatePosts = await db
            .select({
              id: linkedinPostDumpTable.id,
              postId: linkedinPostDumpTable.postId,
              content: linkedinPostDumpTable.content,
              postedAt: linkedinPostDumpTable.postedAt,
              authorId: linkedinPostDumpTable.authorId,
              authorName: linkedinAuthorDumpTable.name,
              authorTitle: linkedinAuthorDumpTable.title,
              authorUrl: linkedinAuthorDumpTable.authorURL,
              similarity:
                sql<number>`1 - (${linkedinPostDumpTable.embedding} <=> ${JSON.stringify(postQueryEmbedding)})`.as(
                  "similarity",
                ),
              authorSimilarity: authorQueryEmbedding
                ? sql<number>`1 - (${linkedinAuthorDumpTable.embedding} <=> ${JSON.stringify(authorQueryEmbedding)})`.as(
                    "author_similarity",
                  )
                : sql<number>`0`.as("author_similarity"),
            })
            .from(linkedinPostDumpTable)
            .innerJoin(
              linkedinAuthorDumpTable,
              eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id),
            )
            .leftJoin(
              linkedinPostPoolUsageTable,
              and(
                eq(linkedinPostDumpTable.id, linkedinPostPoolUsageTable.postId),
                eq(linkedinPostPoolUsageTable.agentId, this.agentData.id),
              ),
            )
            .where(
              and(
                isNull(linkedinPostPoolUsageTable.id),
                isNotNull(linkedinPostDumpTable.embedding),
                sql`(1 - (${linkedinPostDumpTable.embedding} <=> ${JSON.stringify(postQueryEmbedding)})) > ${similarityThreshold}`,
              ),
            )
            .orderBy(
              authorQueryEmbedding
                ? sql`(
                    (1 - (${linkedinPostDumpTable.embedding} <=> ${JSON.stringify(postQueryEmbedding)})) * 0.7 + 
                    COALESCE((1 - (${linkedinAuthorDumpTable.embedding} <=> ${JSON.stringify(authorQueryEmbedding)})), 0) * 0.3
                  ) DESC, ${linkedinPostDumpTable.postedAt} DESC`
                : sql`(1 - (${linkedinPostDumpTable.embedding} <=> ${JSON.stringify(postQueryEmbedding)})) DESC, ${linkedinPostDumpTable.postedAt} DESC`,
            )
            .limit(30)

          logger.info(`📊 Similarity search returned ${candidatePosts.length} posts from database`)

          if (candidatePosts.length > 0) {
            logger.info(
              `🎯 Top 5 similarity scores: ${candidatePosts
                .slice(0, 5)
                .map(
                  (p) =>
                    `[${p.postId ? `${p.postId.substring(0, 8)}...` : "unknown"}] content:${(
                      p.similarity || 0
                    ).toFixed(3)} author:${(p.authorSimilarity || 0).toFixed(3)}`,
                )
                .join(", ")}`,
            )
          }
        }
      }

      if (candidatePosts.length === 0) {
        logger.warn("❌ No LinkedIn posts fetched for relevance evaluation")
        return []
      }

      const rejectionSummary: Record<string, number> = {}
      const gatedPosts = candidatePosts
        .map((post) => {
          const evaluation = evaluateCandidateRelevance({
            text: post.content ?? "",
            profile: relevanceProfile,
            metadata: {
              platform: "linkedin",
              postId: post.postId ?? undefined,
              topic,
              source: "linkedin-post-dump",
            },
          })

          const snippet = (post.content || "").slice(0, 160).replace(/\s+/g, " ").trim()

          if (!evaluation.allowed) {
            rejectionSummary[evaluation.reason] = (rejectionSummary[evaluation.reason] || 0) + 1
            logger.debug("🔍 [RelevanceGate][LinkedIn] Rejected candidate post", {
              postId: post.postId,
              reason: evaluation.reason,
              matchedThemes: evaluation.matchedThemes,
              blockedTerms: evaluation.blockedTerms,
              snippet,
            })
            return null
          }

          logger.debug("🟢 [RelevanceGate][LinkedIn] Post accepted by relevance gate", {
            postId: post.postId,
            matchedThemes: evaluation.matchedThemes,
            matchedKeywords: evaluation.matchedKeywords,
            snippet,
          })

          return { post, evaluation }
        })
        .filter(
          (
            entry,
          ): entry is {
            post: (typeof candidatePosts)[number]
            evaluation: ReturnType<typeof evaluateCandidateRelevance>
          } => entry !== null,
        )

      logger.info("✅ LinkedIn relevance gate results", {
        totalCandidates: candidatePosts.length,
        accepted: gatedPosts.length,
        thresholds: {
          minThemes: relevanceProfile.minThemeMatches,
          minKeywords: relevanceProfile.minKeywordHits,
        },
        rejectionSummary,
      })

      const sanitizedPosts = gatedPosts.filter(({ post }) => {
        if (!post.id || !post.postId || !post.content) {
          logger.debug(
            "⚠️ [RelevanceGate][LinkedIn] Skipping accepted post missing required fields",
            {
              postId: post.postId,
              hasContent: Boolean(post.content),
              hasAuthor: Boolean(post.authorId),
            },
          )
          return false
        }
        return true
      })

      const linkedInPosts: LinkedInPost[] = sanitizedPosts.slice(0, 15).map(({ post }) => ({
        id: post.id,
        postId: post.postId,
        content: post.content ?? "",
        authorId: post.authorId ?? "",
        authorName: post.authorName ?? "",
        authorTitle: post.authorTitle ?? "",
        authorUrl: post.authorUrl || undefined,
        postedAt: post.postedAt ? new Date(post.postedAt) : new Date(),
      }))

      logger.info(
        `✅ Final result: ${linkedInPosts.length} LinkedIn posts passed deterministic relevance gate`,
      )

      return linkedInPosts
    } catch (error) {
      logger.error(`❌ Failed to find relevant LinkedIn posts for topic ${topic}:`, error)

      //  fallback - try to get ANY unused posts from pool
      try {
        logger.warn("🚨 Error in main search, attempting emergency fallback to pool...")
        const emergencyPosts = await db
          .select({
            id: linkedinPostDumpTable.id,
            postId: linkedinPostDumpTable.postId,
            content: linkedinPostDumpTable.content,
            postedAt: linkedinPostDumpTable.postedAt,
            authorId: linkedinPostDumpTable.authorId,
            authorName: linkedinAuthorDumpTable.name,
            authorTitle: linkedinAuthorDumpTable.title,
            authorUrl: linkedinAuthorDumpTable.authorURL,
          })
          .from(linkedinPostDumpTable)
          .innerJoin(
            linkedinAuthorDumpTable,
            eq(linkedinPostDumpTable.authorId, linkedinAuthorDumpTable.id),
          )
          .leftJoin(
            linkedinPostPoolUsageTable,
            and(
              eq(linkedinPostDumpTable.id, linkedinPostPoolUsageTable.postId),
              eq(linkedinPostPoolUsageTable.agentId, this.agentData.id),
            ),
          )
          .where(isNull(linkedinPostPoolUsageTable.id))
          .orderBy(desc(linkedinPostDumpTable.postedAt))
          .limit(10)

        logger.info(`🚑 Emergency fallback found ${emergencyPosts.length} posts`)

        const gatedFallback = emergencyPosts
          .map((post) => {
            const evaluation = evaluateCandidateRelevance({
              text: post.content ?? "",
              profile: relevanceProfile,
              metadata: {
                platform: "linkedin",
                postId: post.postId ?? undefined,
                topic,
                source: "linkedin-post-dump-fallback",
              },
            })

            if (!evaluation.allowed) {
              logger.debug("🔍 [RelevanceGate][LinkedIn] Rejecting fallback post", {
                postId: post.postId,
                reason: evaluation.reason,
              })
              return null
            }

            return post
          })
          .filter((post): post is (typeof emergencyPosts)[number] => post !== null)

        if (gatedFallback.length === 0) {
          logger.warn("❌ Emergency fallback returned no posts after relevance filtering")
          return []
        }

        return gatedFallback
          .filter((post) => post.id && post.postId && post.content)
          .map((post) => ({
            id: post.id,
            postId: post.postId,
            content: post.content ?? "",
            authorId: post.authorId ?? "",
            authorName: post.authorName ?? "",
            authorTitle: post.authorTitle ?? "",
            authorUrl: post.authorUrl || undefined,
            postedAt: post.postedAt ? new Date(post.postedAt) : new Date(),
          }))
      } catch (fallbackError) {
        logger.error("💀 Emergency fallback also failed:", fallbackError)
        return []
      }
    }
  }

  private async processPostForActions(
    post: LinkedInPost,
    topicContext: { topic: string; reasoning: string; keywords: string[] },
  ): Promise<void> {
    try {
      const character = this.agentData.character
      if (!character) {
        logger.error("No character data available for action processing")
        return
      }

      // Get relevant context for this type of interaction
      const contextResult = await this.getRelevantContext(post, topicContext)

      // Score potential actions using LLM with LinkedIn-specific considerations
      logger.info(`🔄 [LIKE-DEBUG] 🤖 Asking LLM to score actions for post...`)
      const actionScores = await this.scoreActionsForLinkedInPost(
        post,
        character,
        contextResult.memories,
        contextResult.structuredContext,
        topicContext,
      )

      logger.info(`🔄 [LIKE-DEBUG] 🎯 LLM scoring result:`, {
        shouldEngage: actionScores.shouldEngage,
        bestAction: actionScores.bestAction.type,
        score: actionScores.bestAction.score,
        reasoning: actionScores.bestAction.reasoning.substring(0, 100) + "...",
        professionalismScore: actionScores.professionalismScore,
      })

      if (!actionScores.shouldEngage) {
        logger.info(`🔄 [LIKE-DEBUG] ❌ AI decided not to engage with LinkedIn post ${post.postId}`)
        await this.storeDecision(post.postId, "none", 0, "AI decided not to engage")
        await this.markPostAsUsed(post.id, "skipped")
        return
      }

      const bestAction = actionScores.bestAction
      if (bestAction.type === "none") {
        logger.info(`🔄 [LIKE-DEBUG] ❌ Best action is 'none' - skipping post`)
        await this.storeDecision(post.postId, "none", bestAction.score, bestAction.reasoning)
        await this.markPostAsUsed(post.id, "skipped")
        return
      }

      // Check if action meets threshold and rate limits
      const threshold = this.ACTION_THRESHOLDS[bestAction.type as ActionType] || 7
      logger.info(
        `🔄 [LIKE-DEBUG] 📊 LinkedIn post ${post.postId} received a score of ${actionScores.bestAction.score} for action type ${actionScores.bestAction.type}. Threshold is ${threshold}.`,
      )
      const canPerformAction = this.canPerformAction(bestAction.type as ActionType)

      if (bestAction.score >= threshold && canPerformAction) {
        logger.info(
          `🔄 [LIKE-DEBUG] ✅ Action PASSED threshold check! Score ${bestAction.score} >= ${threshold}`,
        )
        logger.info(`🔄 [LIKE-DEBUG] ✅ Action PASSED rate limit check! Proceeding to queue...`)

        // Generate content and variations for replies
        let content = bestAction.content
        let variations: PostVariation[] = []
        let originalVersion: PostVariation | undefined = undefined
        let thought = ""

        if (bestAction.type === "reply") {
          logger.info(
            `=☑️ LinkedIn post ${post.postId} passed reply threshold of ${threshold} with a score of ${bestAction.score}. Generating reply...`,
          )
          const replyResult = await this.generateReply(
            post,
            character,
            contextResult.memories,
            topicContext,
          )
          content = replyResult.reply
          variations = replyResult.variations
          originalVersion = replyResult.originalVersion
          thought = replyResult.thought

          logger.info(` Comment generation complete - Content: "${content}"`)
        } else if (bestAction.type === "like") {
          logger.info(`🔄 [LIKE-DEBUG] ❤️ Like action selected! Preparing to queue for approval...`)
        }

        // Store decision and queue action
        logger.info(`🔄 [LIKE-DEBUG] 💾 Storing action decision memory for ${bestAction.type}...`)
        const memoryId = await this.storeActionDecisionMemory({
          id: `${post.postId}_${bestAction.type}_${Date.now()}`,
          type: bestAction.type as ActionType,
          postId: post.postId,
          score: bestAction.score,
          reasoning: bestAction.reasoning,
          content,
          variations,
          originalVersion,
          thought,
          priority: this.calculatePriority(bestAction.score, post),
          queuedAt: new Date(),
          post,
        })

        await this.queueAction({
          id: `${post.postId}_${bestAction.type}_${Date.now()}`,
          type: bestAction.type as ActionType,
          postId: post.postId,
          score: bestAction.score,
          reasoning: bestAction.reasoning,
          content,
          variations,
          originalVersion,
          thought,
          priority: this.calculatePriority(bestAction.score, post),
          queuedAt: new Date(),
          post,
          memoryId: memoryId || undefined,
        })

        logger.info(`🔄 [LIKE-DEBUG] ✅ ${bestAction.type} action queued successfully!`, {
          postId: post.postId,
          score: bestAction.score,
          priority: this.calculatePriority(bestAction.score, post),
          queueLength: this.actionQueue.length,
        })

        await this.storeDecision(
          post.postId,
          bestAction.type,
          bestAction.score,
          bestAction.reasoning,
        )
        await this.markPostAsUsed(post.id, "engaged")
      } else {
        const reason = !canPerformAction
          ? `Rate limit exceeded for ${bestAction.type}`
          : `Score ${bestAction.score} below threshold ${threshold}`

        logger.info(
          `🔄 [LIKE-DEBUG] ❌ SKIPPING ${bestAction.type} for LinkedIn post ${post.postId}: ${reason}`,
        )
        logger.info(`🔄 [LIKE-DEBUG] Details:`, {
          score: bestAction.score,
          threshold,
          canPerformAction,
          actionType: bestAction.type,
        })
        await this.storeDecision(post.postId, bestAction.type, bestAction.score, reason)
        await this.markPostAsUsed(post.id, "skipped")
      }
    } catch (error) {
      logger.error(`Failed to process LinkedIn post ${post.postId} for actions:`, error)
    }
  }

  private async scoreActionsForLinkedInPost(
    post: LinkedInPost,
    character: any,
    contextMemories: Memory[],
    structuredContext?: string[],
    topicContext?: { topic: string; reasoning: string; keywords: string[] },
  ): Promise<z.infer<typeof actionScoringSchema>> {
    try {
      const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio
      const styleText = [...(character.style?.all || []), ...(character.style?.chat || [])].join(
        ", ",
      )

      // Use structured context if available
      const contextSections =
        structuredContext && structuredContext.length > 0
          ? structuredContext.join("\n\n")
          : contextMemories.length > 0
            ? `<basic_context>\nRecent relevant context:\n${contextMemories.map((m) => `- ${m.content}`).join("\n")}\n</basic_context>`
            : `<basic_context>\nNo relevant previous context\n</basic_context>`

      const topicSection = topicContext
        ? `<current_topic>\nYou are currently exploring: ${topicContext.topic}\nReasoning: ${topicContext.reasoning}\nKeywords: ${topicContext.keywords.join(", ")}\n</current_topic>`
        : ""

      const prompt = `You are ${character.name}, evaluating a LinkedIn post for professional engagement.

<character>
<bio>${bioText}</bio>
<style>${styleText}</style>
<topics>${character.topics?.join(", ") || ""}</topics>
<adjectives>${character.adjectives?.join(", ") || ""}</adjectives>
</character>

${topicSection}

<linkedin_post>
Author: ${post.authorName} (${post.authorTitle})
Posted: ${post.postedAt.toISOString()}
Content: "${post.content}"
</linkedin_post>

${contextSections}

<task>
As a LinkedIn professional, evaluate this post for engagement. Consider:
1. Like/React: Professional acknowledgment (score 1-10)
2. Comment: Thoughtful professional response (score 1-10)
3. Repost: Share with your network (score 1-10)
4. None: Skip this post (score 1-10)

LinkedIn engagement should be:
- Professional and thoughtful
- Add value to the conversation
- Align with your expertise
- Build meaningful professional relationships
- Maintain high quality standards

Rate each action's appropriateness and provide reasoning. If comment is best action and scores high enough, include the actual comment content.

IMPORTANT: LinkedIn is professional - higher standards than Twitter. Only engage if you can add genuine value.
</task>`

      const response = await callLLM<z.infer<typeof actionScoringSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 2000,
        temperature: 0.7,
        zodSchema: actionScoringSchema,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine"],
          metadata: {
            platform: "linkedin",
            operation: "action-scoring",
          },
          userId: this.agentData.userId || this.agentData.id,
        },
      })

      if (!response?.bestAction) {
        logger.warn("Invalid response from LinkedIn action scoring LLM")
        return {
          bestAction: { type: "none", score: 0, reasoning: "Failed to analyze" },
          shouldEngage: false,
          engagementAnalysis: "Analysis failed",
          professionalismScore: 0,
        }
      }

      return response
    } catch (error) {
      logger.error("Failed to score actions for LinkedIn post:", error)
      return {
        bestAction: { type: "none", score: 0, reasoning: "Error in scoring process" },
        shouldEngage: false,
        engagementAnalysis: "Error in scoring process",
        professionalismScore: 0,
      }
    }
  }

  private async generateReply(
    post: LinkedInPost,
    character: any,
    contextMemories: Memory[],
    topicContext: { topic: string; reasoning: string; keywords: string[] },
  ): Promise<{
    reply: string
    variations: PostVariation[]
    originalVersion: PostVariation
    thought: string
  }> {
    // Use character's reply length constraints with LinkedIn-specific defaults
    // Default to shorter, more concise replies (200-600 chars), capping at 1000 max
    const charMinLength = character.replyLengthConstraints?.min || 100 // Minimum 100 chars for substance
    const charMaxLength = Math.min(character.replyLengthConstraints?.max || 600, 1000) // Cap at 1000 chars

    // Add variation by randomizing target length within constraints
    // This creates natural variation in reply lengths
    const lengthVariation = (charMaxLength - charMinLength) * 0.3 // 30% variation
    const targetMaxLength = Math.floor(charMaxLength - Math.random() * lengthVariation)

    const minLength = charMinLength
    const maxLength = Math.max(targetMaxLength, charMinLength + 50) // Ensure at least 50 char range

    logger.info(
      `Using reply length constraints for LinkedIn: min=${minLength}, max=${maxLength} (target: ${targetMaxLength}, character range: ${charMinLength}-${charMaxLength})`,
    )

    // Check for daily topics
    const dailyTopics = getActiveDailyTopics(character.dailyTopics as any)

    // Extract daily engagement rules from character
    let dailyEngagementRules: Array<{ topic: string; guideline: string }> | null = null
    if (character.dailyEngagementRules && Array.isArray(character.dailyEngagementRules)) {
      dailyEngagementRules = character.dailyEngagementRules as Array<{
        topic: string
        guideline: string
      }>
      logger.info(`✅ LINKEDIN COMMENT - Found ${dailyEngagementRules.length} engagement rules`)
      logger.info(
        `📋 LINKEDIN COMMENT - Engagement rules topics: ${dailyEngagementRules.map((r) => r.topic).join(", ")}`,
      )
    } else {
      logger.info(`❌ LINKEDIN COMMENT - No engagement rules found in character data`)
    }

    // Check if this post is related to daily topics
    const isDailyTopicRelated =
      dailyTopics && dailyTopics.length > 0
        ? dailyTopics.some((topic) => post.content.toLowerCase().includes(topic.toLowerCase()))
        : false

    try {
      const prompt = await buildEnhancedReplyGenerationPromptV3({
        character,
        originalPost: post,
        agentData: this.agentData,
        topicContext,
        minLength,
        maxLength,
        isDailyTopicRelated,
        dailyTopics: dailyTopics || undefined,
        dailyEngagementRules,
      })

      const response = await callLLM<z.infer<typeof replyGenerationSchema>>(prompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "large",
        maxTokens: 800,
        temperature: 0.8,
        zodSchema: replyGenerationSchema,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine"],
          metadata: {
            platform: "linkedin",
            operation: "comment-generation",
          },
          userId: this.agentData.userId || this.agentData.id,
        },
      })

      const reply = response?.reply || "Thank you for sharing your insights on this topic."
      const thought = response?.reasoning || "Engaging with this professional content"

      // Validate length - truncate at sentence or word boundary
      let finalReply = reply
      if (reply.length > maxLength) {
        logger.warn(
          `Generated LinkedIn reply too long (${reply.length} chars), truncating to ${maxLength}`,
        )
        // Try to truncate at sentence boundary first
        const truncated = reply.substring(0, maxLength)
        const lastSentenceEnd = Math.max(
          truncated.lastIndexOf(". "),
          truncated.lastIndexOf("! "),
          truncated.lastIndexOf("? "),
        )
        if (lastSentenceEnd > maxLength * 0.6) {
          // Found a sentence boundary in the last 40% of text
          finalReply = reply.substring(0, lastSentenceEnd + 1)
        } else {
          // Fall back to word boundary
          const lastSpace = truncated.lastIndexOf(" ")
          if (lastSpace > maxLength * 0.8) {
            finalReply = reply.substring(0, lastSpace)
          } else {
            finalReply = truncated
          }
        }
      }

      if (reply.length < minLength) {
        logger.warn(`Generated LinkedIn reply too short (${reply.length} chars), using fallback`)
        finalReply =
          "Thank you for sharing your insights on this important topic. I'd be interested to hear more about your experience in this area."
      }

      // Generate variations for LinkedIn replies
      let variations: PostVariation[] = []
      try {
        const variationsPrompt = this.buildReplyVariationsPrompt(
          character,
          finalReply,
          thought,
          post,
          minLength,
          maxLength,
        )

        const variationsResponse = await callLLM<z.infer<typeof replyVariationsSchema>>(
          variationsPrompt,
          {
            apiKey: ANTHROPIC_KEY,
            provider: "anthropic",
            modelSize: "large",
            maxTokens: 4000,
            maxTimeout: 30000,
            temperature: 0.9,
            zodSchema: replyVariationsSchema,
          },
        )

        if (variationsResponse && variationsResponse.variations) {
          variations = variationsResponse.variations.map((v) => ({
            content: v.reply,
            thought: v.reasoning,
            style: v.style || "professional",
            objectives: v.objectives || ["Professional LinkedIn engagement"],
            lengthType: v.lengthType || "standard",
          }))
          logger.info(` Generated ${variations.length} variations for LinkedIn comment`)
        }
      } catch (error) {
        logger.error(
          "Failed to generate LinkedIn comment variations, continuing with original only:",
          error,
        )
      }

      // Create the combined variations array with original as first element
      const allVariations: PostVariation[] = [
        {
          content: finalReply,
          thought: thought,
          style: "original",
          objectives: [
            "Primary LinkedIn reply following character voice and professional guidelines",
          ],
          isOriginal: true,
        },
        ...variations,
      ]

      return {
        reply: finalReply,
        variations: allVariations,
        originalVersion: {
          content: finalReply,
          thought: thought,
          style: "original",
          objectives: [
            "Primary LinkedIn reply following character voice and professional guidelines",
          ],
        },
        thought,
      }
    } catch (error) {
      logger.error("Failed to generate LinkedIn reply:", error)
      return {
        reply: "Thank you for sharing your insights on this topic.",
        variations: [
          {
            content: "Thank you for sharing your insights on this topic.",
            thought: "Error fallback reply",
            style: "original",
            isOriginal: true,
          },
        ],
        originalVersion: {
          content: "Thank you for sharing your insights on this topic.",
          thought: "Error fallback reply",
          style: "original",
          objectives: ["Fallback reply due to generation error"],
        },
        thought: "Error fallback reply",
      }
    }
  }

  private buildReplyVariationsPrompt(
    character: any,
    originalReply: string,
    originalThought: string,
    post: LinkedInPost,
    minLength: number,
    maxLength: number,
  ): string {
    const characterName = character.name
    const bioText = Array.isArray(character.bio) ? character.bio.join(" ") : character.bio

    return `You are ${characterName}. You've just created this professional LinkedIn reply:

<linkedin_post>
Author: ${post.authorName} (${post.authorTitle})
Content: "${post.content}"
</linkedin_post>

<original_reply>
${originalReply}
</original_reply>

<original_thought>
${originalThought}
</original_thought>

Now create 4 different variations of this LinkedIn reply that maintain the same professional message but offer different approaches.

IMPORTANT: Keep all variations CONCISE. Shorter, punchy replies are more engaging than long-winded ones.

Return your response in this exact JSON format:

{
  "variations": [
    {
      "comment": "shorter professional version (${Math.floor(minLength * 0.7)}-${Math.floor(maxLength * 0.5)} chars)",
      "reasoning": "explain why this variation works professionally",
      "tone": "describe the professional tone",
      "style": "concise",
      "objectives": ["be brief", "maintain professional impact"],
      "lengthType": "shorter"
    },
    {
      "comment": "standard variation with different professional wording (${Math.floor(minLength)}-${Math.floor(maxLength * 0.7)} chars)",
      "reasoning": "explain the professional approach",
      "tone": "describe the tone",
      "style": "standard",
      "objectives": ["maintain core message", "different professional phrasing"],
      "lengthType": "standard"
    },
    {
      "comment": "longer detailed professional version (${Math.floor(minLength * 1.2)}-${maxLength} chars max)",
      "reasoning": "explain the professional elaboration",
      "tone": "describe the tone",
      "style": "detailed",
      "objectives": ["provide more professional depth", "expand on expertise"],
      "lengthType": "longer"
    },
    {
      "comment": "alternative professional angle or perspective (${Math.floor(minLength)}-${Math.floor(maxLength * 0.6)} chars)",
      "reasoning": "explain the different professional perspective",
      "tone": "describe the tone", 
      "style": "alternative",
      "objectives": ["different professional angle", "fresh expert perspective"],
      "lengthType": "standard"
    }
  ]
}

<requirements>
- Each variation must maintain ${characterName}'s professional voice and expertise
- Keep all comments professional and LinkedIn-appropriate
- BE CONCISE - aim for the lower end of the suggested length ranges
- Maintain the core message and professional intent
- Ensure each variation adds distinct professional value
- All comments must be within LinkedIn's professional standards
- CRITICAL: Include all required fields: comment, reasoning, tone, style, objectives, lengthType
</requirements>`
  }

  private async getRelevantContext(
    post: LinkedInPost,
    topicContext: { topic: string; reasoning: string; keywords: string[] },
  ): Promise<{
    memories: Memory[]
    structuredContext: string[]
  }> {
    if (!this.memoryAdapter) {
      return { memories: [], structuredContext: [] }
    }

    try {
      // Get memories relevant to this topic and LinkedIn interactions
      const relevantMemories = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        platform: "linkedin",
        limit: 5,
        orderBy: "relevance",
        query: `LinkedIn ${topicContext.topic} professional discussion: ${post.content.substring(0, 100)}`,
      })

      // Create structured context sections
      const contextSections = [
        `<professional_context>
Professional topic of interest: ${topicContext.topic}
Your reasoning for interest: ${topicContext.reasoning}
Related keywords: ${topicContext.keywords.join(", ")}
</professional_context>`,
      ]

      if (relevantMemories.memories.length > 0) {
        contextSections.push(`<previous_linkedin_activity>
${relevantMemories.memories.map((m) => `- ${m.content}`).join("\n")}
</previous_linkedin_activity>`)
      }

      return {
        memories: relevantMemories.memories,
        structuredContext: contextSections,
      }
    } catch (error) {
      logger.error("Failed to get relevant context for LinkedIn interaction:", error)
      return { memories: [], structuredContext: [] }
    }
  }

  private async executeQueuedActions(): Promise<void> {
    logger.info("🔄 [LIKE-DEBUG] 🚀 executeQueuedActions() called")

    if (this.actionQueue.length === 0) {
      logger.info("🔄 [LIKE-DEBUG] No LinkedIn actions queued for execution")
      return
    }

    logger.info(`🔄 [LIKE-DEBUG] 📋 Queue has ${this.actionQueue.length} actions before sorting`)

    // Sort by priority and process highest priority first
    this.actionQueue.sort((a, b) => b.priority - a.priority)

    const actionsToExecute = this.actionQueue.slice(0, 3) // Process up to 3 actions at once
    logger.info(
      `🔄 [LIKE-DEBUG] 🎯 Executing ${actionsToExecute.length} LinkedIn actions from queue`,
      {
        actionTypes: actionsToExecute.map((a) => a.type),
        priorities: actionsToExecute.map((a) => a.priority),
      },
    )

    for (const action of actionsToExecute) {
      try {
        logger.info(`🔄 [LIKE-DEBUG] Processing ${action.type} action from queue...`)

        // Check if behavior is enabled and not auto (LinkedIn doesn't support auto)
        const behaviorSetting = this.getBehaviorSetting(action.type)
        logger.info(`🔄 [LIKE-DEBUG] Behavior setting for ${action.type}: ${behaviorSetting}`)

        if (behaviorSetting === "disabled") {
          logger.info(`🔄 [LIKE-DEBUG] ❌ Skipping ${action.type} action - behavior disabled`)
          this.removeActionFromQueue(action.id)
          continue
        }

        if (behaviorSetting !== "approval") {
          logger.warn(
            `Invalid behavior setting ${behaviorSetting} for LinkedIn ${action.type} - LinkedIn only supports approval mode`,
          )
          this.removeActionFromQueue(action.id)
          continue
        }

        // Check rate limits
        const canPerform = this.canPerformAction(action.type)
        logger.info(`🔄 [LIKE-DEBUG] Rate limit check for ${action.type}: ${canPerform}`)

        if (!canPerform) {
          logger.info(
            `🔄 [LIKE-DEBUG] ⏸️ Rate limit reached for ${action.type}, keeping action in queue`,
          )
          continue
        }

        // Queue action for approval (LinkedIn doesn't support auto execution)
        logger.info(`🔄 [LIKE-DEBUG] 📤 Queueing ${action.type} action for approval in database...`)
        await this.queueActionForApproval(action)
        this.removeActionFromQueue(action.id)

        logger.info(` Queued LinkedIn ${action.type} action for approval: ${action.postId}`)

        // Update rate limit count
        this.rateLimits[action.type].count++
        logger.info(
          `🔄 [LIKE-DEBUG] Updated rate limit count for ${action.type}: ${this.rateLimits[action.type].count}/${this.rateLimits[action.type].limit}`,
        )
      } catch (error) {
        logger.error(`🔄 [LIKE-DEBUG] ❌ Failed to execute LinkedIn ${action.type} action:`, error)
        this.removeActionFromQueue(action.id)
      }
    }

    // Save updated queue
    await this.saveActionQueue()
  }

  private async queueActionForApproval(action: ScoredAction): Promise<void> {
    try {
      // Check if there's already a pending or approved action for this post
      // This prevents duplicate actions from being queued
      const existingAction = await db
        .select({ id: actionsTable.id, status: actionsTable.status })
        .from(actionsTable)
        .where(
          and(
            eq(actionsTable.agentId, this.agentData.id),
            eq(actionsTable.client, "linkedin"),
            eq(actionsTable.type, action.type === "reply" ? "reply" : action.type),
            sql`${actionsTable.data}->>'postId' = ${action.postId}`,
            sql`${actionsTable.status} IN ('pending', 'approved', 'scheduled')`,
          ),
        )
        .limit(1)

      if (existingAction.length > 0) {
        logger.info(
          `[LinkedIn] Skipping duplicate ${action.type} action for post ${action.postId} - already exists with status ${existingAction[0].status}`,
        )
        return
      }

      // Create action data structure similar to Twitter
      const actionData: any = {
        client: "linkedin",
        type: action.type,
        postId: action.postId,
        content: action.content,
        reasoning: action.reasoning,
        post: {
          id: action.post.id,
          postId: action.post.postId,
          content: action.post.content,
          authorName: action.post.authorName,
          authorTitle: action.post.authorTitle,
          authorUrl: action.post.authorUrl,
          postedAt: action.post.postedAt,
        },
      }

      // Add variations for replies
      if (action.type === "reply" && action.variations) {
        actionData.variations = action.variations
        actionData.selectedIndex = 0
        actionData.originalVersion = action.originalVersion
      }

      // Insert into actions table for approval
      const pendingActionResult = await db
        .insert(actionsTable)
        .values({
          agentId: this.agentData.id,
          client: "linkedin",
          type: action.type === "reply" ? "reply" : action.type,
          status: "pending",
          data: actionData,
        })
        .returning()

      await actionClassificationService.classifyAndStore({
        actionId: pendingActionResult[0].id,
        agentId: pendingActionResult[0].agentId,
        client: pendingActionResult[0].client,
        type: pendingActionResult[0].type,
        data: pendingActionResult[0].data,
      })

      // Store memory ID mapping for later use in approval/rejection
      if (action.memoryId) {
        await this.runtime.setCache(
          `action_memory_${pendingActionResult[0].id}`,
          action.memoryId,
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        )
      }

      if (this.notificationService.isEnabled()) {
        await this.notificationService.notifyActionCreated(
          pendingActionResult[0],
          this.agentData.id,
        )
      }

      logger.debug(
        `LinkedIn ${action.type} action queued for approval with ID ${pendingActionResult[0].id}`,
      )
    } catch (error) {
      logger.error(`Failed to queue LinkedIn action for approval:`, error)
      throw error
    }
  }

  private getBehaviorSetting(actionType: ActionType): string {
    switch (actionType) {
      case "like":
        return this.settings.reactionBehavior
      case "reply":
        return this.settings.replyBehavior
      case "repost":
        return this.settings.reactionBehavior // LinkedIn reposts use reaction behavior
      default:
        return "disabled"
    }
  }

  private canPerformAction(actionType: ActionType): boolean {
    const limit = this.rateLimits[actionType]
    if (!limit) return false

    // Check if we need to reset the weekly counter
    const now = new Date()
    if (now >= limit.resetAt) {
      limit.count = 0
      const weekStart = new Date(now)
      weekStart.setDate(now.getDate() - now.getDay()) // Start of current week (Sunday)
      weekStart.setHours(0, 0, 0, 0)

      const nextWeek = new Date(weekStart)
      nextWeek.setDate(weekStart.getDate() + 7) // Next Sunday
      limit.resetAt = nextWeek
    }

    const canPerform = limit.count < limit.limit
    logger.info(
      `-☑️ LinkedIn rate limit check for ${actionType}: ${limit.count}/${limit.limit}. Can perform: ${canPerform}`,
    )
    return canPerform
  }

  private calculatePriority(score: number, post: LinkedInPost): number {
    // Base priority on score
    let priority = score

    // Boost for recent posts (LinkedIn values recency less than Twitter)
    const daysSincePost = (Date.now() - post.postedAt.getTime()) / (1000 * 60 * 60 * 24)
    if (daysSincePost < 1) priority += 1
    else if (daysSincePost < 3) priority += 0.5

    // Boost for posts from people with executive titles
    const executiveTitles = ["CEO", "CTO", "VP", "Director", "President", "Founder"]
    if (
      executiveTitles.some((title) => post.authorTitle.toLowerCase().includes(title.toLowerCase()))
    ) {
      priority += 1
    }

    return Math.min(10, priority) // Cap at 10
  }

  private async queueAction(action: ScoredAction): Promise<void> {
    // Check queue size limit
    if (this.actionQueue.length >= this.QUEUE_MAX_SIZE) {
      // Remove lowest priority action
      this.actionQueue.sort((a, b) => b.priority - a.priority)
      this.actionQueue.pop()
      logger.warn("LinkedIn action queue full, removed lowest priority action")
    }

    this.actionQueue.push(action)
    logger.debug(`Added LinkedIn ${action.type} action to queue: ${action.postId}`)
  }

  private removeActionFromQueue(actionId: string): void {
    const index = this.actionQueue.findIndex((action) => action.id === actionId)
    if (index !== -1) {
      this.actionQueue.splice(index, 1)
    }
  }

  private async storeActionDecisionMemory(action: ScoredAction): Promise<string | null> {
    if (!this.memoryAdapter) return null

    try {
      const memoryId = await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        action: action.type,
        content: action.content || `${action.type} LinkedIn post: "${action.post.content}"`,
        platform: "linkedin",
        context: {
          reasoning: action.reasoning,
          characterName: this.agentData.character?.name,
        },
        platformId: action.postId,
        targetUserId: action.post.authorId,
        status: "pending",
        tags: [
          action.type,
          `score_${Math.round(action.score)}`,
          `priority_${action.priority > 7 ? "high" : action.priority > 4 ? "medium" : "low"}`,
          "linkedin_interaction",
        ],
        generateEmbedding: true,
      })

      logger.debug(
        `Stored LinkedIn action decision memory ${memoryId} for ${action.type} on post ${action.postId}`,
      )
      return memoryId
    } catch (error) {
      logger.error(`Failed to store LinkedIn action decision memory for ${action.type}:`, error)
      return null
    }
  }

  private async getExistingDecision(postId: string): Promise<{ actionType: string } | null> {
    if (!this.memoryAdapter) return null

    try {
      const existingMemories = await this.memoryAdapter.searchMemories({
        agentId: this.agentData.id,
        platform: "linkedin",
        platformId: postId,
        limit: 1,
      })

      return existingMemories.memories.length > 0
        ? { actionType: existingMemories.memories[0].action }
        : null
    } catch (error) {
      logger.error("Failed to check for existing LinkedIn decision:", error)
      return null
    }
  }

  private async storeDecision(
    postId: string,
    actionType: string,
    score: number,
    reasoning: string,
  ): Promise<void> {
    if (!this.memoryAdapter) return

    try {
      await this.memoryAdapter.createMemory({
        agentId: this.agentData.id,
        action: "interaction",
        content: `LinkedIn decision: ${actionType} (score: ${score}) - ${reasoning}`,
        platform: "linkedin",
        platformId: postId,
        status: "executed",
        tags: ["decision", actionType, `score_${Math.round(score)}`],
      })
    } catch (error) {
      logger.error("Failed to store LinkedIn decision:", error)
    }
  }

  /**
   * Mark a post from the pool as used by this agent.
   * This prevents the same post from being shown to this agent again.
   */
  private async markPostAsUsed(postDbId: string, usageType: "engaged" | "skipped"): Promise<void> {
    try {
      await db
        .insert(linkedinPostPoolUsageTable)
        .values({
          postId: postDbId,
          agentId: this.agentData.id,
          usageType,
        })
        .onConflictDoNothing()

      logger.debug(
        `Marked LinkedIn pool post ${postDbId} as ${usageType} for agent ${this.agentData.id}`,
      )
    } catch (error) {
      logger.error("Failed to mark LinkedIn post as used:", error)
    }
  }

  private async loadActionQueue(): Promise<void> {
    try {
      const cacheKey = `linkedin_action_queue_${this.agentData.id}`
      const cachedQueue = await this.runtime.getCache<ScoredAction[]>(cacheKey)

      if (cachedQueue && Array.isArray(cachedQueue)) {
        this.actionQueue = cachedQueue
        logger.debug(`Loaded ${this.actionQueue.length} LinkedIn actions from queue cache`)
      }
    } catch (error) {
      logger.warn("Failed to load LinkedIn action queue from cache:", error)
    }
  }

  private async saveActionQueue(): Promise<void> {
    try {
      const cacheKey = `linkedin_action_queue_${this.agentData.id}`
      // Cache for 24 hours
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      await this.runtime.setCache(cacheKey, this.actionQueue, expiresAt)

      logger.debug(`Saved ${this.actionQueue.length} LinkedIn actions to queue cache`)
    } catch (error) {
      logger.warn("Failed to save LinkedIn action queue to cache:", error)
    }
  }

  private async loadRateLimitCounts(): Promise<void> {
    try {
      // Load current week's metrics to initialize rate limit counts
      const currentMetrics = await db.query.agentMetricsTable.findFirst({
        where: eq(agentMetricsTable.credentialsId, this.agentData.credentialsId!),
        orderBy: [desc(agentMetricsTable.time)],
      })

      if (currentMetrics) {
        // TODO: Add LinkedIn-specific metrics tracking
        // For now, start fresh each week
        logger.debug("LinkedIn rate limits initialized from metrics")
      }
    } catch (error) {
      logger.warn("Failed to load LinkedIn rate limit counts:", error)
    }
  }

  /**
   * Execute a LinkedIn reaction/like action
   */
  async executeReaction(
    postId: string,
    reactionType:
      | "LIKE"
      | "PRAISE"
      | "EMPATHY"
      | "INTEREST"
      | "APPRECIATION"
      | "ENTERTAINMENT" = "LIKE",
  ): Promise<boolean> {
    try {
      if (!this.personSub) {
        throw new Error("personSub not set - cannot execute LinkedIn reactions")
      }

      if (!this.credentials.accessToken) {
        throw new Error("LinkedIn access token not available")
      }

      const decryptedToken = decryptToken(this.credentials.accessToken)
      if (!decryptedToken) {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      const result = await sendLinkedInReaction(
        postId,
        this.personSub,
        decryptedToken,
        reactionType,
      )
      logger.info(`✅ Successfully executed LinkedIn ${reactionType} on post ${postId}`)
      return result
    } catch (error: any) {
      logger.error(`Failed to execute LinkedIn reaction on post ${postId}:`, error)

      // Check for rate limit error
      const isRateLimitError =
        error?.message?.includes("429") ||
        error?.message?.includes("rate limit") ||
        error?.message?.includes("Too Many Requests")

      if (isRateLimitError) {
        try {
          await db.insert(agentUserLogsTable).values({
            agentId: this.agentData.id,
            level: "warn",
            data: {
              message:
                "Your agent has been taking too many actions and will chill out for a bit. Reaction actions are temporarily paused to avoid rate limits.",
              code: 429,
              hasAction: false,
              data: {
                type: "rate_limit",
                platform: "linkedin",
                operation: "reaction",
                timestamp: new Date().toISOString(),
              },
            },
          })
        } catch (logError) {
          logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
        }
      }

      throw error
    }
  }

  /**
   * Execute a LinkedIn comment/reply action
   */
  async executeComment(
    postId: string,
    content: string,
    parentCommentId?: string,
  ): Promise<{ id: string; text: string; createdAt: Date; url?: string }> {
    try {
      if (!this.personSub) {
        throw new Error("personSub not set - cannot execute LinkedIn comments")
      }

      if (!this.credentials.accessToken) {
        throw new Error("LinkedIn access token not available")
      }

      const decryptedToken = decryptToken(this.credentials.accessToken)
      if (!decryptedToken) {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      logger.info(`Sending LinkedIn comment to post ${postId} with content ${content}`)
      const result = await sendLinkedInComment(
        postId,
        content,
        this.personSub,
        decryptedToken,
        parentCommentId,
      )
      logger.info(`✅ Successfully executed LinkedIn comment on post ${postId}`)
      return result
    } catch (error: any) {
      logger.error(`Failed to execute LinkedIn comment on post ${postId}:`, error)

      // Check for rate limit error
      const isRateLimitError =
        error?.message?.includes("429") ||
        error?.message?.includes("rate limit") ||
        error?.message?.includes("Too Many Requests")

      if (isRateLimitError) {
        try {
          await db.insert(agentUserLogsTable).values({
            agentId: this.agentData.id,
            level: "warn",
            data: {
              message:
                "Your agent has been taking too many actions and will chill out for a bit. Comment actions are temporarily paused to avoid rate limits.",
              code: 429,
              hasAction: false,
              data: {
                type: "rate_limit",
                platform: "linkedin",
                operation: "comment",
                timestamp: new Date().toISOString(),
              },
            },
          })
        } catch (logError) {
          logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
        }
      }

      throw error
    }
  }

  /**
   * Execute a LinkedIn reshare/repost action
   */
  async executeReshare(
    postId: string,
    commentary?: string,
  ): Promise<{ id: string; text: string; createdAt: Date; url: string }> {
    try {
      if (!this.personSub) {
        throw new Error("personSub not set - cannot execute LinkedIn reshares")
      }

      if (!this.credentials.accessToken) {
        throw new Error("LinkedIn access token not available")
      }

      const decryptedToken = decryptToken(this.credentials.accessToken)
      if (!decryptedToken) {
        throw new Error("Failed to decrypt LinkedIn access token")
      }

      const result = await sendLinkedInReshare(postId, this.personSub, decryptedToken, commentary)
      logger.info(`✅ Successfully executed LinkedIn reshare of post ${postId}`)
      return result
    } catch (error: any) {
      logger.error(`Failed to execute LinkedIn reshare of post ${postId}:`, error)

      // Check for rate limit error
      const isRateLimitError =
        error?.message?.includes("429") ||
        error?.message?.includes("rate limit") ||
        error?.message?.includes("Too Many Requests")

      if (isRateLimitError) {
        try {
          await db.insert(agentUserLogsTable).values({
            agentId: this.agentData.id,
            level: "warn",
            data: {
              message:
                "Your agent has been taking too many actions and will chill out for a bit. Reshare actions are temporarily paused to avoid rate limits.",
              code: 429,
              hasAction: false,
              data: {
                type: "rate_limit",
                platform: "linkedin",
                operation: "reshare",
                timestamp: new Date().toISOString(),
              },
            },
          })
        } catch (logError) {
          logger.error("Failed to log rate limit error to agentUserLogsTable:", logError)
        }
      }

      throw error
    }
  }

  // Public method to get stats
  getStats(): {
    isRunning: boolean
    queuedActionsCount: number
    rateLimits: ActionRateLimits
  } {
    return {
      isRunning: this.isRunning,
      queuedActionsCount: this.actionQueue.length,
      rateLimits: this.rateLimits,
    }
  }

  /**
   * Generate variations for an existing reply action
   */
  async generateReplyVariations(
    actionId: string,
    existingContent: string,
  ): Promise<{ variations: any[] } | null> {
    try {
      logger.info(`Generating reply variations for LinkedIn action ${actionId}`)

      // Get the existing action to extract LinkedIn post data
      const existingAction = await db.query.actionsTable.findFirst({
        where: eq(actionsTable.id, actionId),
      })

      if (!existingAction) {
        throw new Error(`Action not found: ${actionId}`)
      }

      if (existingAction.type !== "reply") {
        throw new Error(`Action ${actionId} is not a reply`)
      }

      const actionData = existingAction.data as any
      const linkedinPostData = actionData.post || actionData.replyingTo

      if (!linkedinPostData) {
        throw new Error(`No LinkedIn post data found in action ${actionId}`)
      }

      // Get character data
      const character = this.agentData.character
      if (!character) {
        throw new Error("No character data available")
      }

      // Get context memories if available
      let contextMemories: Memory[] = []
      if (this.memoryAdapter) {
        try {
          const contextResult = await this.memoryAdapter.searchMemories({
            agentId: this.agentData.id,
            action: "knowledge",
            limit: 5,
            orderBy: "relevance",
            query: `Reply context for LinkedIn post: ${linkedinPostData.text?.substring(0, 100)}`,
          })
          contextMemories = contextResult.memories
        } catch (error) {
          logger.warn("Failed to get context memories for LinkedIn reply variations:", error)
        }
      }

      // Create topic context from the LinkedIn post
      const postText = linkedinPostData.text || linkedinPostData.content || ""
      const topicContext = {
        topic: postText.substring(0, 100), // Use first 100 chars as topic
        reasoning: "Topic extracted from LinkedIn post for reply generation",
        keywords: postText
          .toLowerCase()
          .split(/\s+/)
          .filter((word: string) => word.length > 4)
          .slice(0, 5), // Extract simple keywords
      }

      // Generate reply with variations using existing method
      const replyResult = await this.generateReply(
        linkedinPostData,
        character,
        contextMemories,
        topicContext,
      )

      logger.info(`Generated reply result:`, {
        variationsCount: replyResult.variations.length,
        reply: replyResult.reply.substring(0, 100),
      })

      // Prepare the new variations array with original as first element
      const newVariations = [
        {
          content: existingContent,
          thought: "Original version",
          style: "original",
          objectives: ["Primary LinkedIn reply following character voice and guidelines"],
          isOriginal: true,
        },
        ...replyResult.variations.slice(1), // Skip the original from generated variations
      ]

      logger.info(`Final variations array has ${newVariations.length} items`)

      // Update the existing action with new variations
      await db
        .update(actionsTable)
        .set({
          data: {
            ...actionData,
            variations: newVariations,
            selectedIndex: 0, // Reset to original
          },
        })
        .where(eq(actionsTable.id, actionId))

      logger.info(
        `✅ Successfully regenerated ${newVariations.length} variations for LinkedIn reply ${actionId}`,
      )

      return {
        variations: newVariations,
      }
    } catch (error) {
      logger.error("Failed to generate LinkedIn reply variations:", error)
      throw error
    }
  }
}
