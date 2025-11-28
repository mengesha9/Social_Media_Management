const PROMOTIONAL_KEYWORDS = [
  "sale",
  "signup",
  "register",
  "offer",
  "webinar",
  "discount",
  "limited time",
  "buy",
  "launch",
  "download",
]

const EDUCATIONAL_KEYWORDS = [
  "tips",
  "guide",
  "lesson",
  "learn",
  "framework",
  "insight",
  "case study",
  "how to",
  "strategy",
  "research",
]

const COMMUNITY_KEYWORDS = ["thanks", "shoutout", "celebrate", "community", "team", "together"]

const THEMES: Record<string, string[]> = {
  productivity: ["productivity", "workflow", "efficiency", "optimize"],
  leadership: ["leadership", "team", "manager", "culture", "vision"],
  marketing: ["marketing", "brand", "audience", "campaign", "content"],
  technology: ["ai", "machine learning", "data", "automation", "software"],
  growth: ["growth", "scale", "metrics", "revenue", "customers"],
}

export type ActionClassificationResult = {
  postType: string
  intent: string
  contentTheme: string
  confidence: number
  metadata: Record<string, unknown>
}

type ClassificationInput = {
  actionType: string
  client: string
  data: any
}

export function classifyAction(input: ClassificationInput): ActionClassificationResult {
  const normalizedType = normalizeActionType(input.actionType)
  const text = extractPrimaryText(input.data) ?? ""
  const intent = detectIntent(text)
  const contentTheme = detectTheme(text)
  const confidence = text.trim().length > 0 ? 0.82 : 0.5

  return {
    postType: normalizedType,
    intent,
    contentTheme,
    confidence,
    metadata: {
      sampleText: text.slice(0, 280),
      detectedKeywords: detectKeywords(text),
    },
  }
}

function normalizeActionType(actionType: string): string {
  switch (actionType) {
    case "post":
      return "original"
    case "reply":
    case "comment":
      return "reply"
    case "quote":
      return "quote"
    case "repost":
    case "retweet":
      return "repost"
    case "like":
    case "upvote":
    case "downvote":
      return "engagement"
    default:
      return actionType
  }
}

function extractPrimaryText(data: any): string | undefined {
  if (!data) return undefined

  if (typeof data === "string") {
    return data
  }

  if (data.content) {
    if (typeof data.content === "string") {
      return data.content
    }
    if (typeof data.content === "object") {
      if (typeof data.content.text === "string") {
        return data.content.text
      }
      if (Array.isArray(data.content) && data.content.length > 0) {
        const first = data.content[0]
        if (typeof first === "string") return first
        if (typeof first === "object" && typeof first.text === "string") {
          return first.text
        }
      }
    }
  }

  if (Array.isArray(data.variations) && data.variations.length > 0) {
    const variation = data.variations[data.selectedIndex ?? 0] ?? data.variations[0]
    if (variation && typeof variation.content === "string") {
      return variation.content
    }
  }

  if (typeof data.text === "string") {
    return data.text
  }

  if (data.title && typeof data.title === "string") {
    return `${data.title}${data.content ? `: ${data.content}` : ""}`
  }

  if (data.reasoning && typeof data.reasoning === "string") {
    return data.reasoning
  }

  if (data.commentary && typeof data.commentary === "string") {
    return data.commentary
  }

  return undefined
}

function detectIntent(text: string): string {
  if (!text) {
    return "general"
  }

  const normalized = text.toLowerCase()
  if (matchesKeywords(normalized, PROMOTIONAL_KEYWORDS)) {
    return "promotional"
  }

  if (matchesKeywords(normalized, EDUCATIONAL_KEYWORDS)) {
    return "educational"
  }

  if (matchesKeywords(normalized, COMMUNITY_KEYWORDS)) {
    return "community"
  }

  if (normalized.includes("?") || normalized.startsWith("what") || normalized.startsWith("how")) {
    return "conversational"
  }

  return "general"
}

function detectTheme(text: string): string {
  if (!text) return "general"
  const normalized = text.toLowerCase()

  for (const [theme, keywords] of Object.entries(THEMES)) {
    if (matchesKeywords(normalized, keywords)) {
      return theme
    }
  }

  return "general"
}

function matchesKeywords(text: string, keywords: string[]): boolean {
  return keywords.some((keyword) => text.includes(keyword))
}

function detectKeywords(text: string): string[] {
  const normalized = text.toLowerCase()
  const keywords = new Set<string>()
  PROMOTIONAL_KEYWORDS.forEach((kw) => {
    if (normalized.includes(kw)) {
      keywords.add(kw)
    }
  })
  EDUCATIONAL_KEYWORDS.forEach((kw) => {
    if (normalized.includes(kw)) {
      keywords.add(kw)
    }
  })
  COMMUNITY_KEYWORDS.forEach((kw) => {
    if (normalized.includes(kw)) {
      keywords.add(kw)
    }
  })
  Object.values(THEMES).forEach((themeKeywords) => {
    themeKeywords.forEach((kw) => {
      if (normalized.includes(kw)) {
        keywords.add(kw)
      }
    })
  })

  return Array.from(keywords)
}

