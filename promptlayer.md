### PromptLayer Integration Guide

This repo includes a minimal, centralized controller that instruments all LLM calls with PromptLayer. A single import at process bootstrap registers an observer that the `@squib/llm` package uses automatically, so call sites do not change.

### What you get

- Automatic tags on every request:
  - `surface:social`
  - `channel:{platform}` (twitter/linkedin). Derived from channel tag → agent.platform → input variables.
- Request metadata on every request:
  - `user_id`, `user_name`, `user_email`
  - `agent_id`, `agent_created_at`, `agent_platform`
  - `flow_id`, `flow_type`, `flow_step`, `flow_total_steps`
  - `input_tokens`, `output_tokens`, `total_tokens` (from provider usage when available)
- Flow visibility: related requests are grouped by `flow_id`
- Prompt lineage: optional `prompt_name` + `version`/`label` + `inputVars`
- Streaming-safe request id capture: uses the last `pl_request_id` returned by proxied SDKs

### Packages

- `@squib/promptlayer-controller`: the tiny observer/controller
- `@squib/llm`: calls LLM providers and consults the observer if registered

### Environment

- Set in all Node processes that make LLM calls:
  - `PROMPTLAYER_API_KEY=pl_xxx`

Docker (already wired):
- `agent-api/docker-compose-dev.yml` → `sigma-engine`, `express-api` include `PROMPTLAYER_API_KEY`
- `agent-api/docker-compose.prod.yaml` → `sigma-engine`, `express-api` include `PROMPTLAYER_API_KEY`

### Bootstrapping (already in place)

At process startup, a single import registers the observer. This is done in both `sigma-engine` and `express-api`.

```ts
import { setLLMObserver } from "@squib/llm"
import initPromptLayerController from "@squib/promptlayer-controller"
import { db, usersTable, agentsTable, eq } from "@squib/db"

const resolveContext = async ({ userId, agentId }: { userId?: string; agentId?: string }) => {
  // Fetch user/agent; backfill user from agent; derive platform when needed
}

if (process.env.PROMPTLAYER_API_KEY) {
  const plObserver = initPromptLayerController({
    apiKey: process.env.PROMPTLAYER_API_KEY!,
    resolveContext,
    defaultTags: ["surface:social", process.env.SIGMA_ENVIRONMENT || process.env.NODE_ENV || "dev"],
  })
  setLLMObserver(plObserver as any)
}
```

### How calls are instrumented

`@squib/llm` routes OpenAI/Anthropic calls through the observer. The controller:
- forwards `pl_tags` and `return_pl_id: true` to PromptLayer’s proxied SDK
- captures `pl_request_id`
- writes `track.metadata`, `track.group`, and `track.prompt` when applicable

TogetherAI is currently not proxied (PromptLayer SDK limitation), so runs from Together won’t show PromptLayer request ids.

### Adding optional tracking hints at call sites

You generally don’t need to change call sites. If you want richer flow/prompt context, pass `tracking` into `@squib/llm`:

```ts
import callLLM from "@squib/llm"

await callLLM("Write a post about onboarding", {
  provider: "openai",
  modelSize: "small",
  apiKey: process.env.OPENAI_API_KEY!,
  agentId, // enables DB context enrichment
  tracking: {
    userId, // optional if only agentId is known
    tags: ["channel:twitter"], // optional; controller will add if derivable
    flowId: runId,
    flowType: "agent-workflow",
    step: 2,
    totalSteps: 5,
    promptName: "social-intro",
    version: 1,
    label: "prod",
    promptInputVariables: { topic: "onboarding" },
  },
})
```

### What you should see in PromptLayer

- Tags row: `surface:social`, your environment tag, and `channel:twitter`/`channel:linkedin`
- Request Metadata (panel): `user_id`, `user_email`, `agent_id`, `agent_platform`, `flow_type`, token counts
- Grouping: requests grouped under `flow_id` (visible in PromptLayer flows/threads UI)
- Prompt association: under the run, look for the linked prompt name/label/version

### Troubleshooting

- No metadata? Ensure at least one of `agentId` or `userId` is available for the call.
- No tags? The controller sanitizes and auto-adds `channel:{platform}` if derivable; otherwise add a `tags: ["channel:twitter"]` hint.
- No request id? Ensure you are using OpenAI or Anthropic via the observer path; the controller sets `return_pl_id: true`.
- Platform missing? We derive from `channel:*` tag → DB agent.platform → `inputVariables.platform|client`.

### Notes

- The presence of `PROMPTLAYER_API_KEY` is enough to enable instrumentation; no separate flag needed.
- No logs are written directly to console; we use the shared logger elsewhere.

 
