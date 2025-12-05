import { logger } from "@squib/logger"

export class PromptLayerClient {
  constructor(
    private baseUrl: string,
    private apiKey: string,
  ) {}

  async trackPrompt(
    requestId: number,
    prompt_name: string,
    prompt_input_variables: any,
    version?: number,
    label?: string,
  ) {
    try {
      const res = await fetch(`${this.baseUrl}/rest/track-prompt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: this.apiKey,
          prompt_name,
          prompt_input_variables,
          request_id: requestId,
          version,
          label,
        }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] track-prompt failed", { status: res.status, text })
      }
    } catch (err) {
      logger.warn("[PromptLayer] track-prompt error", err)
    }
  }

  async trackGroup(requestId: number, group_id: number | string) {
    try {
      const res = await fetch(`${this.baseUrl}/rest/track-group`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: this.apiKey, request_id: requestId, group_id }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] track-group failed", { status: res.status, text })
      }
    } catch (err) {
      logger.warn("[PromptLayer] track-group error", err)
    }
  }

  async trackScore(requestId: number, score: number, name?: string) {
    try {
      const res = await fetch(`${this.baseUrl}/rest/track-score`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: this.apiKey, request_id: requestId, score, name }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] track-score failed", { status: res.status, text })
      }
    } catch (err) {
      logger.warn("[PromptLayer] track-score error", err)
    }
  }

  async getTemplateByLabel(
    identifier: string,
    label: string,
    input_variables?: Record<string, any>,
  ) {
    try {
      const res = await fetch(`https://api.promptlayer.com/prompt-templates/${identifier}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-API-KEY": this.apiKey },
        body: JSON.stringify({ label, input_variables: input_variables || {} }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] get-template-by-label failed", { status: res.status, text })
        return null
      }
      return await res.json()
    } catch (err) {
      logger.warn("[PromptLayer] get-template-by-label error", err)
      return null
    }
  }
}
