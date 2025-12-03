import type { LLMObserver } from "@squib/llm"
import { logger } from "@squib/logger"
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

  // Enrich tracking object from DB by userId / agentId when available
  // Callers can use this before calling callLLM to auto-fill metadata
  async enrichTrackingFromDb(args: {
    userId?: string
    agentId?: string
    tracking?: Record<string, any>
  }) {
    try {
      // @ts-ignore - resolved via workspace path mapping at build time
      const { db, eq, usersTable, agentsTable } = await import("@squib/db")
      const enriched: Record<string, any> = { ...(args.tracking || {}) }

      if (args.userId) {
        const rows = await db
          .select({ id: usersTable.id, fullName: usersTable.fullName, email: usersTable.email })
          .from(usersTable)
          .where(eq(usersTable.id, args.userId))
          .limit(1)
        const user = rows?.[0]
        if (user) {
          enriched.userId = user.id
          enriched.user_name = user.fullName
          enriched.user_email = user.email
        }
      }

      if (args.agentId) {
        const rows = await db
          .select({
            id: agentsTable.id,
            createdAt: agentsTable.createdAt,
            client: agentsTable.client,
          })
          .from(agentsTable)
          .where(eq(agentsTable.id, args.agentId))
          .limit(1)
        const agent = rows?.[0]
        if (agent) {
          enriched.agent_id = agent.id
          enriched.agent_created_at =
            (agent.createdAt as any)?.toISOString?.() || String(agent.createdAt)
          const platform = String(agent.client || "").toLowerCase()
          if (platform) {
            enriched.platform = platform
            enriched.metadata = { ...(enriched.metadata || {}), platform }
          }
        }
      }

      return enriched
    } catch (err) {
      logger.warn("[PromptLayer] enrichTrackingFromDb failed", err)
      return args.tracking || {}
    }
  }

  // Convenience runner for A/B by label using PromptLayer.run()
  async runByLabel(args: {
    promptName: string
    label: string
    inputVariables: Record<string, any>
    metadata?: Record<string, string>
  }) {
    const client = new PromptLayer({ apiKey: this.apiKey })
    // Use camelCase per SDK typings; handle streaming (AsyncGenerator) and non-streaming
    // Normalize result to the final payload
    // @ts-ignore - allow both streaming and non-streaming shapes
    const runner = client.run({
      promptName: args.promptName,
      inputVariables: args.inputVariables,
      promptReleaseLabel: args.label,
      metadata: args.metadata || {},
    }) as any

    let res: any
    if (runner && typeof runner[Symbol.asyncIterator] === "function") {
      for await (const chunk of runner) {
        res = chunk
      }
    } else {
      res = runner
    }

    const requestId: number | undefined = res?.request_id ?? res?.requestId
    const version: number | undefined =
      res?.version ?? res?.prompt_blueprint?.prompt_version?.version

    if (requestId) {
      // Track prompt with concrete version and label for A/B analytics
      await this.apiClient.trackPrompt(
        requestId,
        args.promptName,
        args.inputVariables,
        version,
        args.label,
      )
    }

    return res
  }

  // Single-entry helper to execute an LLM call with PromptLayer SDK and auto-enrichment
  async execute(args: {
    provider: "openai" | "anthropic"
    model: string
    messages: any[]
    system?: string
    tracking?: {
      userId?: string
      sessionId?: string
      platform?: "twitter" | "linkedin"
      operation?: string
      flowId?: string | number
      score?: number
      scoreName?: string
      promptName?: string
      promptInputVariables?: Record<string, any>
      label?: string
      version?: number
      user_name?: string
      user_email?: string
      agent_id?: string
      agent_created_at?: string
      agent_started_at?: string
    }
  }) {
    const client = new PromptLayer({ apiKey: this.apiKey })
    const platform = args.tracking?.platform
    const baseTags = [...(platform ? ["surface:social", `channel:${platform}`] : [])]

    if (args.provider === "openai") {
      const OpenAI = client.OpenAI as any
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
      // @ts-ignore - PromptLayer extensions
      const [resp, plId] = await openai.chat.completions.create({
        model: args.model,
        messages: args.system
          ? [{ role: "developer", content: args.system }, ...args.messages]
          : args.messages,
        // @ts-ignore
        pl_tags: baseTags,
        // @ts-ignore
        return_pl_id: true,
      })

      if (plId) {
        const md: Record<string, string> = {
          environment: this.env,
          provider: "openai",
          model: String(args.model),
          ...(args.tracking?.userId ? { user_id: String(args.tracking.userId) } : {}),
          ...(args.tracking?.sessionId ? { session_id: String(args.tracking.sessionId) } : {}),
          ...(platform ? { platform } : {}),
          ...(args.tracking?.operation ? { operation: args.tracking.operation } : {}),
          ...(args.tracking?.flowId ? { flow_id: String(args.tracking.flowId) } : {}),
          ...(args.tracking?.user_name ? { user_name: args.tracking.user_name } : {}),
          ...(args.tracking?.user_email ? { user_email: args.tracking.user_email } : {}),
          ...(args.tracking?.agent_id ? { agent_id: args.tracking.agent_id } : {}),
          ...(args.tracking?.agent_created_at
            ? { agent_created_at: args.tracking.agent_created_at }
            : {}),
          ...(args.tracking?.agent_started_at
            ? { agent_started_at: args.tracking.agent_started_at }
            : {}),
        }
        await this.trackMetadata(plId, md)

        // Optional token/cost enrichment (best-effort if usage present)
        const usage = (resp as any)?.usage
        if (usage && typeof usage?.total_tokens === "number") {
          await this.trackMetadata(plId, {
            prompt_tokens: String(usage?.prompt_tokens ?? usage?.input_tokens ?? ""),
            completion_tokens: String(usage?.completion_tokens ?? usage?.output_tokens ?? ""),
            total_tokens: String(usage?.total_tokens),
          })
        } else {
          const estimated = this.estimateTokensAndCost(
            JSON.stringify(args.messages),
            JSON.stringify(resp),
            args.model,
            "openai",
          )
          if (estimated) {
            await this.trackMetadata(plId, {
              prompt_tokens: String(estimated.promptTokens),
              completion_tokens: String(estimated.completionTokens),
              total_tokens: String(estimated.totalTokens),
              estimated_cost: String(estimated.estimatedCost),
            })
          }
        }

        // Link to template/version/label for A/B visibility
        if (args.tracking?.promptName) {
          await this.apiClient.trackPrompt(
            plId,
            args.tracking.promptName,
            args.tracking.promptInputVariables || {},
            args.tracking.version,
            args.tracking.label,
          )
        }
        // Grouping
        if (args.tracking?.flowId) {
          await this.apiClient.trackGroup(plId, String(args.tracking.flowId))
        }
        // Scoring
        if (typeof args.tracking?.score === "number") {
          await this.apiClient.trackScore(plId, args.tracking.score, args.tracking.scoreName)
        }
      }
      return resp
    }

    if (args.provider === "anthropic") {
      const Anthropic = client.Anthropic as any
      const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
      const resp = await anthropic.messages.create({
        model: args.model,
        system: args.system || undefined,
        messages: args.messages,
        // @ts-ignore
        pl_tags: baseTags,
      })
      // Anthropic tuple id may not be available; tags still applied. Prefer runByLabel for A/B attribution.
      return resp
    }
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
      const platformVal = payload.options?.tracking?.metadata?.platform || "unknown"
      const platformTag = `channel:${platformVal}`
      const tags = Array.from(
        new Set([
          ...this.defaultTags,
          "surface:social",
          ...(platformTag ? [platformTag] : []),
          ...callTags,
        ]),
      )
      let existingRequestId: number | undefined = payload.options?.tracking?.plRequestId
      const allowedProviders = new Set(["openai", "anthropic"]) // only log/enrich for these
      if (!allowedProviders.has(provider)) return

      // Try to ensure a request id exists (fallback to custom log-request)
      if (!existingRequestId) {
        const startTime = payload.timestamp - payload.latencyMs
        const requestIdFromLog = await this.logRequest({
          provider,
          model: String(model),
          input: payload.prompt,
          output: payload.parsedResponse,
          request_start_time: startTime,
          request_end_time: payload.timestamp,
          tags,
        })
        if (requestIdFromLog) existingRequestId = requestIdFromLog
      }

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
          user_id: tracking.userId || "system",
          user_name: tracking.user_name,
          user_email: tracking.user_email,
          agent_id: tracking.agent_id,
          agent_created_at: tracking.agent_created_at,
          agent_started_at: tracking.agent_started_at,
          ...(tracking.metadata || {}),
        }
        await this.trackMetadata(requestId, metadata)

        // Token and cost estimation (best-effort)
        const estimated = this.estimateTokensAndCost(
          String(payload.prompt ?? ""),
          this.stringifyContent(payload.parsedResponse),
          String(model),
          String(provider),
        )
        if (estimated) {
          await this.trackMetadata(requestId, {
            prompt_tokens: String(estimated.promptTokens),
            completion_tokens: String(estimated.completionTokens),
            total_tokens: String(estimated.totalTokens),
            estimated_cost: String(estimated.estimatedCost),
          })
        }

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

        // Optional: score tracking
        if (typeof tracking.score === "number") {
          await this.apiClient.trackScore(requestId, tracking.score, tracking.scoreName)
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
      const platformVal = payload.options?.tracking?.metadata?.platform || "unknown"
      const platformTag = `channel:${platformVal}`
      const tags = Array.from(
        new Set([
          ...this.defaultTags,
          "surface:social",
          ...(platformTag ? [platformTag] : []),
          ...callTags,
        ]),
      )
      let existingRequestId: number | undefined = payload.options?.tracking?.plRequestId
      const allowedProviders = new Set(["openai", "anthropic"]) // only log/enrich for these
      if (!allowedProviders.has(provider)) return

      // Ensure a request id exists for error cases too
      if (!existingRequestId) {
        const startTime = payload.timestamp - payload.latencyMs
        const requestIdFromLog = await this.logRequest({
          provider,
          model: String(model),
          input: payload.prompt,
          output: { error: String((payload.error as any)?.message || payload.error) },
          request_start_time: startTime,
          request_end_time: payload.timestamp,
          tags,
        })
        if (requestIdFromLog) existingRequestId = requestIdFromLog
      }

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
          user_id: tracking.userId || "system",
          user_name: tracking.user_name,
          user_email: tracking.user_email,
          agent_id: tracking.agent_id,
          agent_created_at: tracking.agent_created_at,
          agent_started_at: tracking.agent_started_at,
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

        if (typeof tracking.score === "number") {
          await this.apiClient.trackScore(requestId, tracking.score, tracking.scoreName)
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
          if (Array.isArray(v))
            return v.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join("\n")
          if (v.messages && Array.isArray(v.messages))
            return v.messages.map((m: any) => m?.content ?? "").join("\n")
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
        body: JSON.stringify({
          api_key: this.apiKey,
          request_id: requestId,
          metadata: stringified,
        }),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        logger.warn("[PromptLayer] track-metadata failed", { status: res.status, text })
      }
    } catch (err) {
      logger.warn("[PromptLayer] track-metadata error", err)
    }
  }

  private stringifyContent(value: unknown): string {
    if (typeof value === "string") return value
    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }

  private estimateTokensAndCost(
    prompt: string,
    completion: string,
    model: string,
    provider: string,
  ): {
    promptTokens: number
    completionTokens: number
    totalTokens: number
    estimatedCost: number
  } | null {
    const approxTokens = (text: string) => Math.max(1, Math.ceil(text.length / 4))
    const promptTokens = approxTokens(prompt)
    const completionTokens = approxTokens(completion)
    const totalTokens = promptTokens + completionTokens
    const pricing = this.lookupPricePer1k(model, provider)
    const estimatedCost = Number(((totalTokens / 1000) * pricing).toFixed(6))
    return { promptTokens, completionTokens, totalTokens, estimatedCost }
  }

  private lookupPricePer1k(model: string, provider: string): number {
    const map: Record<string, Record<string, number>> = {
      openai: {
        "gpt-4o": 0.005, // example blended price per 1k tokens
        "gpt-4o-mini": 0.0015,
      },
      anthropic: {
        "claude-3-5-sonnet-20240620": 0.008,
        "claude-3-5-haiku-20241022": 0.002,
      },
    }
    const key = provider.toLowerCase()
    if (map[key]) {
      // try exact, else fallback by startsWith
      if (typeof map[key][model] === "number") return map[key][model]
      const found = Object.entries(map[key]).find(([m]) => model.toLowerCase().startsWith(m))
      if (found) return found[1]
    }
    return 0
  }
}

export default SigmaPromptLayer
