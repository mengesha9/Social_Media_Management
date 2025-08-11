import logger from "@squib/logger"
import {
  db,
  eq,
  leadsTable,
  leadEnrichmentJobsTable,
  charactersTable,
  agentsTable,
  memoriesTable,
  actionsTable,
  and,
} from "@squib/db"
import { TwitterScrapingFetchClient, ScrapeResult } from "./twitter-fetch"
import { CharacterFile } from "./client"
import generateTopics from "./generateProperties/topic"
import generateBio from "./generateProperties/bio"
import generateStyle from "./generateProperties/style"
import generateSystem from "./generateProperties/system"
import callLLM from "@squib/llm"
import { z } from "zod"
import { MemoryAdapter } from "../memory/MemoryAdapter"

// Lighter version of CharacterFile for leads
export type LeadCharacterFile = {
  system: string
  bio: string[]
  topics: string[]
  style: {
    all: string[]
    chat: string[]
  }
  conversationStarters: string[]
  insights: string[]
}

export type LeadEnrichmentResult = {
  success: boolean
  leadId: string
  characterId?: string
  error?: string
  enrichmentData?: {
    followerCount: number
    engagementRate: number
    topTopics: string[]
    conversationStarters: string[]
    keyInsights: string[]
  }
}

type ProgressData = {
  label: string
  name: string
  progress: number
  error?: string
}[]

// Conversation starter generation schema
const conversationStarterSchema = z.object({
  starters: z.array(z.string()).describe("Natural conversation starters based on the lead's interests and recent activity"),
  insights: z.array(z.string()).describe("Key insights about the lead that could inform conversations")
})

export class LeadEnrichmentService {
  private twitterScrapingClient: TwitterScrapingFetchClient
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.twitterScrapingClient = new TwitterScrapingFetchClient()
    this.memoryAdapter = new MemoryAdapter()
  }

  async enrichLead(
    twitterUsername: string,
    agentId: string,
    leadSource: "like" | "reply" | "quote" | "mention" | "timeline" = "timeline"
  ): Promise<LeadEnrichmentResult> {
    let leadId: string
    let jobId: string

    try {
      logger.info(`[LeadEnrichmentService] Starting enrichment for @${twitterUsername}`)

      // 1. Check if lead already exists
      const existingLead = await db.query.leadsTable.findFirst({
        where: and(
          eq(leadsTable.agentId, agentId),
          eq(leadsTable.twitterUsername, twitterUsername)
        )
      })

      if (existingLead) {
        if (existingLead.enrichmentStatus === "enriched") {
          logger.info(`[LeadEnrichmentService] Lead @${twitterUsername} already enriched`)
          return {
            success: true,
            leadId: existingLead.id,
            characterId: existingLead.characterId || undefined,
          }
        }
        leadId = existingLead.id
      } else {
        // 2. Create new lead record
        const [newLead] = await db
          .insert(leadsTable)
          .values({
            agentId,
            twitterUsername,
            twitterUserId: "", // Will be filled during scraping
            source: leadSource,
            enrichmentStatus: "pending",
            lastInteractionAt: new Date(),
            lastInteractionType: leadSource,
          })
          .returning({ id: leadsTable.id })

        leadId = newLead.id
      }

      // 3. Create enrichment job
      const [job] = await db
        .insert(leadEnrichmentJobsTable)
        .values({
          leadId,
          status: "enriching",
          progressData: [
            { label: "Scraping Twitter Profile", name: "scraping", progress: 0 },
            { label: "Analyzing Content", name: "analyzing", progress: 0 },
            { label: "Generating Character", name: "generating", progress: 0 },
            { label: "Creating Conversation Starters", name: "starters", progress: 0 },
          ],
        })
        .returning({ id: leadEnrichmentJobsTable.id })

      jobId = job.id

      // 4. Update lead status to enriching
      await db
        .update(leadsTable)
        .set({ enrichmentStatus: "enriching" })
        .where(eq(leadsTable.id, leadId))

      // 5. Initialize Twitter scraping client
      await this.twitterScrapingClient.initialize()
      await this.updateJobProgress(jobId, "scraping", 0.1)

      // 6. Scrape Twitter profile (lighter than full agent - 50% less data)
      const scrapingResults = await this.twitterScrapingClient.scrapeTwitterAccount(
        twitterUsername,
        150, // 50% less than the 400 used for agents
        true,
        async (progress) => {
          await this.updateJobProgress(jobId, "scraping", progress)
        }
      )

      if (!scrapingResults || !scrapingResults.tweets || scrapingResults.tweets.length === 0) {
        throw new Error("No tweets found for user")
      }

      await this.updateJobProgress(jobId, "scraping", 1)
      await this.updateJobProgress(jobId, "analyzing", 0.1)

      // 7. Update lead with Twitter user data
      const firstTweet = scrapingResults.tweets[0]
      await db
        .update(leadsTable)
        .set({
          twitterUserId: firstTweet.authorId,
          profileData: {
            username: twitterUsername,
            userId: firstTweet.authorId,
            bio: scrapingResults.bio,
            sampleTweet: {
              text: firstTweet.fullText,
              likes: firstTweet.likeCount,
              retweets: firstTweet.retweetCount,
              replies: firstTweet.replyCount,
              views: firstTweet.viewCount,
              timestamp: firstTweet.postedAt,
            }
          }
        })
        .where(eq(leadsTable.id, leadId))

      await this.updateJobProgress(jobId, "analyzing", 1)
      await this.updateJobProgress(jobId, "generating", 0.1)

      // 8. Generate authentic lead character file  
      const leadCharacter = await this.generateLeadCharacter([scrapingResults], twitterUsername)
      
      await this.updateJobProgress(jobId, "generating", 0.8)
      await this.updateJobProgress(jobId, "starters", 0.1)

      // 9. Generate authentic conversation starters
      const conversationData = await this.generateConversationStarters(
        leadCharacter,
        scrapingResults
      )

      leadCharacter.conversationStarters = conversationData.starters
      leadCharacter.insights = conversationData.insights

      // 9.1. Extract additional authentic profile data for the sidebar
      const profileAnalysis = await this.extractAuthenticProfile(scrapingResults)

      await this.updateJobProgress(jobId, "starters", 0.8)

      // 9.5. Create memories from scraped tweets for semantic search
      await this.createTweetMemories(scrapingResults, agentId, leadId, twitterUsername)

      // 10. Save character to database
      const [characterRow] = await db
        .insert(charactersTable)
        .values({
          name: `${twitterUsername} (Lead)`,
          system: leadCharacter.system,
          bio: leadCharacter.bio,
          lore: [], // Leads don't need extensive lore
          knowledge: leadCharacter.insights,
          topics: leadCharacter.topics,
          style: {
            all: leadCharacter.style.all,
            chat: leadCharacter.style.chat,
            post: [], // Leads don't need post style
          },
          messageExamples: [], // Will be populated during conversations
          postExamples: [], // Not needed for leads
          adjectives: [], // Not needed for leads
          userId: null, // Lead characters don't belong to users
          agentId: null, // Lead characters are separate from agents
        })
        .returning({ id: charactersTable.id })

      await this.updateJobProgress(jobId, "starters", 1)
      await this.updateJobProgress(jobId, "generating", 1)

      // 11. Update lead with character and enrichment data
      const enrichmentData = {
        followerCount: 0, // Not available in DatabaseTweet, would need separate user lookup
        engagementRate: this.calculateEngagementRate(scrapingResults.tweets),
        topTopics: leadCharacter.topics.slice(0, 8),
        conversationStarters: leadCharacter.conversationStarters,
        keyInsights: leadCharacter.insights,
        tweetCount: scrapingResults.tweets.length,
        // Enhanced authentic profile data for better sidebar display
        authenticProfile: {
          actualBio: profileAnalysis.actualBio,
          actualInterests: profileAnalysis.actualInterests,
          communicationStyle: profileAnalysis.communicationStyle,
          conversationalTones: profileAnalysis.conversationalTones,
          keyProjects: profileAnalysis.keyProjects,
          personalityTraits: profileAnalysis.personalityTraits,
        },
        profileSummary: this.generateProfileSummary(profileAnalysis, scrapingResults),
      }

      await db
        .update(leadsTable)
        .set({
          characterId: characterRow.id,
          enrichmentStatus: "enriched",
          enrichmentData,
          enrichedAt: new Date(),
        })
        .where(eq(leadsTable.id, leadId))

      // 12. Mark job as completed
      await db
        .update(leadEnrichmentJobsTable)
        .set({
          status: "enriched",
          completedAt: new Date(),
        })
        .where(eq(leadEnrichmentJobsTable.id, jobId))

      logger.info(`[LeadEnrichmentService] Successfully enriched lead @${twitterUsername}`)

      return {
        success: true,
        leadId,
        characterId: characterRow.id,
        enrichmentData,
      }

    } catch (error) {
      logger.error(`[LeadEnrichmentService] Failed to enrich lead @${twitterUsername}:`, error)

      // Update lead and job with error status
      if (leadId!) {
        await db
          .update(leadsTable)
          .set({
            enrichmentStatus: "failed",
            enrichmentError: error instanceof Error ? error.message : "Unknown error",
          })
          .where(eq(leadsTable.id, leadId))
      }

      if (jobId!) {
        await db
          .update(leadEnrichmentJobsTable)
          .set({
            status: "failed",
            errorDetails: {
              message: error instanceof Error ? error.message : "Unknown error",
              stack: error instanceof Error ? error.stack : undefined,
            },
            completedAt: new Date(),
          })
          .where(eq(leadEnrichmentJobsTable.id, jobId))
      }

      return {
        success: false,
        leadId: leadId!,
        error: error instanceof Error ? error.message : "Unknown error",
      }
    }
  }

  private async generateLeadCharacter(
    scrapingResults: ScrapeResult[],
    username: string
  ): Promise<LeadCharacterFile> {
    const firstResult = scrapingResults[0]
    if (!firstResult) {
      throw new Error("No scraping results provided")
    }

    // Extract authentic personal details from tweets and bio
    const profileAnalysis = await this.extractAuthenticProfile(firstResult)

    return {
      system: `You are @${username}. You are having authentic conversations as yourself.`,
      bio: [profileAnalysis.actualBio || firstResult.bio || `@${username} - Personal Profile`],
      topics: profileAnalysis.actualInterests,
      style: {
        all: profileAnalysis.communicationStyle,
        chat: profileAnalysis.conversationalTones,
      },
      conversationStarters: [], // Will be filled later
      insights: [], // Will be filled later
    }
  }

  private async extractAuthenticProfile(scrapingResult: ScrapeResult): Promise<{
    actualBio: string
    actualInterests: string[]
    communicationStyle: string[]
    conversationalTones: string[]
    keyProjects: string[]
    personalityTraits: string[]
  }> {
    const recentTweets = scrapingResult.tweets
      .slice(0, 20)
      .map(t => t.fullText)
      .join("\n")

    const bio = scrapingResult.bio || ""

    const profileExtractionSchema = z.object({
      actualBio: z.string().describe("Their actual bio/description as stated, not a generic interpretation"),
      actualInterests: z.array(z.string()).describe("Specific topics they actually discuss - can be ANY industry (e.g., 'sustainable fashion', 'indie music production', 'urban gardening', 'financial planning')"),
      communicationStyle: z.array(z.string()).describe("How they actually write (e.g., 'uses industry jargon', 'casual abbreviations', 'emoji heavy', 'formal tone', 'storytelling approach')"),
      conversationalTones: z.array(z.string()).describe("Their speaking patterns (e.g., 'direct and concise', 'passionate about their field', 'skeptical of trends', 'optimistic', 'analytical')"),
      keyProjects: z.array(z.string()).describe("Specific projects, companies, initiatives, or work they mention - ANY industry"),
      personalityTraits: z.array(z.string()).describe("Personality traits evident from their content")
    })

    const prompt = `Analyze this real person's Twitter profile and extract AUTHENTIC details (not generic interpretations):

THEIR ACTUAL BIO: "${bio}"

THEIR RECENT TWEETS:
${recentTweets}

Extract the person's AUTHENTIC details:

1. Use their EXACT bio text, don't genericize it
2. List SPECIFIC topics they actually discuss - they could be in ANY industry (tech, fashion, finance, healthcare, education, arts, etc.)
3. Note their ACTUAL communication style (how they really write)
4. Identify SPECIFIC projects, companies, tools, brands, or initiatives they mention
5. Keep personality traits based on observable behavior

Be specific and authentic - capture their actual interests regardless of industry.`

    try {
      const response = await callLLM<z.infer<typeof profileExtractionSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        maxTokens: 1000,
        temperature: 0.3, // Lower temperature for more factual extraction
        zodSchema: profileExtractionSchema,
      })

      if (!response) {
        logger.warn("Failed to extract authentic profile, using fallback")
        return {
          actualBio: bio,
          actualInterests: ["General Interests", "Professional Development"],
          communicationStyle: ["Conversational", "Professional"],
          conversationalTones: ["Direct", "Informative"],
          keyProjects: [],
          personalityTraits: ["Engaged", "Thoughtful"]
        }
      }

      logger.info(`[LeadEnrichment] Extracted authentic profile for @${scrapingResult.username}:`, {
        bio: response.actualBio.substring(0, 100),
        interestCount: response.actualInterests.length,
        projectCount: response.keyProjects.length
      })

      return response
    } catch (error) {
      logger.error("Error extracting authentic profile:", error)
      return {
        actualBio: bio,
        actualInterests: ["Professional Interests"],
        communicationStyle: ["Casual"],
        conversationalTones: ["Direct"],
        keyProjects: [],
        personalityTraits: ["Professional"]
      }
    }
  }

  private generateProfileSummary(
    profileAnalysis: {
      actualBio: string
      actualInterests: string[]
      communicationStyle: string[]
      conversationalTones: string[]
      keyProjects: string[]
      personalityTraits: string[]
    },
    scrapingResult: ScrapeResult
  ): string {
    // Create a natural summary from the authentic profile data
    const interests = profileAnalysis.actualInterests.slice(0, 3).join(', ')
    const projects = profileAnalysis.keyProjects.length > 0 
      ? ` Currently involved with ${profileAnalysis.keyProjects.slice(0, 2).join(' and ')}.`
      : ''
    const style = profileAnalysis.personalityTraits.slice(0, 2).join(' and ').toLowerCase()
    
    return `${profileAnalysis.actualBio} Passionate about ${interests}.${projects} Known for being ${style} in their communications.`
  }

  private async generateConversationStarters(
    character: LeadCharacterFile,
    scrapingResults: ScrapeResult
  ): Promise<{ starters: string[]; insights: string[] }> {
    const recentTweets = scrapingResults.tweets
      .slice(0, 15)
      .map(t => `"${t.fullText}" (${t.likeCount || 0} likes, ${t.retweetCount || 0} retweets)`)
      .join("\n")

    const bio = scrapingResults.bio || ""

    const prompt = `Based on this person's ACTUAL Twitter activity, generate authentic conversation starters and insights:

Username: @${scrapingResults.username}
Their Actual Bio: "${bio}"
Topics They Actually Discuss: ${character.topics.slice(0, 8).join(", ")}

Their Recent Tweets (with engagement):
${recentTweets}

Generate SPECIFIC conversation starters based on their ACTUAL content:

1. Reference specific things they've tweeted about (projects, opinions, tools, experiences)
2. Ask about things they're clearly passionate about (based on their tweets)
3. Mention specific details that show you've actually read their content
4. Keep it conversational and genuinely curious (not salesy)

And key insights about:
- Their specific expertise areas (not generic)
- Current projects or interests they're working on
- Their actual communication style and personality
- Specific tools, technologies, or methodologies they use

Be authentic and specific - avoid generic tech industry conversation starters.`

    try {
      const response = await callLLM<z.infer<typeof conversationStarterSchema>>(prompt, {
        apiKey: process.env.ANTHROPIC_API_KEY!,
        provider: "anthropic",
        maxTokens: 1500,
        temperature: 0.7,
        zodSchema: conversationStarterSchema,
      })

      return {
        starters: response?.starters || [
          "I saw your recent thoughts on [topic] - that's an interesting perspective!",
          "Your experience with [field] sounds fascinating. How did you get started?",
        ],
        insights: response?.insights || [
          `Active in ${character.topics.slice(0, 3).join(", ")}`,
          `Engages regularly with their community`,
        ],
      }
    } catch (error) {
      logger.warn(`[LeadEnrichmentService] Failed to generate conversation starters:`, error)
      return {
        starters: [
          "I noticed we have some shared interests - would love to connect!",
          "Your recent posts caught my attention. Great insights!",
        ],
        insights: [
          `Interested in ${character.topics.slice(0, 3).join(", ")}`,
          "Active Twitter user with engaged audience",
        ],
      }
    }
  }

  private calculateEngagementRate(tweets: any[]): number {
    if (tweets.length === 0) return 0

    const totalEngagement = tweets.reduce(
      (sum, tweet) => sum + (tweet.likeCount || 0) + (tweet.retweetCount || 0) + (tweet.replyCount || 0),
      0
    )
    
    // Since we don't have follower count in DatabaseTweet, return raw engagement
    return totalEngagement / tweets.length
  }

  private async updateJobProgress(
    jobId: string,
    stepName: string,
    progress: number,
    error?: string
  ): Promise<void> {
    try {
      const job = await db.query.leadEnrichmentJobsTable.findFirst({
        where: eq(leadEnrichmentJobsTable.id, jobId)
      })

      if (!job || !job.progressData) return

      const updatedProgress = (job.progressData as ProgressData).map(step => {
        if (step.name === stepName) {
          return {
            ...step,
            progress: Math.min(1, Math.max(0, progress)),
            ...(error && { error })
          }
        }
        return step
      })

      await db
        .update(leadEnrichmentJobsTable)
        .set({
          progressData: updatedProgress,
          updatedAt: new Date(),
        })
        .where(eq(leadEnrichmentJobsTable.id, jobId))

    } catch (error) {
      logger.error(`[LeadEnrichmentService] Failed to update progress:`, error)
    }
  }

  // Get enrichment job status
  async getEnrichmentStatus(leadId: string) {
    const job = await db.query.leadEnrichmentJobsTable.findFirst({
      where: eq(leadEnrichmentJobsTable.leadId, leadId),
      orderBy: (table, { desc }) => [desc(table.createdAt)],
    })

    const lead = await db.query.leadsTable.findFirst({
      where: eq(leadsTable.id, leadId),
      with: {
        character: true,
      },
    })

    return {
      lead,
      job,
    }
  }

  // Extract leads from agent's action history
  async extractLeadsFromActions(agentId: string): Promise<{
    username: string;
    userId: string;
    source: "like" | "reply" | "quote";
    lastInteraction: Date;
    profileData: any;
  }[]> {
    // Query both memories AND actions for interactions with target users
    const [memoryInteractions, actionInteractions] = await Promise.all([
      // Check memories table
      db.query.memoriesTable.findMany({
        where: and(
          eq(memoriesTable.agentId, agentId),
          eq(memoriesTable.platform, "twitter"),
        ),
        orderBy: (table, { desc }) => [desc(table.createdAt)],
        limit: 500,
      }),
      // Check actions table (where quotes are stored)
      db.query.actionsTable.findMany({
        where: eq(actionsTable.agentId, agentId),
        orderBy: (table, { desc }) => [desc(table.createdAt)],
        limit: 500,
      }),
    ])

    const userMap = new Map()
    
    // Process memory interactions
    for (const memory of memoryInteractions) {
      if (!memory.targetUserId || !memory.content) continue

      // Parse username from content (format: "@username: content")
      const usernameMatch = memory.content.match(/@(\w+):/)
      if (!usernameMatch) continue

      const username = usernameMatch[1]
      const userId = memory.targetUserId

      if (!userMap.has(userId)) {
        // Map memory actions to valid lead source values
        const sourceMap: Record<string, "like" | "reply" | "quote" | "mention" | "timeline"> = {
          "like": "like",
          "reply": "reply", 
          "quote": "quote",
          "fetch": "timeline", // Map fetch action to timeline
          "mention": "mention"
        }
        
        const leadSource = sourceMap[memory.action] || "timeline"
        
        userMap.set(userId, {
          username,
          userId,
          source: leadSource,
          lastInteraction: memory.createdAt,
          profileData: {
            content: memory.content,
          }
        })
      }
    }

    // Process action interactions (quotes, replies, likes)
    for (const action of actionInteractions) {
      if (!action.data || typeof action.data !== 'object') continue

      const actionData = action.data as any
      
      // Handle different action types
      let username: string | null = null
      let userId: string | null = null
      
      if (action.type === 'quote' && actionData.quote) {
        // Extract from quoted tweet
        username = actionData.quote.username
        userId = actionData.quote.userId || actionData.quote.authorId
      } else if (action.type === 'reply' && actionData.tweet) {
        // Extract from reply target
        username = actionData.tweet.username
        userId = actionData.tweet.userId || actionData.tweet.authorId
      } else if (action.type === 'like' && actionData.tweet) {
        // Extract from liked tweet
        username = actionData.tweet.username
        userId = actionData.tweet.userId || actionData.tweet.authorId
      }

      if (username && userId && !userMap.has(userId)) {
        userMap.set(userId, {
          username: username.replace('@', ''), // Remove @ if present
          userId,
          source: action.type as "like" | "reply" | "quote",
          lastInteraction: action.createdAt,
          profileData: {
            actionData: actionData,
            actionType: action.type,
          }
        })
      }
    }

    logger.info(`[LEADS] Extracted ${userMap.size} unique leads from ${memoryInteractions.length} memories and ${actionInteractions.length} actions for agent ${agentId}`)
    
    return Array.from(userMap.values())
  }

  // Create searchable memories from lead's tweets
  private async createTweetMemories(
    scrapingResults: ScrapeResult, 
    agentId: string, 
    leadId: string, 
    username: string
  ): Promise<void> {
    logger.info(`[LeadEnrichmentService] Creating ${scrapingResults.tweets.length} tweet memories for @${username}`)

    // Process tweets in batches to avoid overwhelming the system
    const batchSize = 10
    const tweets = scrapingResults.tweets
    
    for (let i = 0; i < tweets.length; i += batchSize) {
      const batch = tweets.slice(i, i + batchSize)
      const batchPromises = batch.map(async (tweet) => {
        try {
          // Sanitize tweet content for embedding API
          const sanitizedTweet = this.sanitizeTweetContent(tweet.fullText)
          if (!sanitizedTweet.trim() || sanitizedTweet === "Tweet content could not be processed") {
            logger.warn(`[LeadEnrichmentService] Skipping problematic tweet ${tweet.id}: "${tweet.fullText?.substring(0, 100)}..."`)
            return
          }

          // Create rich content for embedding including engagement metrics
          const content = `@${username}: ${sanitizedTweet}
[${tweet.likeCount || 0} likes, ${tweet.retweetCount || 0} retweets, ${tweet.replyCount || 0} replies]
Posted: ${tweet.postedAt ? new Date(tweet.postedAt).toLocaleDateString() : 'Unknown'}`

          // Log content that will be sent to embedding API for debugging
          logger.debug(`[LeadEnrichmentService] Processing tweet ${tweet.id}: "${sanitizedTweet.substring(0, 50)}..."`)

          // Create tags for categorization
          const tags = [
            "lead_tweet",
            `lead_${leadId}`,
            `@${username}`,
            "twitter"
          ]

          await this.memoryAdapter.createMemory({
            agentId,
            action: "fetch", // Use fetch action to indicate this is external content
            content,
            platform: "twitter",
            platformId: tweet.id,
            targetUserId: tweet.authorId,
            status: "approved", // Lead tweets are automatically approved
            context: {
              userContent: sanitizedTweet,
              characterName: username,
              topic: `lead_${leadId}`,
            },
            tags,
          })
        } catch (error) {
          logger.error(`[LeadEnrichmentService] Failed to create memory for tweet ${tweet.id}:`, error)
        }
      })

      await Promise.all(batchPromises)
      
      // Small delay between batches to be gentle on the system
      if (i + batchSize < tweets.length) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    logger.info(`[LeadEnrichmentService] Completed creating tweet memories for @${username}`)
  }

  /**
   * Sanitize tweet content for embedding API compatibility
   * Main issue was 512 token limit, not character encoding
   */
  private sanitizeTweetContent(tweetText: string): string {
    if (!tweetText) return ""

    const cleaned = tweetText
      // Basic cleanup
      .replace(/\s+/g, ' ')
      .trim()
      // Remove control characters that could cause issues
      .replace(/[\x00-\x1F\x7F-\x9F]/g, '')
      // The embedding service will handle URL/mention replacement and token limits
      // So we just need basic sanitization here
    
    // Return cleaned text or fallback
    return cleaned || "Tweet content could not be processed"
  }
}