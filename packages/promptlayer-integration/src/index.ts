import { z } from "zod"
import { logger } from "@squib/logger"
import type { LLMObserver } from "@squib/llm"
import { PromptLayer } from "promptlayer"
import { PromptLayerClient } from "./api/client"

export type Environment = "development" | "staging" | "production"

export type SigmaPromptLayerConfig = {
  apiKey: string
  baseUrl?: string
  defaultTags?: string[]
  environment?: Environment
  orchestrationTracking?: boolean
  tokenTracking?: boolean
  userTracking?: boolean
  costAnalysis?: boolean
  batchSize?: number
  flushInterval?: number
  sensitiveDataPatterns?: RegExp[]
  excludePatterns?: string[]
}

const DEFAULT_BASE_URL = "https://api.promptlayer.com"

type TrackRequestPayload = {
  provider: string
  model: string
  input: unknown
  output: unknown
  request_start_time?: number | string
  request_end_time?: number | string
  tags?: string[]
}

export class SigmaPromptLayer implements LLMObserver {
  private apiKey: string
  private baseUrl: string
  private defaultTags: string[]
  private env: Environment
  private apiClient: PromptLayerClient

  constructor(cfg: SigmaPromptLayerConfig) {
    this.apiKey = cfg.apiKey
    this.baseUrl = (cfg.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, "")
    this.defaultTags = cfg.defaultTags || []
    this.env = cfg.environment || (process.env.NODE_ENV as Environment) || "development"
    this.apiClient = new PromptLayerClient(this.baseUrl, this.apiKey)
  }

  // Convenience runner for A/B by label using PromptLayer.run()
  async runByLabel(args: {
    promptName: string
    label: string
    inputVariables: Record<string, any>
    metadata?: Record<string, string>
  }) {
    const client = new PromptLayer({ api_key: this.apiKey })
    const res = await client.run({
      prompt_name: args.promptName,
      input_variables: args.inputVariables,
      prompt_release_label: args.label,
      metadata: args.metadata || {},
    })

    const requestId: number | undefined = res?.request_id
    const version: number | undefined = res?.version

    if (requestId) {
      // Track prompt with concrete version for A/B analytics
      await this.apiClient.trackPrompt(
        requestId,
        args.promptName,
        args.inputVariables,
        version,
        undefined,
      )
    }

    return res
  }

  async onStart() {
    // no-op for now
  }

  async onSuccess(payload: {
    prompt: string
    options: any
    parsedResponse: unknown
    latencyMs: number
    timestamp: number
  }) {
    try {
      const provider = payload.options.provider || "custom"
      const model = payload.options.model || payload.options.modelSize || "unknown"
      const callTags: string[] = payload.options?.tracking?.tags || []
      // Recommended two-layer scheme: always include surface + channel tags
      const platformTag = payload.options?.tracking?.metadata?.platform
        ? `channel:${payload.options.tracking.metadata.platform}`
        : undefined
      const tags = Array.from(
        new Set([
          ...this.defaultTags,
          "surface:social",
          ...(platformTag ? [platformTag] : []),
          ...callTags,
        ]),
      )
      const existingRequestId: number | undefined = payload.options?.tracking?.plRequestId
      const allowedProviders = new Set(["openai", "anthropic"]) // only log/enrich for these
      if (!allowedProviders.has(provider)) return

      // Only enrich if SDK provided a request id
      const requestId = existingRequestId

      if (requestId) {
        // Attach metadata
        const tracking = payload.options?.tracking || {}
        const metadata: Record<string, any> = {
          environment: this.env,
          provider,
          model: String(model),
          latency_ms: payload.latencyMs,
          flow_id: tracking.flowId,
          flow_type: tracking.flowType,
          step: tracking.step,
          total_steps: tracking.totalSteps,
          user_id: tracking.userId,
          ...(tracking.metadata || {}),
        }
        await this.trackMetadata(requestId, metadata)

        // Optional: link to prompt template if provided by call site
        if (tracking.promptName) {
          await this.apiClient.trackPrompt(
            requestId,
            tracking.promptName,
            tracking.promptInputVariables || {},
            tracking.version,
            tracking.label,
          )
        }
        // Optional: group steps into a workflow
        if (tracking.flowId) {
          await this.apiClient.trackGroup(requestId, tracking.flowId)
        }
      }
    } catch (error) {
      logger.warn("[PromptLayer] onSuccess logging failed", error)
    }
  }

  async onError(payload: {
    prompt: string
    options: any
    error: unknown
    latencyMs: number
    timestamp: number
  }) {
    try {
      const provider = payload.options.provider || "custom"
      const model = payload.options.model || payload.options.modelSize || "unknown"
      const callTags: string[] = payload.options?.tracking?.tags || []
      const platformTag = payload.options?.tracking?.metadata?.platform
        ? `channel:${payload.options.tracking.metadata.platform}`
        : undefined
      const tags = Array.from(
        new Set([
          ...this.defaultTags,
          "surface:social",
          ...(platformTag ? [platformTag] : []),
          ...callTags,
        ]),
      )
      const existingRequestId: number | undefined = payload.options?.tracking?.plRequestId
      const allowedProviders = new Set(["openai", "anthropic"]) // only log/enrich for these
      if (!allowedProviders.has(provider)) return

      const requestId = existingRequestId
      if (requestId) {
        const tracking = payload.options?.tracking || {}
        const metadata: Record<string, any> = {
          environment: this.env,
          provider,
          model: String(model),
          latency_ms: payload.latencyMs,
          error: String((payload.error as any)?.message || payload.error),
          flow_id: tracking.flowId,
          flow_type: tracking.flowType,
          step: tracking.step,
          total_steps: tracking.totalSteps,
          user_id: tracking.userId,
          ...(tracking.metadata || {}),
        }
        await this.trackMetadata(requestId, metadata)

        if (tracking.promptName) {
          await this.apiClient.trackPrompt(
            requestId,
            tracking.promptName,
            tracking.promptInputVariables || {},
            tracking.version,
            tracking.label,
          )
        }
        if (tracking.flowId) {
          await this.apiClient.trackGroup(requestId, tracking.flowId)
        }
      }
    } catch (error) {
      logger.error("[PromptLayer] onError logging failed", error)
    }
  }

  private async logRequest(body: TrackRequestPayload): Promise<number | null> {
    try {
      const toISO = (v?: number | string) => {
        if (v === undefined) return undefined
        if (typeof v === "number") return new Date(v).toISOString()
        return v
      }
      const toText = (v: any) => {
        if (v == null) return ""
        if (typeof v === "string") return v
        if (typeof v === "object") {
          if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n")
          if (v.messages && Array.isArray(v.messages)) return v.messages.map((m: any) => (m?.content ?? "")).join("\n")
          if (v.error) return String(v.error)
          return JSON.stringify(v)
        }
        return String(v)
      }

      const payload = {
        provider: body.provider,
        model: body.model,
        input: {
          content: [{ type: "text", text: toText(body.input) }],
          input_variables: [],
          template_format: "f-string",
          type: "completion",
        },
        output: {
          content: [{ type: "text", text: toText(body.output) }],
          input_variables: [],
          template_format: "f-string",
          type: "completion",
        },
        request_start_time: toISO(body.request_start_time),
        request_end_time: toISO(body.request_end_time),
        parameters: {},
        tags: body.tags || [],
        metadata: {},
      }
      // Official endpoint for custom logging (absolute URL, no /rest prefix)
      const PL_API = "https://api.promptlayer.com"
      let res = await fetch(`${PL_API}/log-request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": this.apiKey,
        },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] log-request failed", { status: res.status, text })
        return null
      }
      const json = (await res.json().catch(() => null)) as any
      const requestId = json?.id || json?.request_id || null
      return typeof requestId === "number" ? requestId : null
    } catch (err) {
      logger.warn("[PromptLayer] log-request error", err)
      return null
    }
  }

  private async trackMetadata(requestId: number, metadata: Record<string, any>) {
    try {
      const stringified: Record<string, string> = {}
      for (const [key, value] of Object.entries(metadata)) {
        if (value === undefined || value === null) continue
        stringified[String(key)] = String(value)
      }
      const res = await fetch(`${this.baseUrl}/rest/track-metadata`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: this.apiKey, request_id: requestId, metadata: stringified }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] track-metadata failed", { status: res.status, text })
      }
    } catch (err) {
      logger.warn("[PromptLayer] track-metadata error", err)
    }
  }
}

export default SigmaPromptLayer

