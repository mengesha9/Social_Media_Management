export type TokenUsage = {
  promptTokens: number
  completionTokens: number
  totalTokens: number
  model: string
  provider: string
  estimatedCost?: number
}

export class TokenAnalyzer {
  async trackUsage(_requestId: number, _usage: TokenUsage) {
    // Placeholder: enrich via MetadataManager in future iteration
  }
}



