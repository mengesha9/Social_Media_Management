# Refactoring Plan: Migrate from GoLang agent-api to Express + tRPC

## Current Architecture Analysis

### Stack Overview
- **Frontend**: Next.js 15 (App Router) + TypeScript
- **Middleware**: GoLang agent-api (port 8080) - JWT auth + request forwarding
- **Backend**: Express API (port 8081) + TypeScript
- **Orchestration**: Sigma Engine (AI agent layer)
- **Shared**: Workspace packages (@squib/db, @squib/llm, @squib/logger, etc.)

### Current Request Flow
```
Frontend (Next.js)
  → fetchWithAuthClient/Server (adds Supabase JWT)
    → agent-api:8080 (validates JWT, adds X-Express-Secret/X-Sigma-Secret)
      → express-api:8081 OR sigma-engine
```

### What agent-api Currently Does
1. **Authentication**: Validates Supabase JWT tokens (3 middleware types)
2. **Authorization**: Admin-only routes (@heysquib.com emails)
3. **Request Forwarding**: Proxies to express-api or sigma-engine with service secrets
4. **Webhook Validation**: Stripe signature, Cal.com HMAC, BrightData secrets
5. **Business Logic**: Some validation, error handling, and data transformation
6. **CORS**: Handles cross-origin requests

---

## Proposed New Architecture

### Stack After Refactoring
- **Frontend**: Next.js 15 + TypeScript + **tRPC Client**
- **Backend**: Express API + TypeScript + **tRPC Server**
- **Orchestration**: Sigma Engine (unchanged)
- **Shared**: Same workspace packages + **new @squib/trpc package**

### New Request Flow
```
Frontend (Next.js)
  → tRPC Client (type-safe, auto-validates)
    → Express API tRPC Router (handles auth, validation)
      → Business logic OR sigma-engine
```

---

## Detailed Migration Plan

### Phase 1: Foundation & Setup (Week 1)

#### 1.1 Create tRPC Infrastructure
- [ ] **Create `packages/trpc` workspace package**
  - Install dependencies: `@trpc/server`, `@trpc/client`, `@trpc/react-query`, `@trpc/next`, `zod`
  - Create shared tRPC context type
  - Create base tRPC router factory
  - Export types and utilities

#### 1.2 Set Up Express tRPC Server
- [ ] **Install tRPC in express-api**
  ```bash
  cd express-api
  pnpm add @trpc/server zod
  ```

- [ ] **Create tRPC context (`express-api/src/trpc/context.ts`)**
  ```typescript
  // Extract user from Supabase JWT
  // Include userId, email, isAdmin, etc.
  ```

- [ ] **Create base tRPC router (`express-api/src/trpc/router.ts`)**
  ```typescript
  // Initialize tRPC with context
  // Create protected/public procedure helpers
  // Create admin procedure helper
  ```

- [ ] **Create middleware helpers**
  - `isAuthenticated` - Validates Supabase JWT (replaces Go userAuth)
  - `isAdmin` - Checks @heysquib.com email (replaces Go adminAuth)
  - `requireUserId` - Ensures user context exists

#### 1.3 Set Up Frontend tRPC Client
- [ ] **Install tRPC in frontend**
  ```bash
  cd frontend
  pnpm add @trpc/client @trpc/react-query @trpc/next @tanstack/react-query
  ```

- [ ] **Create tRPC client setup (`frontend/lib/trpc.ts`)**
  - Configure httpBatchLink with Supabase auth
  - Set up React Query integration
  - Create typed hooks (useQuery, useMutation)

- [ ] **Add tRPC provider to app layout**
  - Wrap app with TRPCProvider
  - Configure React Query client

---

### Phase 2: Authentication & Core Middleware (Week 1-2)

#### 2.1 Implement Supabase JWT Validation in Express
- [ ] **Create auth middleware (`express-api/src/middleware/auth.ts`)**
  ```typescript
  // Verify Supabase JWT tokens
  // Extract user claims (sub, email)
  // Attach to request context
  ```

- [ ] **Replace global X-Express-Secret check**
  - Currently blocks all requests without secret
  - Move to internal service-to-service routes only
  - Public routes should use JWT auth instead

#### 2.2 Update CORS Configuration
- [ ] **Move CORS from agent-api to express-api**
  - Copy allowed origins list
  - Configure CORS middleware before routes
  - Handle preflight requests

#### 2.3 Migrate Internal Service Authentication
- [ ] **Keep X-Express-Secret for sigma-engine → express-api**
- [ ] **Keep X-Sigma-Secret for express-api → sigma-engine**
- [ ] **Add middleware to validate these on internal routes only**

---

### Phase 3: Migrate Routes by Priority (Weeks 2-4)

#### Phase 3.1: Pure Proxy Routes (Easy - Week 2)
These are simple forwards with no business logic.

##### Reports Routes (4 endpoints)
- [ ] **Create `express-api/src/trpc/routers/reports.ts`**
  ```typescript
  export const reportsRouter = router({
    generateAll: protectedProcedure
      .input(z.object({ /* ... */ }))
      .mutation(async ({ ctx, input }) => { /* ... */ }),

    generate: protectedProcedure
      .input(z.object({ /* ... */ }))
      .mutation(async ({ ctx, input }) => { /* ... */ }),

    getAgentLatest: protectedProcedure
      .input(z.object({ agentId: z.string() }))
      .query(async ({ ctx, input }) => { /* ... */ }),

    getAgentReports: protectedProcedure
      .input(z.object({ agentId: z.string(), /* query params */ }))
      .query(async ({ ctx, input }) => { /* ... */ }),
  })
  ```

- [ ] **Update frontend to use tRPC**
  ```typescript
  // Before:
  const response = await fetchWithAuthClient(`${GO_API_URL}/reports/generate-all`, {...})

  // After:
  const { data } = await trpc.reports.generateAll.useMutation()
  ```

##### Slack Routes (1 endpoint)
- [ ] **Create `express-api/src/trpc/routers/slack.ts`**
  ```typescript
  export const slackRouter = router({
    invite: protectedProcedure
      .input(z.object({ /* ... */ }))
      .mutation(async ({ ctx, input }) => { /* ... */ }),
  })
  ```

##### CRM Routes (Dynamic proxy)
- [ ] **Create `express-api/src/trpc/routers/crm.ts`**
  - All existing CRM operations
  - Properly typed inputs/outputs
  - Remove need for dynamic proxy

#### Phase 3.2: Webhook Routes (Medium - Week 3)

##### Stripe Webhook
- [ ] **Keep as REST endpoint** (webhooks can't use tRPC)
- [ ] **Migrate signature verification to Express**
  ```typescript
  // express-api/src/stripe/stripe-webhook.ts
  // Move from agent-api/api/stripe-handler.go
  ```
- [ ] **Update webhook URL in Stripe dashboard**
  - From: `https://api.heysquib.com/stripe/webhook`
  - To: `https://express.heysquib.com/stripe/webhook` (or keep same domain)

##### Cal.com Webhook
- [ ] **Keep as REST endpoint**
- [ ] **Migrate HMAC verification to Express**
  ```typescript
  // express-api/src/crm/cal/cal-webhook.ts
  ```

##### BrightData Webhooks (LinkedIn)
- [ ] **Keep as REST endpoints**
- [ ] **Migrate secret verification to Express**

#### Phase 3.3: Business Logic Routes (Complex - Week 3-4)

##### Image Generation (1 endpoint)
- [ ] **Create `express-api/src/trpc/routers/images.ts`**
  ```typescript
  export const imagesRouter = router({
    generate: protectedProcedure
      .input(z.object({
        agentId: z.string(),
        prompt: z.string().max(500),
        styleTemplate: z.enum(['corporate', ...]).default('corporate'),
        variantCount: z.number().min(1).max(3).default(1),
        sourceImageId: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Validation already in zod schema
        // Forward to existing image generation service
      }),
  })
  ```

##### Character/Delta Routes (10 endpoints)
- [ ] **Create `express-api/src/trpc/routers/character.ts`**
  - `createCharacter` - Create from onboarding
  - `generateImageSummary` - Process uploaded images
  - `generateDocumentSummary` - Process documents
  - `submitOverallFeedback` - Feedback processing
  - `setDailyTopics` / `clearDailyTopics`
  - `setEngagementRules` / `clearEngagementRules`

##### Sigma/Eliza Routes (27 endpoints)
- [ ] **Create `express-api/src/trpc/routers/sigma.ts`**
  - Agent management (start, stop, restart, status)
  - Action management (approve, reject, flag, cancel, regenerate)
  - Content generation (posts, replies, quotes, rewrite)
  - Onboarding (generate posts/replies, process feedback)
  - Direct chat (start, stop, status)
  - Leads/CRM (extract, enrich, sales profile, search memories)
  - Reddit (title generation, subreddit suggestions)

##### Brand Audit Routes (3 endpoints)
- [ ] **Create `express-api/src/trpc/routers/brandAudit.ts`**
  - These forward to sigma-engine
  - Keep validation, add proper types

---

### Phase 4: Frontend Migration (Week 4-5)

#### 4.1 Replace fetchWithAuthClient/Server
- [ ] **Create utility to map existing API calls to tRPC**
  ```typescript
  // Before:
  const response = await fetchWithAuthClient(
    `${GO_API_URL}/sigma/start/${agentId}`,
    { method: 'POST' }
  )

  // After:
  const result = await trpc.sigma.startAgent.mutate({ agentId })
  ```

#### 4.2 Update API Constants
- [ ] **Remove `frontend/constants/api.ts`** (no longer needed)
- [ ] **Update environment variables**
  - Remove `NEXT_PUBLIC_GO_API_URL`
  - Add `NEXT_PUBLIC_TRPC_URL` (optional, defaults to same origin)

#### 4.3 Update All Frontend API Calls
- [ ] Search codebase for `fetchWithAuthClient`
- [ ] Search for `fetchWithAuthServer`
- [ ] Search for `GO_API_URL` references
- [ ] Replace with tRPC calls systematically

#### 4.4 Update Next.js API Routes
Some frontend API routes proxy to agent-api - update these to call Express directly or use tRPC server-side.

---

### Phase 5: Admin & Internal Routes (Week 5)

#### 5.1 Admin Routes
- [ ] **Create `express-api/src/trpc/routers/admin.ts`**
  ```typescript
  export const adminRouter = router({
    getAgentStatus: adminProcedure
      .query(async ({ ctx }) => {
        // Forward to sigma-engine with X-Sigma-Secret
      }),

    startAgent: adminProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        // Forward to sigma-engine
      }),

    stopAgent: adminProcedure
      .input(z.object({ id: z.string() }))
      .mutation(async ({ ctx, input }) => {
        // Forward to sigma-engine
      }),
  })
  ```

#### 5.2 Internal Service Routes
- [ ] **Keep sigma-engine service-to-service calls**
  - Scheduler in agent-api can call Express directly
  - Or migrate scheduler to Express

---

### Phase 6: Testing & Validation (Week 6)

#### 6.1 Create Test Coverage
- [ ] **Unit tests for tRPC procedures**
  - Test authentication
  - Test authorization (admin checks)
  - Test input validation
  - Test error handling

#### 6.2 Integration Testing
- [ ] **Test end-to-end flows**
  - Frontend → tRPC → Express → Sigma
  - Webhook handling
  - Admin operations

#### 6.3 Load Testing
- [ ] **Compare performance**
  - Before: Frontend → Go → Express
  - After: Frontend → Express (tRPC)
  - Should be faster with one less hop

---

### Phase 7: Deployment & Cutover (Week 7)

#### 7.1 Update Infrastructure
- [ ] **Update Docker configurations**
  - Remove agent-api container from docker-compose
  - Update port mappings
  - Update environment variables

#### 7.2 Update Environment Variables
- [ ] **Production environments**
  - Remove `NEXT_PUBLIC_GO_API_URL`
  - Update API URLs to point directly to Express
  - Keep secrets (SUPABASE_JWT_SECRET, etc.)

#### 7.3 Update External Webhooks
- [ ] **Update webhook URLs with external services**
  - Stripe webhook endpoint
  - Cal.com webhook endpoint
  - BrightData webhooks

#### 7.4 Deploy & Monitor
- [ ] **Staged rollout**
  - Deploy to staging first
  - Test all critical paths
  - Monitor errors and performance
  - Deploy to production

#### 7.5 Cleanup
- [ ] **Remove agent-api from repository**
  - Archive the code (don't delete entirely)
  - Remove from build scripts
  - Remove from dev scripts
  - Update documentation

---

## Benefits of This Refactoring

### 1. **End-to-End Type Safety**
```typescript
// Frontend knows exact shape of backend API
const { data } = trpc.reports.generate.useMutation()
//     ^? Fully typed, autocomplete works
```

### 2. **Reduced Complexity**
- Remove entire GoLang layer (agent-api)
- One less service to maintain, deploy, scale
- Simpler request flow (2 hops instead of 3)

### 3. **Better Developer Experience**
- Auto-generated types across frontend/backend
- Instant feedback on API changes
- No manual API constant management
- Better error messages

### 4. **Performance Improvements**
- Remove one network hop (agent-api → express-api)
- Batched queries with tRPC
- Reduced latency

### 5. **Unified TypeScript Codebase**
- All application code in TypeScript
- Share validation logic (Zod schemas)
- Share types across packages
- Easier onboarding for new developers

### 6. **Simplified Deployment**
- One fewer service to deploy
- Fewer environment variables to manage
- Simpler Docker setup

---

## Migration Risks & Mitigations

### Risk 1: Breaking Changes During Migration
**Mitigation**:
- Keep agent-api running during migration
- Migrate routes incrementally
- Use feature flags to toggle between old/new endpoints
- Run both in parallel during transition

### Risk 2: Webhook Downtime
**Mitigation**:
- Webhooks stay as REST endpoints (not tRPC)
- Update webhook URLs during low-traffic window
- Have rollback plan ready
- Test webhook handling thoroughly in staging

### Risk 3: Performance Regression
**Mitigation**:
- Load test before and after
- Monitor response times closely
- Have rollback plan
- tRPC batching should improve performance

### Risk 4: Authentication Issues
**Mitigation**:
- Thoroughly test JWT validation in Express
- Use same JWT verification library
- Test admin routes separately
- Validate all auth edge cases

---

## Alternative Approaches Considered

### Alternative 1: Keep agent-api, Just Add tRPC
**Pros**: Less risk, incremental
**Cons**: Still maintains 3-layer architecture, doesn't solve core problem

### Alternative 2: Migrate to Next.js API Routes Instead of tRPC
**Pros**: Native to Next.js
**Cons**: Loses type safety, more boilerplate, harder to maintain

### Alternative 3: Use GraphQL Instead of tRPC
**Pros**: Industry standard, more flexible
**Cons**: More complex, loses automatic type generation, overkill for this use case

---

## Timeline Summary

| Phase | Duration | Key Deliverables |
|-------|----------|-----------------|
| Phase 1: Foundation | Week 1 | tRPC infrastructure, base routers |
| Phase 2: Auth | Week 1-2 | JWT validation, middleware, CORS |
| Phase 3.1: Simple Routes | Week 2 | Reports, Slack, CRM |
| Phase 3.2: Webhooks | Week 3 | Stripe, Cal.com, BrightData |
| Phase 3.3: Complex Routes | Week 3-4 | Images, Character, Sigma |
| Phase 4: Frontend | Week 4-5 | Replace all fetch calls with tRPC |
| Phase 5: Admin | Week 5 | Admin routes, internal services |
| Phase 6: Testing | Week 6 | Unit, integration, load tests |
| Phase 7: Deploy | Week 7 | Production cutover, cleanup |

**Total Estimated Time**: 7 weeks (1-2 developers)

---

## Agent-API Handler Analysis (Current State)

### Handler Breakdown

#### 1. AuthHandler
- **Endpoints**: `POST /users/verify`
- **Auth**: userAuth (Supabase JWT)
- **Forwards to**: Internal verification via AuthService
- **Logic**: Validates user credentials

#### 2. AdminHandler
- **Endpoints**:
  - `GET /admin/agent-status`
  - `POST /admin/start-agent/{id}`
  - `POST /admin/stop-agent/{id}`
- **Auth**: adminAuth (@heysquib.com emails only)
- **Forwards to**: sigma-engine
- **Logic**: Admin control of agents

#### 3. ReportsHandler (Pure Proxy)
- **Endpoints**:
  - `POST /reports/generate-all`
  - `POST /reports/generate`
  - `GET /reports/agent/{agentId}/latest`
  - `GET /reports/agent/{agentId}`
- **Auth**: userAuth
- **Forwards to**: express-api
- **Logic**: Pure proxy with X-Express-Secret header

#### 4. SlackHandler (Pure Proxy)
- **Endpoints**: `POST /slack-connect/invite`
- **Auth**: userAuth
- **Forwards to**: express-api
- **Logic**: Simple forward with X-Express-Secret

#### 5. StripeHandler
- **Endpoints**: `POST /stripe/webhook`
- **Auth**: Stripe signature verification
- **Forwards to**: express-api (different routes per event type)
- **Logic**: Webhook signature verification, event routing

#### 6. CalHandler
- **Endpoints**: `POST /cal/webhook`
- **Auth**: HMAC SHA-256 signature verification
- **Forwards to**: express-api
- **Logic**: Cal.com webhook verification

#### 7. BrandAuditHandler
- **Endpoints**:
  - `POST /brand-audit/start`
  - `GET /brand-audit/status/{id}`
  - `POST /brand-audit/track-cta/{id}`
- **Auth**: None (public)
- **Forwards to**: sigma-engine
- **Logic**: Platform validation, timeout handling

#### 8. ElizaHandler (Most Complex)
- **Endpoints**: 27 total across:
  - Agent management (status, start, stop, restart, validate)
  - Action management (approve, reject, flag, cancel, regenerate)
  - Content generation (posts, replies, quotes, rewrite)
  - Onboarding (generate, process feedback)
  - Direct chat (start, stop, status)
  - Leads/CRM (extract, enrich, profile, search)
  - Reddit (title, subreddits)
  - LinkedIn scraping + webhooks
- **Auth**: Varies (userAuth, elizaAuth, brightData secret)
- **Forwards to**: sigma-engine
- **Logic**: Complex error handling, scheduling, validation

#### 9. ImageHandler
- **Endpoints**: `POST /images/generate`
- **Auth**: userAuth
- **Forwards to**: express-api
- **Logic**: Validation, defaults, userId injection

#### 10. CRMHandler (Dynamic Proxy)
- **Endpoints**: `ALL /crm/*` + `GET /crm/contacts/links/history`
- **Auth**: userAuth (except links/history)
- **Forwards to**: express-api
- **Logic**: Dynamic path forwarding, preserves query params

#### 11. CharacterHandler
- **Endpoints**:
  - `POST /delta/create`
  - `POST /delta/generate-image-summary`
  - `POST /delta/generate-document-summary`
  - `POST /delta/overall-feedback`
  - `POST /agent/daily-topics/{id}`
  - `DELETE /agent/daily-topics/{id}`
  - `POST /agent/engagement-rules/{id}`
  - `DELETE /agent/engagement-rules/{id}`
- **Auth**: userAuth
- **Forwards to**: express-api and sigma-engine
- **Logic**: Character creation, document processing, settings management

### Middleware Types

1. **userAuth (AuthMiddleware)**: Validates Supabase JWT, extracts user context
2. **adminAuth (AdminAuthMiddleware)**: Same as userAuth + @heysquib.com check
3. **elizaAuth (ElizaAuthMiddleware)**: Service-to-service (SIGMA_SECRET)
4. **scraperAuth (ScraperAuthMiddleware)**: Service-to-service (SCRAPER_SECRET)

### Secret Headers
- `X-Express-Secret`: Added when forwarding to express-api
- `X-Sigma-Secret`: Added when forwarding to sigma-engine

---

## Next Steps

1. **Review this plan** with your team
2. **Decide on migration approach** (big bang vs incremental)
3. **Set up Phase 1** (tRPC infrastructure)
4. **Start with one simple route** (e.g., reports) as proof of concept
5. **Iterate and expand** based on learnings

---

## Questions to Consider

1. **Do you want to migrate all at once or incrementally?**
   - Incremental is safer but takes longer
   - All-at-once is faster but riskier

2. **What's your deployment strategy?**
   - Can you run both systems in parallel?
   - Do you have staging environment?

3. **Are there any routes I missed?**
   - Review the agent-api handlers list above
   - Any internal services not documented?

4. **What's your testing strategy?**
   - Automated tests?
   - Manual QA?
   - Beta users?

5. **Timeline constraints?**
   - Is 7 weeks acceptable?
   - Need it faster/slower?
