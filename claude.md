# Project structure

- ./frontend: next.js 15 App router project
- ./express-api: Express REST api for utility
- ./sigma-engine: AI Agent orchestration layer
- ./agent-api: GoLang REST api that serves as middleware to authenticate requests (all requests from frontend pass through agent-api when trying to reach express or sigma engine)
- ./packages/\*: Shared workspace packages

# Database operations

All database operations must use @squib/db which exports a drizzle orm package. This is a shared workspace project in ./packages/db

# Key principles

- All javascript code must be written in typescript.
- When you want to add or modify functionality, DO NOT create a new function unless absolutely necessary. Choose to modify existing functions.
- Do not use `any` types or type assertions.
- Use explicit typing where it aids clarity, but leverage inference where appropriate
- Do not re-implement existing functions, instead, modify the existing functionality.
- Prefer flat, readable code over clever abstractions

# Naming conventions

- Functions: camelCase, verb-based (e.g., calculateTotal, validatePayment)
- Types: PascalCase (e.g., PaymentRequest, UserProfile)
- Constants: UPPER_SNAKE_CASE for true constants, camelCase for configuration

# LLM Calls

- Always use the callLLM function imported from "@squib/llm", and pass in a zod schema for typesafety and validation:

```js
const styleResponseSchema = z.object({
  all: z.array(z.string()),
  chat: z.array(z.string()),
  post: z.array(z.string()),
})

const response = await callLLM<z.infer<typeof styleResponseSchema>>(prompt, {
    apiKey: process.env.ANTHROPIC_API_KEY!,
    maxTokens: 3000,
    maxTimeout: 60000,
    zodSchema: styleResponseSchema,
})

if (!response) {
  // Handle error
}
```
