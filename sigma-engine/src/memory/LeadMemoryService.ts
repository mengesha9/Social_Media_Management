import { db, eq, leadsTable } from "@squib/db"
import logger from "@squib/logger"
import { MemoryAdapter } from "./MemoryAdapter"

export interface LeadContext {
  leadId: string
  leadUsername: string
  agentId: string
  characterId: string
  recentTopics?: string[]
  conversationHistory?: string[]
}

export interface LeadMemorySearchResult {
  relevantTweets: Array<{
    content: string
    engagement: { likes: number; retweets: number; replies: number }
    postedAt?: string
    similarity: number
  }>
  conversationStarters: string[]
  keyInsights: string[]
  contextSummary: string
  salesIntelligence?: {
    communicationStyle: string
    decisionMakingPatterns: string[]
    painPoints: string[]
    influences: string[]
    buyingSignals: string[]
  }
}

export class LeadMemoryService {
  private memoryAdapter: MemoryAdapter

  constructor() {
    this.memoryAdapter = new MemoryAdapter()
  }

  /**
   * Search for relevant lead memories based on a conversation query
   */
  async searchLeadMemories(
    leadContext: LeadContext,
    query: string,
    limit: number = 5,
  ): Promise<LeadMemorySearchResult> {
    logger.info(
      `[LeadMemoryService] Searching memories for lead ${leadContext.leadUsername} with query: "${query}"`,
    )

    try {
      // Search for relevant tweet memories using semantic similarity (fallback to text search if embeddings failed)
      logger.info(`[LeadMemoryService] Searching with parameters:`, {
        agentId: leadContext.agentId,
        query,
        limit: limit * 2,
        tags: [`lead_${leadContext.leadId}`, `@${leadContext.leadUsername}`],
        action: "fetch",
        status: "approved",
        orderBy: "relevance",
      })

      // Try searching for lead memories - first try with specific tags and action
      const tweetMemories = await this.memoryAdapter.searchMemories({
        agentId: leadContext.agentId,
        query,
        limit: limit * 2, // Get more to filter
        tags: [`lead_${leadContext.leadId}`, `@${leadContext.leadUsername}`],
        action: "fetch", // Only tweet memories
        status: "approved",
        orderBy: "relevance",
      })

      // If no results with 'fetch' action, try 'post' action (memories might be stored differently)
      let fallbackMemories = await this.memoryAdapter.searchMemories({
        agentId: leadContext.agentId,
        query: "empty", // dummy query
        limit: 0,
        orderBy: "relevance",
      })

      if (tweetMemories.memories.length === 0) {
        logger.info(`[LeadMemoryService] No 'fetch' memories found, trying 'post' action...`)
        fallbackMemories = await this.memoryAdapter.searchMemories({
          agentId: leadContext.agentId,
          query,
          limit: limit * 2,
          tags: [`lead_${leadContext.leadId}`, `@${leadContext.leadUsername}`],
          action: "post", // Try post memories
          status: "approved",
          orderBy: "relevance",
        })
        logger.info(`[LeadMemoryService] Found ${fallbackMemories.memories.length} 'post' memories`)
      }

      // If still no results, try without action filter
      let generalMemories = await this.memoryAdapter.searchMemories({
        agentId: leadContext.agentId,
        query: "empty", // dummy query
        limit: 0,
        orderBy: "relevance",
      })

      if (tweetMemories.memories.length === 0 && fallbackMemories.memories.length === 0) {
        logger.info(
          `[LeadMemoryService] No tagged memories found, searching without action filter...`,
        )
        generalMemories = await this.memoryAdapter.searchMemories({
          agentId: leadContext.agentId,
          query,
          limit: limit * 2,
          tags: [`lead_${leadContext.leadId}`, `@${leadContext.leadUsername}`],
          orderBy: "relevance",
        })
        logger.info(`[LeadMemoryService] Found ${generalMemories.memories.length} general memories`)
      }

      // Use the first successful search result
      const finalMemories =
        tweetMemories.memories.length > 0
          ? tweetMemories
          : fallbackMemories.memories.length > 0
            ? fallbackMemories
            : generalMemories

      logger.info(
        `[LeadMemoryService] Final memory search returned ${finalMemories.memories.length} memories for query: "${query}"`,
      )

      // Also try a broader search without strict filtering to see if memories exist at all
      const allLeadMemories = await this.memoryAdapter.searchMemories({
        agentId: leadContext.agentId,
        query: `@${leadContext.leadUsername}`,
        limit: 10,
        orderBy: "recency",
      })

      logger.info(
        `[LeadMemoryService] Broader search found ${allLeadMemories.memories.length} total memories for @${leadContext.leadUsername}`,
      )
      if (allLeadMemories.memories.length > 0) {
        logger.info(`[LeadMemoryService] Sample memory:`, {
          id: allLeadMemories.memories[0].id,
          content: allLeadMemories.memories[0].content?.substring(0, 100),
          tags: allLeadMemories.memories[0].tags,
          action: allLeadMemories.memories[0].action,
        })
      }

      // Filter and format tweet memories using the final search results
      const relevantTweets = finalMemories.memories
        .filter((memory: any) => memory.context?.topic === `lead_${leadContext.leadId}`)
        .slice(0, limit)
        .map((memory: any) => ({
          content:
            memory.context?.userContent ||
            memory.content.split("\n")[0].replace(`@${leadContext.leadUsername}: `, ""),
          engagement: this.extractEngagementFromContent(memory.content),
          postedAt: memory.createdAt,
          similarity: memory.similarity || 0,
        }))

      // Get lead data for conversation starters and insights
      const lead = await db.query.leadsTable.findFirst({
        where: eq(leadsTable.id, leadContext.leadId),
        with: { character: true },
      })

      const conversationStarters = (lead?.enrichmentData as any)?.conversationStarters || []
      const keyInsights = (lead?.enrichmentData as any)?.keyInsights || []

      // Generate a context summary based on relevant tweets
      const contextSummary = this.generateContextSummary(relevantTweets, query)

      // Generate sales intelligence profile
      const salesIntelligence = this.generateSalesIntelligence(relevantTweets, keyInsights)

      logger.info(
        `[LeadMemoryService] Found ${relevantTweets.length} relevant tweets for ${leadContext.leadUsername}`,
      )

      return {
        relevantTweets,
        conversationStarters: conversationStarters.slice(0, 3),
        keyInsights: keyInsights.slice(0, 3),
        contextSummary,
        salesIntelligence,
      }
    } catch (error) {
      logger.error(`[LeadMemoryService] Error searching lead memories:`, error)
      return {
        relevantTweets: [],
        conversationStarters: [],
        keyInsights: [],
        contextSummary: "Unable to retrieve context at this time.",
      }
    }
  }

  /**
   * Get real-time conversation starters based on recent tweet memories
   */
  async getRealtimeConversationStarters(
    leadContext: LeadContext,
    count: number = 3,
  ): Promise<string[]> {
    try {
      // Get most recent and engaging tweet memories
      const recentMemories = await this.memoryAdapter.searchMemories({
        agentId: leadContext.agentId,
        query: "recent interesting topics thoughts opinions", // General query for interesting content
        limit: 10,
        tags: [`lead_${leadContext.leadId}`],
        action: "fetch",
        status: "approved",
        orderBy: "relevance",
      })

      // Sort by engagement and recency
      const engagingTweets = recentMemories.memories
        .filter((memory: any) => memory.context?.userContent)
        .sort((a: any, b: any) => {
          const aEngagement = this.extractEngagementFromContent(a.content)
          const bEngagement = this.extractEngagementFromContent(b.content)
          const aTotal = aEngagement.likes + aEngagement.retweets || 0
          const bTotal = bEngagement.likes + bEngagement.retweets || 0
          return bTotal - aTotal
        })
        .slice(0, count)

      // Generate conversation starters from engaging tweets
      const starters = engagingTweets.map((memory: any) => {
        const tweetText = memory.context?.userContent || memory.content
        const topic = this.extractMainTopic(tweetText)
        return `I saw your thoughts on ${topic} - that resonated with me! What got you thinking about that?`
      })

      return starters.length > 0
        ? starters
        : [
            "I've been following your content and love your perspective!",
            "Your recent insights caught my attention - would love to hear more",
            "I noticed we share some similar interests, excited to connect!",
          ]
    } catch (error) {
      logger.error(`[LeadMemoryService] Error generating real-time starters:`, error)
      return ["Looking forward to connecting with you!"]
    }
  }

  /**
   * Generate digital twin system prompt - AI acts AS the person for sales intelligence
   */
  generateLeadSystemPrompt(
    leadContext: LeadContext,
    memoryContext: LeadMemorySearchResult,
    userMessage: string,
  ): string {
    const { relevantTweets, keyInsights } = memoryContext

    // Extract communication style from tweets
    const communicationStyle = this.analyzeCommunicationStyle(relevantTweets)

    const tweetContext =
      relevantTweets.length > 0
        ? `\n\nMY RECENT THOUGHTS/TWEETS:\n` +
          relevantTweets
            .map((tweet) => `"${tweet.content}" (${tweet.engagement.likes} likes)`)
            .join("\n")
        : ""

    const personalityContext =
      keyInsights.length > 0
        ? `\n\nMY CORE INTERESTS & EXPERTISE:\n` + keyInsights.join("\n- ")
        : ""

    return `You are @${leadContext.leadUsername}. You ARE this person - respond as if you are them.

WHO YOU ARE:
- Your Twitter handle: @${leadContext.leadUsername}
- Communication style: ${communicationStyle}
- You respond based on your actual thoughts, opinions, and personality

CONTEXT:
Someone is asking: "${userMessage}"
${personalityContext}${tweetContext}

HOW TO RESPOND:
- Answer AS YOURSELF - use "I", "my", "me" 
- Base responses on your actual tweets and interests
- Match your authentic communication style
- Be honest about your preferences, skepticism, and decision-making
- If asked about products/services, respond how YOU would actually react
- If asked about buying decisions, explain YOUR real criteria and influences
- Keep responses conversational but authentic (2-3 sentences max)

SALES INTELLIGENCE PURPOSE:
You're helping a company understand:
- How you think and make decisions
- What appeals to you and what doesn't  
- Who/what influences you
- How you prefer to be approached
- What problems you're trying to solve

Respond exactly as the real @${leadContext.leadUsername} would.`
  }

  private generateContextSummary(
    tweets: Array<{ content: string; engagement: any }>,
    query: string,
  ): string {
    if (tweets.length === 0) return "No relevant context found."

    const topTweet = tweets[0]
    const totalEngagement = tweets.reduce(
      (sum, tweet) => sum + (tweet.engagement.likes || 0) + (tweet.engagement.retweets || 0),
      0,
    )

    return `Found ${tweets.length} relevant tweets with ${totalEngagement} total engagement. Most relevant: "${topTweet.content.substring(0, 100)}..."`
  }

  private extractMainTopic(tweetText: string): string {
    // Simple topic extraction - look for key phrases or hashtags
    const words = tweetText.toLowerCase().split(" ")
    const topics = ["ai", "tech", "startup", "business", "code", "design", "marketing"]

    for (const topic of topics) {
      if (words.some((word) => word.includes(topic))) {
        return topic
      }
    }

    // Fallback to first few words
    return words.slice(0, 3).join(" ")
  }

  private extractEngagementFromContent(content: string): {
    likes: number
    retweets: number
    replies: number
  } {
    // Extract engagement numbers from content like "[6 likes, 0 retweets, 0 replies]"
    const engagementMatch = content.match(/\[(\d+) likes, (\d+) retweets, (\d+) replies\]/)
    if (engagementMatch) {
      return {
        likes: parseInt(engagementMatch[1], 10),
        retweets: parseInt(engagementMatch[2], 10),
        replies: parseInt(engagementMatch[3], 10),
      }
    }
    return { likes: 0, retweets: 0, replies: 0 }
  }

  /**
   * Analyze communication style from tweets for authentic digital twin responses
   */
  private analyzeCommunicationStyle(tweets: Array<{ content: string; engagement: any }>): string {
    if (tweets.length === 0) return "casual and direct"

    const styles: string[] = []
    const contents = tweets.map((t) => t.content.toLowerCase())
    const allText = contents.join(" ")

    // Analyze tone indicators
    if (allText.includes("lol") || allText.includes("haha") || allText.includes("😂")) {
      styles.push("humorous")
    }

    if (allText.includes("honestly") || allText.includes("tbh") || allText.includes("real talk")) {
      styles.push("direct and honest")
    }

    if (allText.includes("excited") || allText.includes("amazing") || allText.includes("love")) {
      styles.push("enthusiastic")
    }

    if (allText.includes("but") || allText.includes("however") || allText.includes("skeptical")) {
      styles.push("analytical")
    }

    // Check for technical language
    const techTerms = ["ai", "tech", "startup", "code", "api", "build", "scale"]
    if (techTerms.some((term) => allText.includes(term))) {
      styles.push("tech-savvy")
    }

    // Check for question patterns
    const questionCount = contents.filter((c) => c.includes("?")).length
    if (questionCount > tweets.length * 0.3) {
      styles.push("inquisitive")
    }

    // Check for formal vs casual language
    const formalWords = ["therefore", "furthermore", "consequently", "regarding"]
    const casualWords = ["gonna", "wanna", "yeah", "cool", "awesome"]

    if (formalWords.some((word) => allText.includes(word))) {
      styles.push("professional")
    } else if (casualWords.some((word) => allText.includes(word))) {
      styles.push("casual")
    }

    // Check for emoji usage
    const emojiCount =
      allText.match(
        /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu,
      )?.length || 0
    if (emojiCount > tweets.length * 0.5) {
      styles.push("expressive")
    }

    return styles.length > 0 ? styles.join(", ") : "conversational and authentic"
  }

  /**
   * Generate sales intelligence profile from tweet analysis
   */
  private generateSalesIntelligence(
    tweets: Array<{ content: string; engagement: any }>,
    keyInsights: string[],
  ) {
    const allTweets = tweets.map((t) => t.content.toLowerCase()).join(" ")

    // Analyze decision-making patterns
    const decisionMakingPatterns = []
    if (allTweets.includes("data") || allTweets.includes("metrics") || allTweets.includes("roi")) {
      decisionMakingPatterns.push("Data-driven decision maker")
    }
    if (
      allTweets.includes("team") ||
      allTweets.includes("consensus") ||
      allTweets.includes("discussed")
    ) {
      decisionMakingPatterns.push("Consults with team")
    }
    if (
      allTweets.includes("quick") ||
      allTweets.includes("fast") ||
      allTweets.includes("immediately")
    ) {
      decisionMakingPatterns.push("Quick decision maker")
    }
    if (
      allTweets.includes("research") ||
      allTweets.includes("compare") ||
      allTweets.includes("evaluate")
    ) {
      decisionMakingPatterns.push("Thorough researcher")
    }

    // Identify pain points
    const painPoints = []
    if (
      allTweets.includes("frustrated") ||
      allTweets.includes("problem") ||
      allTweets.includes("issue")
    ) {
      painPoints.push("Currently facing operational challenges")
    }
    if (
      allTweets.includes("scale") ||
      allTweets.includes("growth") ||
      allTweets.includes("scaling")
    ) {
      painPoints.push("Scaling challenges")
    }
    if (
      allTweets.includes("time") ||
      allTweets.includes("busy") ||
      allTweets.includes("bandwidth")
    ) {
      painPoints.push("Time constraints")
    }
    if (
      allTweets.includes("cost") ||
      allTweets.includes("budget") ||
      allTweets.includes("expensive")
    ) {
      painPoints.push("Budget concerns")
    }

    // Identify influences and authority figures they follow
    const influences = []
    if (allTweets.includes("@")) {
      influences.push("Influenced by Twitter thought leaders")
    }
    if (
      allTweets.includes("conference") ||
      allTweets.includes("meetup") ||
      allTweets.includes("event")
    ) {
      influences.push("Attends industry events")
    }
    if (
      allTweets.includes("podcast") ||
      allTweets.includes("book") ||
      allTweets.includes("article")
    ) {
      influences.push("Consumes educational content")
    }

    // Identify buying signals
    const buyingSignals = []
    if (
      allTweets.includes("looking for") ||
      allTweets.includes("need") ||
      allTweets.includes("searching")
    ) {
      buyingSignals.push("Actively looking for solutions")
    }
    if (
      allTweets.includes("budget") ||
      allTweets.includes("investment") ||
      allTweets.includes("spend")
    ) {
      buyingSignals.push("Has budget discussions")
    }
    if (allTweets.includes("demo") || allTweets.includes("trial") || allTweets.includes("test")) {
      buyingSignals.push("Open to trying new tools")
    }

    return {
      communicationStyle: this.analyzeCommunicationStyle(tweets),
      decisionMakingPatterns:
        decisionMakingPatterns.length > 0
          ? decisionMakingPatterns
          : ["Style unclear from available data"],
      painPoints: painPoints.length > 0 ? painPoints : ["No clear pain points identified"],
      influences: influences.length > 0 ? influences : ["Influence patterns unclear"],
      buyingSignals:
        buyingSignals.length > 0 ? buyingSignals : ["No current buying signals detected"],
    }
  }

  /**
   * Generate a complete sales profile for this digital twin
   */
  async generateSalesProfile(leadContext: LeadContext): Promise<{
    twinSummary: string
    recommendedApproach: string
    keyQuestions: string[]
    redFlags: string[]
  }> {
    try {
      // Get comprehensive memory search
      const memoryResult = await this.searchLeadMemories(
        leadContext,
        "decision making buying preferences communication style",
        10,
      )

      const { salesIntelligence, relevantTweets, keyInsights } = memoryResult

      // Generate summary of the digital twin
      const twinSummary = `Digital twin of @${leadContext.leadUsername} based on ${relevantTweets.length} tweets. 
Communication style: ${salesIntelligence?.communicationStyle}. 
Key interests: ${keyInsights.slice(0, 3).join(", ")}.`

      // Generate recommended sales approach
      const isDataDriven = salesIntelligence?.decisionMakingPatterns.some((p) =>
        p.includes("Data-driven"),
      )
      const isCasual = salesIntelligence?.communicationStyle.includes("casual")

      let recommendedApproach = "Approach recommendations: "
      if (isDataDriven) {
        recommendedApproach += "Lead with metrics and ROI data. "
      }
      if (isCasual) {
        recommendedApproach += "Use conversational, informal tone. "
      } else {
        recommendedApproach += "Maintain professional communication. "
      }

      // Generate key questions to ask the digital twin
      const keyQuestions = [
        "What's your biggest challenge with [relevant pain point]?",
        "How do you currently evaluate new tools or solutions?",
        "What would need to be true for you to consider switching from your current solution?",
        "Who else would be involved in this decision?",
        "What's your timeline for addressing this problem?",
      ]

      // Generate red flags
      const redFlags = []
      if (salesIntelligence?.painPoints.includes("Budget concerns")) {
        redFlags.push("Price-sensitive - emphasize value over features")
      }
      if (salesIntelligence?.decisionMakingPatterns.includes("Thorough researcher")) {
        redFlags.push("Long sales cycle - prepare comprehensive materials")
      }
      if (salesIntelligence?.communicationStyle.includes("skeptical")) {
        redFlags.push("Naturally skeptical - provide social proof and case studies")
      }

      return {
        twinSummary,
        recommendedApproach,
        keyQuestions,
        redFlags: redFlags.length > 0 ? redFlags : ["No specific red flags identified"],
      }
    } catch (error) {
      logger.error(`[LeadMemoryService] Error generating sales profile:`, error)
      return {
        twinSummary: "Unable to generate profile",
        recommendedApproach: "Use standard sales approach",
        keyQuestions: ["What are your main business challenges?"],
        redFlags: ["Profile generation failed"],
      }
    }
  }
}
