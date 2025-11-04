import logger from "@squib/logger"

/**
 * Convert Reddit fullname to ID
 * e.g., "t3_abc123" -> "abc123"
 */
export function extractRedditId(fullname: string): string {
  const parts = fullname.split('_')
  return parts.length > 1 ? parts[1] : fullname
}

/**
 * Get Reddit fullname prefix based on type
 */
export function getRedditPrefix(type: 'link' | 'comment' | 'account' | 'subreddit' | 'award' | 'promo'): string {
  const prefixes = {
    'link': 't3',      // Posts/submissions
    'comment': 't1',   // Comments
    'account': 't2',   // User accounts
    'subreddit': 't5', // Subreddits
    'award': 't6',     // Awards
    'promo': 't8',     // Promotional campaigns
  }
  return prefixes[type] || 't3'
}

/**
 * Format karma count for display
 */
export function formatKarma(karma: number): string {
  if (karma >= 1000000) {
    return `${(karma / 1000000).toFixed(1)}M`
  }
  if (karma >= 1000) {
    return `${(karma / 1000).toFixed(1)}k`
  }
  return karma.toString()
}

/**
 * Check if a post is old (> 6 months)
 */
export function isPostArchived(createdUtc: number): boolean {
  const sixMonthsAgo = Date.now() / 1000 - (6 * 30 * 24 * 60 * 60)
  return createdUtc < sixMonthsAgo
}

/**
 * Sanitize Reddit content for display
 */
export function sanitizeRedditContent(content: string): string {
  // Remove Reddit-specific formatting
  return content
    .replace(/^>!|!<$/g, '') // Remove spoiler tags
    .replace(/\^\^/g, '')     // Remove superscript
    .replace(/~~(.+?)~~/g, '$1') // Remove strikethrough
    .trim()
}

/**
 * Extract subreddit name from various formats
 * e.g., "r/programming", "/r/programming", "programming" -> "programming"
 */
export function normalizeSubredditName(name: string): string {
  return name.replace(/^\/?(r\/)?/, '').toLowerCase()
}

/**
 * Check if content contains NSFW indicators
 */
export function containsNSFWIndicators(content: string): boolean {
  const nsfwKeywords = [
    'nsfw', 'nsfl', 'gore', 'explicit', 'adult', 
    '18+', 'mature content', 'trigger warning'
  ]
  const lowerContent = content.toLowerCase()
  return nsfwKeywords.some(keyword => lowerContent.includes(keyword))
}

/**
 * Calculate engagement rate for a post
 */
export function calculateEngagementRate(score: number, numComments: number, subredditSubscribers: number): number {
  if (subredditSubscribers === 0) return 0
  
  // Weight score and comments differently
  const engagement = (score + (numComments * 2))
  const rate = (engagement / subredditSubscribers) * 100
  
  return Math.min(rate, 100) // Cap at 100%
}

/**
 * Determine if a subreddit is small, medium, or large
 */
export function getSubredditSize(subscribers: number): 'small' | 'medium' | 'large' {
  if (subscribers < 10000) return 'small'
  if (subscribers < 100000) return 'medium'
  return 'large'
}

/**
 * Generate a Reddit-friendly timestamp
 */
export function getRedditTimestamp(date: Date = new Date()): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const months = Math.floor(days / 30)
  const years = Math.floor(days / 365)

  if (years > 0) return `${years} year${years > 1 ? 's' : ''} ago`
  if (months > 0) return `${months} month${months > 1 ? 's' : ''} ago`
  if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`
  if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  if (minutes > 0) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`
  return 'just now'
}

/**
 * Check if a user is likely a bot based on username patterns
 */
export function isLikelyBot(username: string): boolean {
  const botPatterns = [
    /bot$/i,
    /^bot/i,
    /_bot_/i,
    /automoderator/i,
    /transcriber/i,
    /remindme/i,
    /auto-?mod/i
  ]
  
  return botPatterns.some(pattern => pattern.test(username))
}

/**
 * Parse Reddit flair text
 */
export function parseFlairText(flairText: string | null): { text: string, emoji: string[] } {
  if (!flairText) return { text: '', emoji: [] }
  
  // Extract emojis (Reddit uses :emoji_name: format)
  const emojiRegex = /:([a-zA-Z0-9_]+):/g
  const emoji: string[] = []
  let match
  
  while ((match = emojiRegex.exec(flairText)) !== null) {
    emoji.push(match[1])
  }
  
  // Remove emoji codes from text
  const text = flairText.replace(emojiRegex, '').trim()
  
  return { text, emoji }
}