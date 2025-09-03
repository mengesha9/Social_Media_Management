import { PromptLayer } from "promptlayer"

type ResolveContext = (args: { userId?: string; agentId?: string }) => Promise<{
  user?: { id: string; name?: string; email?: string }
  agent?: { id: string; createdAt?: string; platform?: "twitter" | "linkedin" | string }
}>

export type PLInit = {
  apiKey: string
  resolveContext: ResolveContext
  defaultTags?: string[]
}

export type PLTracking = {
  tags?: string[]
  flow?: { id?: string; type?: string; step?: number; totalSteps?: number }
  prompt?: { name?: string; version?: number; label?: string; inputVars?: Record<string, any> }
}

function compact(obj: Record<string, any>) {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== null) out[k] = String(v)
  return out
}

export function initPromptLayerController(init: PLInit) {
  const pl = new PromptLayer({ apiKey: init.apiKey })

  return {
    // Optional hook used by @squib/llm to enrich tracking before a call
    async enrichTrackingFromDb(args: {
      userId?: string
      agentId?: string
      tracking?: {
        tags?: string[]
        flowId?: string
        flowType?: string
        step?: number
        totalSteps?: number
        promptName?: string
        version?: number
        label?: string
        promptInputVariables?: Record<string, any>
        metadata?: Record<string, string>
        plRequestId?: string
        plProxied?: boolean
      }
    }) {
      const { user, agent } = await init.resolveContext({ userId: args.userId, agentId: args.agentId })

      // Derive platform in three ways (priority order):
      // 1) channel:* tag, 2) agent.platform, 3) input-provided tracking metadata (prompt variables)
      const existingTags = (args.tracking?.tags ?? []).filter(Boolean)
      const tagPlatform = existingTags
        .map((t) => (t || "").toLowerCase())
        .find((t) => t.startsWith("channel:"))
        ?.split(":")[1]
      const derivedPlatform = tagPlatform || (agent?.platform as string | undefined)

      const tags = [
        ...(init.defaultTags ?? []),
        ...existingTags,
        // If no channel:* tag present but platform known, add it for filtering
        ...(!existingTags.some((t) => (t || "").toLowerCase().startsWith("channel:")) && derivedPlatform
          ? [`channel:${derivedPlatform}`]
          : []),
      ].filter(Boolean)

      // Return tracking object merged, so call sites can add tags to proxied SDKs
      const merged = {
        ...args.tracking,
        tags,
        metadata: {
          ...(args.tracking?.metadata || {}),
          ...(user?.id ? { user_id: user.id } : {}),
          ...(user?.name ? { user_name: user.name } : {}),
          ...(user?.email ? { user_email: user.email } : {}),
          ...(agent?.id ? { agent_id: agent.id } : {}),
          ...(agent?.createdAt ? { agent_created_at: agent.createdAt } : {}),
          ...(derivedPlatform ? { agent_platform: derivedPlatform } : agent?.platform ? { agent_platform: agent.platform } : {}),
          ...(args.tracking?.flowId ? { flow_id: args.tracking.flowId } : {}),
          ...(args.tracking?.flowType ? { flow_type: args.tracking.flowType } : {}),
          ...(args.tracking?.step !== undefined ? { flow_step: String(args.tracking.step) } : {}),
          ...(args.tracking?.totalSteps !== undefined
            ? { flow_total_steps: String(args.tracking.totalSteps) }
            : {}),
        },
      }

      return merged
    },

    /**
     * Observer entry. Wrap provider calls to attach pl_tags, get pl_request_id,
     * and track prompt/metadata/group. The `call` function must pass through extra
     * fields (pl_tags, return_pl_id) to the PromptLayer-wrapped client.
     */
    async executeLLM<T>(args: {
      provider: "openai" | "anthropic"
      model: string
      input?: { inputVariables?: Record<string, any> }
      userId?: string
      agentId?: string
      tracking?: PLTracking
      call: (extra: any) => Promise<[T, string?] | T>
    }): Promise<{ response: T; plRequestId?: string }> {
      const { user, agent } = await init.resolveContext({ userId: args.userId, agentId: args.agentId })

      // Derive platform in three ways (priority):
      // 1) channel:* tag  2) agent.platform  3) inputVariables.platform
      const providedTags = (args.tracking?.tags ?? []).filter(Boolean)
      const tagPlatform = providedTags
        .map((t) => (t || "").toLowerCase())
        .find((t) => t.startsWith("channel:"))
        ?.split(":")[1]
      const inputPlatform = (args.input?.inputVariables?.platform || args.input?.inputVariables?.client || "")
        .toString()
        .toLowerCase()
      const platform = (tagPlatform || agent?.platform || inputPlatform || "").toString().toLowerCase()

      const hasChannelTag = providedTags.some((t) => (t || "").toLowerCase().startsWith("channel:"))
      const channelTagToAdd = !hasChannelTag && platform ? [`channel:${platform}`] : []

      const pl_tags = [
        ...(init.defaultTags ?? []),
        ...providedTags,
        ...channelTagToAdd,
      ].filter(Boolean)

      // Ensure tags are plain strings; PromptLayer rejects non-string entries silently
      const sanitizedTags = pl_tags.map((t) => String(t))
      const result = await args.call({ pl_tags: sanitizedTags, return_pl_id: true })

      let response: any
      let plRequestId: string | undefined

      if (Array.isArray(result)) {
        ;[response, plRequestId] = result as [any, string | undefined]
      } else {
        response = result
      }

      if (plRequestId) {
        const md = compact({
          user_id: user?.id,
          user_name: user?.name,
          user_email: user?.email,
          agent_id: agent?.id,
          agent_created_at: agent?.createdAt,
          agent_platform: platform || agent?.platform,
          flow_id: args.tracking?.flow?.id,
          flow_type: args.tracking?.flow?.type,
          flow_step: args.tracking?.flow?.step,
          flow_total_steps: args.tracking?.flow?.totalSteps,
          input_tokens: (response as any)?.usage?.prompt_tokens,
          output_tokens: (response as any)?.usage?.completion_tokens,
          total_tokens: (response as any)?.usage?.total_tokens,
        })

        if (Object.keys(md).length) {
          await (pl.track as any).metadata({ request_id: plRequestId as any, metadata: md as any })
        }

        if (args.tracking?.flow?.id) {
          await (pl.track as any).group({ request_id: plRequestId as any, group_id: args.tracking.flow.id as any })
        }

        const p = args.tracking?.prompt
        if (p?.name) {
          await (pl.track as any).prompt({
            request_id: plRequestId as any,
            prompt_name: p.name,
            ...(p.version ? { version: p.version } : {}),
            ...(p.label ? { label: p.label } : {}),
            prompt_input_variables: (p.inputVars ?? args.input?.inputVariables ?? {}) as any,
          })
        }
      }

      return { response, plRequestId }
    },
  }
}

export type PLObserver = ReturnType<typeof initPromptLayerController>
export default initPromptLayerController


