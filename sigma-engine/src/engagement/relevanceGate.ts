import logger from "@squib/logger"
import { LinkedinAgentSettings, TwitterAgentSettings } from "@squib/db"
import { FullAgent } from "../types/agent"

type Stance = "support" | "avoid" | "neutral"

export type PersonaRelevanceTheme = {
  name: string
  keywords: string[]
  weight: number
  stance: Stance
}

export type PersonaRelevanceProfile = {
  themes: PersonaRelevanceTheme[]
  allowTerms: string[]
  blockTerms: string[]
  minThemeMatches: number
  minKeywordHits: number
  metadata: {
    agentId: string
    platform: string
    characterName?: string
  }
}

export type CandidateMetadata = {
  platform?: string
  postId?: string
  authorId?: string
  authorHandle?: string
  topic?: string
  source?: string
}

export type RelevanceDecision = {
  allowed: boolean
  reason: string
  matchedThemes: string[]
  matchedKeywords: string[]
  blockedTerms: string[]
  score: number
  thresholds: {
    minThemeMatches: number
    minKeywordHits: number
  }
  metadata?: CandidateMetadata
}

type BuildProfileOptions = {
  platformOverride?: string
  accountHandles?: {
    twitter?: string | null
    linkedin?: string | null
  }
  additionalAllowTerms?: string[]
  additionalBlockTerms?: string[]
}

type EngagementPreferences = {
  allowTopics?: string[]
  allowKeywords?: string[]
  allowPhrases?: string[]
  blockTopics?: string[]
  blockKeywords?: string[]
  blockPhrases?: string[]
  themeOverrides?: Array<{
    name: string
    keywords?: string[]
    stance?: Stance
    weight?: number
  }>
  minThemeMatches?: number
  minKeywordHits?: number
}

const DEFAULT_MIN_THEME_MATCHES = 2
const DEFAULT_MIN_KEYWORD_HITS = 4

export function buildRelevanceProfileFromAgent(
  agent: FullAgent,
  options: BuildProfileOptions = {},
): PersonaRelevanceProfile {
  const character = agent.character
  if (!character) {
    logger.warn("Relevance gate: agent has no character data", {
      agentId: agent.id,
    })
  }

  const themes: PersonaRelevanceTheme[] = []
  const allowTermsSet = new Set<string>()
  const blockTermsSet = new Set<string>()

  const platform = options.platformOverride ?? agent.client ?? "unknown"
  const characterName =
    (character?.name || agent.name || options.accountHandles?.linkedin || options.accountHandles?.twitter) ??
    undefined

  const rawSettings = (agent.settings?.settings ?? {}) as
    | (LinkedinAgentSettings & Record<string, unknown>)
    | (TwitterAgentSettings & Record<string, unknown>)
    | Record<string, unknown>

  const engagementPreferences = extractEngagementPreferences(rawSettings)

  const pushTheme = (name: string, keywords: string[], stance: Stance = "support", weight = 1) => {
    const normalizedName = name?.trim()
    if (!normalizedName) return

    const expandedKeywords = Array.from(
      new Set(
        keywords
          .flatMap((kw) => expandKeyword(kw))
          .filter((kw) => kw.length > 1),
      ),
    )

    if (expandedKeywords.length === 0) {
      expandedKeywords.push(normalizedName.toLowerCase())
    }

    themes.push({
      name: normalizedName,
      keywords: expandedKeywords,
      weight,
      stance,
    })
  }

  character?.topics?.forEach((topic) => {
    pushTheme(topic, [topic])
  })

  const dailyTopics = extractDailyTopics(character?.dailyTopics)
  dailyTopics.forEach((topic) => {
    pushTheme(topic, [topic], "support", 1.1)
  })

  const dailyRules = extractDailyEngagementRules(character?.dailyEngagementRules)
  dailyRules.forEach((rule) => {
    const inferredKeywords = extractKeywordsFromText(rule.guideline)
    pushTheme(rule.topic, [rule.topic, ...inferredKeywords], "support", 1.15)
  })

  character?.knowledge?.forEach((knowledge) => {
    const keywords = extractKeywordsFromText(knowledge)
    if (keywords.length > 0) {
      pushTheme(knowledge, keywords, "support", 0.9)
    }
  })

  character?.bio?.forEach((bioLine) => {
    const keywords = extractKeywordsFromText(bioLine)
    if (keywords.length > 0) {
      pushTheme(bioLine, keywords, "support", 0.8)
    }
  })

  engagementPreferences.themeOverrides?.forEach((override) => {
    const keywords = override.keywords && override.keywords.length > 0 ? override.keywords : [override.name]
    pushTheme(override.name, keywords, override.stance ?? "support", override.weight ?? 1.0)
  })

  addTermsToSet(allowTermsSet, options.additionalAllowTerms)
  addTermsToSet(allowTermsSet, extractAllowTermsFromPreferences(engagementPreferences))
  addTermsToSet(blockTermsSet, options.additionalBlockTerms)
  addTermsToSet(blockTermsSet, extractBlockTermsFromPreferences(engagementPreferences))

  if (options.accountHandles?.twitter) {
    addTermsToSet(allowTermsSet, [
      options.accountHandles.twitter,
      `@${options.accountHandles.twitter}`,
      options.accountHandles.twitter.replace(/^@/, ""),
    ])
    pushTheme(
      `${options.accountHandles.twitter.replace(/^@/, "")} direct mentions`,
      [
        options.accountHandles.twitter,
        `@${options.accountHandles.twitter}`,
        options.accountHandles.twitter.replace(/^@/, ""),
      ],
      "support",
      1.5,
    )
  }

  if (options.accountHandles?.linkedin) {
    addTermsToSet(allowTermsSet, [
      options.accountHandles.linkedin,
      options.accountHandles.linkedin.replace(/^@/, ""),
    ])
    pushTheme(
      `${options.accountHandles.linkedin.replace(/^@/, "")} mentions`,
      [
        options.accountHandles.linkedin,
        options.accountHandles.linkedin.replace(/^@/, ""),
      ],
      "support",
      1.3,
    )
  }

  // Remove duplicates while preserving insertion order for logging clarity
  const dedupedThemes = deduplicateThemes(themes)
  const uniqueThemeNames = new Set(dedupedThemes.map((theme) => theme.name))
  const totalKeywordPool = new Set(
    dedupedThemes.flatMap((theme) => theme.keywords.map((kw) => normalizeTerm(kw))),
  )

  const computedMinThemeMatches =
    engagementPreferences.minThemeMatches ??
    (uniqueThemeNames.size > 1 ? Math.min(2, uniqueThemeNames.size) : DEFAULT_MIN_THEME_MATCHES)

  const computedMinKeywordHits =
    engagementPreferences.minKeywordHits ??
    (totalKeywordPool.size > 4 ? DEFAULT_MIN_KEYWORD_HITS : Math.min(DEFAULT_MIN_KEYWORD_HITS, totalKeywordPool.size || 1))

  return {
    themes: dedupedThemes,
    allowTerms: Array.from(allowTermsSet),
    blockTerms: Array.from(blockTermsSet),
    minThemeMatches: Math.max(1, computedMinThemeMatches),
    minKeywordHits: Math.max(1, computedMinKeywordHits),
    metadata: {
      agentId: agent.id,
      platform,
      characterName,
    },
  }
}

export function evaluateCandidateRelevance({
  text,
  profile,
  metadata,
}: {
  text: string | null | undefined
  profile: PersonaRelevanceProfile
  metadata?: CandidateMetadata
}): RelevanceDecision {
  if (!text || text.trim().length === 0) {
    return {
      allowed: false,
      reason: "Empty content",
      matchedThemes: [],
      matchedKeywords: [],
      blockedTerms: [],
      score: 0,
      thresholds: {
        minThemeMatches: profile.minThemeMatches,
        minKeywordHits: profile.minKeywordHits,
      },
      metadata,
    }
  }

  const normalizedText = normalizeText(text)
  const tokens = tokenize(normalizedText)

  const blockedHits = profile.blockTerms.filter((term) =>
    containsTerm(normalizedText, tokens, term),
  )

  if (blockedHits.length > 0) {
    return {
      allowed: false,
      reason: `Blocked term detected`,
      matchedThemes: [],
      matchedKeywords: [],
      blockedTerms: blockedHits,
      score: 0,
      thresholds: {
        minThemeMatches: profile.minThemeMatches,
        minKeywordHits: profile.minKeywordHits,
      },
      metadata,
    }
  }

  const matchedThemesSet = new Set<string>()
  const matchedKeywordsSet = new Set<string>()
  let score = 0

  profile.themes.forEach((theme) => {
    if (theme.stance === "avoid") {
      const avoidHit = theme.keywords.some((keyword) => containsTerm(normalizedText, tokens, keyword))
      if (avoidHit) {
        matchedThemesSet.add(theme.name)
        matchedKeywordsSet.add(`avoid:${theme.name}`)
        return
      }
      return
    }

    const keywordMatches = theme.keywords.filter((keyword) =>
      containsTerm(normalizedText, tokens, keyword),
    )
    if (keywordMatches.length > 0) {
      matchedThemesSet.add(theme.name)
      keywordMatches.forEach((kw) => matchedKeywordsSet.add(kw))
      score += keywordMatches.length * theme.weight
    }
  })

  const allowTermMatches = profile.allowTerms.filter((term) =>
    containsTerm(normalizedText, tokens, term),
  )
  allowTermMatches.forEach((term) => {
    matchedKeywordsSet.add(term)
    score += 0.5
  })

  const matchedThemes = Array.from(matchedThemesSet)
  const matchedKeywords = Array.from(matchedKeywordsSet)

  const meetsThemeThreshold = matchedThemes.length >= profile.minThemeMatches
  const meetsKeywordThreshold = matchedKeywords.length >= profile.minKeywordHits

  const allowed = meetsThemeThreshold && meetsKeywordThreshold

  const reason = allowed
    ? `Matched themes: ${matchedThemes.join(", ")}`
    : `Insufficient thematic overlap (themes ${matchedThemes.length}/${profile.minThemeMatches}, keywords ${matchedKeywords.length}/${profile.minKeywordHits})`

  return {
    allowed,
    reason,
    matchedThemes,
    matchedKeywords,
    blockedTerms: [],
    score,
    thresholds: {
      minThemeMatches: profile.minThemeMatches,
      minKeywordHits: profile.minKeywordHits,
    },
    metadata,
  }
}

function extractEngagementPreferences(settings: Record<string, unknown>): EngagementPreferences {
  const candidateKeys = [
    "relevancePreferences",
    "engagementPreferences",
    "communityEngagementPreferences",
    "communityEngagementFilters",
    "relevanceFilters",
  ]

  for (const key of candidateKeys) {
    const maybePrefs = settings[key]
    if (maybePrefs && typeof maybePrefs === "object") {
      return maybePrefs as EngagementPreferences
    }
  }

  return {}
}

function extractDailyTopics(dailyTopics: unknown): string[] {
  if (!dailyTopics || typeof dailyTopics !== "object") return []
  const topics = (dailyTopics as { topics?: string[] }).topics
  return Array.isArray(topics) ? topics.filter((topic) => typeof topic === "string") : []
}

function extractDailyEngagementRules(
  rules: unknown,
): Array<{ topic: string; guideline: string }> {
  if (!Array.isArray(rules)) return []
  return rules
    .map((rule) => {
      if (!rule || typeof rule !== "object") return null
      const topic = (rule as { topic?: string }).topic
      const guideline = (rule as { guideline?: string }).guideline
      if (!topic || !guideline) return null
      return { topic, guideline }
    })
    .filter((rule): rule is { topic: string; guideline: string } => Boolean(rule))
}

function expandKeyword(keyword: string | null | undefined): string[] {
  if (!keyword) return []
  const base = keyword.trim()
  if (!base) return []

  const lower = base.toLowerCase()
  const cleaned = lower.replace(/[^\w\s@#]/g, " ")
  const parts = cleaned.split(/\s+/).filter(Boolean)

  const expansions = new Set<string>([lower])
  parts.forEach((part) => expansions.add(part))

  if (parts.length > 1) {
    for (let i = 0; i < parts.length - 1; i += 1) {
      expansions.add(`${parts[i]} ${parts[i + 1]}`)
    }
  }

  return Array.from(expansions)
}

function extractKeywordsFromText(text: string | null | undefined): string[] {
  if (!text) return []
  const normalized = text
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[@#][\w_-]+/g, " ")
    .replace(/[^\w\s]/g, " ")
    .toLowerCase()
  const tokens = normalized.split(/\s+/).filter((token) => token.length > 2)
  return Array.from(new Set(tokens))
}

function addTermsToSet(target: Set<string>, terms?: string[] | null) {
  if (!terms) return
  terms
    .map((term) => term?.trim())
    .filter((term): term is string => Boolean(term))
    .forEach((term) => target.add(term))
}

function extractAllowTermsFromPreferences(preferences: EngagementPreferences): string[] {
  return [
    ...(preferences.allowTopics ?? []),
    ...(preferences.allowKeywords ?? []),
    ...(preferences.allowPhrases ?? []),
  ]
}

function extractBlockTermsFromPreferences(preferences: EngagementPreferences): string[] {
  return [
    ...(preferences.blockTopics ?? []),
    ...(preferences.blockKeywords ?? []),
    ...(preferences.blockPhrases ?? []),
  ]
}

function deduplicateThemes(themes: PersonaRelevanceTheme[]): PersonaRelevanceTheme[] {
  const seen = new Map<string, PersonaRelevanceTheme>()

  themes.forEach((theme) => {
    const key = theme.name.toLowerCase()
    if (!seen.has(key)) {
      seen.set(key, {
        ...theme,
        keywords: Array.from(new Set(theme.keywords)),
      })
      return
    }

    const existing = seen.get(key)!
    const mergedKeywords = Array.from(new Set([...existing.keywords, ...theme.keywords]))
    const mergedWeight = Math.max(existing.weight, theme.weight)
    const mergedStance = existing.stance === "avoid" || theme.stance === "avoid" ? "avoid" : existing.stance

    seen.set(key, {
      name: existing.name,
      keywords: mergedKeywords,
      weight: mergedWeight,
      stance: mergedStance,
    })
  })

  return Array.from(seen.values())
}

function normalizeText(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
}

function normalizeTerm(term: string): string {
  return normalizeText(term.trim())
}

function tokenize(normalizedText: string): Set<string> {
  return new Set(
    normalizedText
      .split(/\s+/)
      .map((token) => token.trim())
      .filter(Boolean),
  )
}

function containsTerm(text: string, tokens: Set<string>, term: string): boolean {
  const normalizedTerm = normalizeTerm(term)
  if (!normalizedTerm) return false

  if (normalizedTerm.includes(" ")) {
    return text.includes(normalizedTerm)
  }

  return tokens.has(normalizedTerm)
}

