# Squib Code Style Guide & Architecture Reference

This document serves as the definitive guide for code style, architecture patterns, and development practices for the Squib repository. It covers conventions, preferred patterns, and critical implementation details that all contributors must follow.

## Table of Contents

1. [Repository Overview](#repository-overview)
2. [Development Setup & Commands](#development-setup--commands)
3. [Architecture Principles](#architecture-principles)
4. [Database Practices (Drizzle ORM)](#database-practices-drizzle-orm)
5. [Frontend Development Standards](#frontend-development-standards)
6. [Backend Services](#backend-services)
7. [Authentication & Security](#authentication--security)
8. [Error Handling](#error-handling)
9. [Testing Standards](#testing-standards)
10. [Performance Guidelines](#performance-guidelines)
11. [Git Workflow & PR Standards](#git-workflow--pr-standards)

## Repository Overview

### Project Structure

```
Squib/
├── Frontend/                  # Next.js 15 application
├── agent-api/                # Go-based API service
├── express-api/              # Express.js/TypeScript API service
├── sigma-engine/             # AI agent runtime (Sigma V2 Engine)
├── packages/
│   ├── db/                   # 🔴 CRITICAL: Database schemas with Drizzle ORM
│   ├── encryption/           # Encryption utilities
│   ├── llm/                  # LLM abstraction layer
│   └── logger/               # Logging utilities
├── supabase/                 # Database migrations and config
└── twitter-scraper-finetune/ # Twitter data collection
```

### Technology Stack

- **Frontend**: Next.js 15.3.0, React 18, TypeScript, TailwindCSS 4, Radix UI, Framer Motion
- **Backend**: Go (agent-api), Express.js (express-api), Node.js
- **Database**: Supabase (PostgreSQL), Drizzle ORM
- **AI Runtime**: Sigma Engine (Node.js based AI agent system)
- **Infrastructure**: Docker, Vercel, pnpm workspaces

## Development Setup & Commands

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 10.11.0
- Go 1.24+ (for agent-api)
- Docker & Docker Compose
- Supabase CLI
- Stripe CLI (for payment testing)

### Initial Setup

```bash
# 1. Clone the repository
git clone https://github.com/HeySquib/Squib.git
cd Squib

# 2. Run the setup script (installs deps, builds packages, validates env)
pnpm setup

# 3. Start all services in development mode
pnpm dev
```

### Common Commands

#### Development

```bash
# Start all services (Frontend, APIs, Supabase, Sigma Engine)
pnpm dev

# Clean all build artifacts and node_modules
pnpm clean

# Format code
pnpm format

# Check code formatting
pnpm format:check

# Build all workspace packages
pnpm build:packages
```

#### Database Management

```bash
# 🔴 IMPORTANT: Update database schema and apply migrations
pnpm db-update

# Or manually:
cd packages/db
npx drizzle-kit generate    # Generate migration files
pnpm build                   # Build the package
cd ../../
supabase migration up        # Apply migrations
```

#### Service-Specific Commands

```bash
# Frontend only
pnpm --filter=frontend dev

# Express API only
pnpm --filter=express-api dev

# Build frontend for production
pnpm --filter=frontend build

# Type checking
pnpm --filter=frontend type-check
```

### Workspace Structure

This monorepo uses pnpm workspaces with the following packages:

- `@squib/db` - Database schemas and types
- `@squib/encryption` - Encryption utilities
- `@squib/llm` - LLM abstraction layer
- `@squib/logger` - Logging utilities

To add a dependency to a specific workspace:

```bash
# Add to frontend
pnpm --filter=frontend add package-name

# Add to a workspace package
pnpm --filter=@squib/db add drizzle-orm
```

## Architecture Principles

### 1. Database as Source of Truth

- Drizzle ORM schemas in `packages/db` are the single source of truth
- All type definitions are inferred from database schemas
- **NO manual type creation for database entities**

### 2. Server-First Architecture

- Prefer server components and server actions in Next.js
- Client components only when necessary for interactivity
- Data fetching happens in server components using Suspense

### 3. Type Safety Through Inference

- Let TypeScript infer types whenever possible
- Use utility types like `ReturnType`, `Awaited`, `NonNullable`
- Create explicit types only as a last resort

### 4. Modular Service Architecture

- Each service has clear boundaries and responsibilities
- Services communicate via well-defined APIs
- Shared logic lives in workspace packages

## Database Practices (Drizzle ORM)

### 🔴 CRITICAL: Database Changes Workflow

**When making database schema changes:**

1. **Navigate to the database package**:

   ```bash
   cd packages/db
   ```

2. **Generate migrations**:

   ```bash
   npx drizzle-kit generate
   ```

3. **Build the package**:

   ```bash
   pnpm build
   ```

4. **Apply migrations**:
   ```bash
   cd ../../
   supabase migration up
   ```

### Schema Structure

#### File Naming Convention

- Schema files: `{item}-schema.ts`
- Relations files: `{item}-relations.ts`
- Example: `user-schema.ts`, `user-relations.ts`

#### Naming Conventions

- **JavaScript/TypeScript**: camelCase for property names
- **Database columns**: snake_case for actual column names
- **Table names**: Plural, lowercase with underscores

```typescript
// ✅ Correct schema definition
export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  fullName: text("full_name"), // camelCase in TS, snake_case in DB
  createdAt: timestamp("created_at").defaultNow().notNull(),
})
```

### Type Inference

#### For Database Rows

```typescript
// ✅ Correct - Use Drizzle's inference
import { InferSelectModel } from "drizzle-orm"
import { usersTable } from "@squib/db"

type User = InferSelectModel<typeof usersTable>
```

#### For Complex Types with Relations

```typescript
// ✅ Correct - Infer from helper functions
type UserWithAgents = NonNullable<Awaited<ReturnType<typeof getUserInfo>>["data"]>

// ❌ Wrong - Manual type creation
interface User {
  id: string
  email: string
  // ...
}
```

### JSON Column Types

```typescript
// ✅ Correct - Properly typed JSON columns
const settingsTable = pgTable("settings", {
  preferences: json("preferences").$type<{
    theme: "light" | "dark"
    notifications: boolean
  }>(),
})
```

### Schema Registration

All new schema files must be:

1. Added to `/packages/db/src/schema.ts`
2. Listed in `drizzle.config.ts`

### Migration Best Practices

- Write proper RLS (Row Level Security) rules for new tables
- Include indexes for commonly queried columns
- Add foreign key constraints for data integrity

## Frontend Development Standards

### File Naming Conventions

| Type             | Convention                  | Example                  |
| ---------------- | --------------------------- | ------------------------ |
| Components       | lowercase with dashes       | `dashboard-overview.tsx` |
| Helper functions | camelCase                   | `getUserInfo.ts`         |
| Constants        | ALL_CAPS with underscores   | `AGENT_TIMEOUT_LIMIT`    |
| Pages            | lowercase with dashes       | `sign-in/page.tsx`       |
| Hooks            | camelCase with 'use' prefix | `useAgentStatus.ts`      |

### Component Architecture

#### Component Structure

```typescript
// ✅ Correct - Async server component with Suspense
export default async function DashboardOverview() {
  const { data, error } = await getUserInfo()

  if (!data || error) {
    return <ErrorState error={error} />
  }

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent user={data} />
    </Suspense>
  )
}

// ❌ Wrong - Client component for data fetching
"use client"
export default function Dashboard() {
  const [data, setData] = useState(null)
  useEffect(() => { /* fetch data */ }, [])
}
```

#### Props Patterns

```typescript
// ✅ Correct - Pass entire objects
<UserProfile user={user} />

// ❌ Wrong - Extracting individual properties
<UserProfile
  id={user.id}
  name={user.name}
  email={user.email}
/>
```

### Styling Guidelines

#### Use Semantic Tailwind Classes

```tsx
// ✅ Correct - Semantic color classes
<div className="text-muted-foreground bg-card">

// ❌ Wrong - Direct color classes
<div className="text-gray-600 bg-white">
```

#### Custom Colors

Add new colors to the Tailwind config to support dark/light mode:

```javascript
// tailwind.config.js
colors: {
  brand: {
    DEFAULT: "hsl(var(--brand))",
    foreground: "hsl(var(--brand-foreground))",
  }
}
```

### Data Fetching Patterns

#### Server Components

```typescript
// ✅ Correct - Fetch in server component
export default async function AgentsList() {
  const { data: agents, error } = await getAgents()

  return <AgentsGrid agents={agents} />
}
```

#### Client-Side Fetching

```typescript
// ✅ Correct - Use fetchWithAuthClient for protected routes
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

const response = await fetchWithAuthClient("/api/agents")
```

### UI Component Standards

- Use shadcn/ui components from `@/components/ui/**`
- Handle loading states with the `loading` boolean prop on Button
- Implement proper error boundaries for error handling
- Add loading skeletons for all async components

## Backend Services

### Agent API (Go)

#### Directory Structure

```
agent-api/
├── api/          # HTTP handlers
├── middleware/   # Auth, logging, etc.
├── models/       # Data structures
├── services/     # Business logic
└── main.go       # Entry point
```

#### Service Pattern

```go
// ✅ Correct service structure
type AgentService struct {
    sigmaApiUrl string
    sigmaSecret string
}

func NewAgentService(sigmaApiUrl, sigmaSecret string) *AgentService {
    return &AgentService{
        sigmaApiUrl: sigmaApiUrl,
        sigmaSecret: sigmaSecret,
    }
}
```

#### Error Handling

```go
// ✅ Correct - Structured error response
if err != nil {
    log.Printf("Error creating agent: %v", err)
    http.Error(w, "Failed to create agent", http.StatusInternalServerError)
    return
}
```

### Express API (TypeScript)

#### Route Organization

```
express-api/src/
├── routes/           # API endpoints
├── character/        # Character generation logic
├── crm/             # CRM integrations
├── stripe/          # Payment processing
└── utils/           # Shared utilities
```

#### Route Pattern

```typescript
// ✅ Correct - Async route handler with error handling
router.post("/create", async (req, res) => {
  try {
    const validated = createSchema.parse(req.body)
    const result = await createEntity(validated)

    res.json({ success: true, data: result })
  } catch (error) {
    console.error("Create failed:", error)
    res.status(500).json({ success: false, error: "Internal error" })
  }
})
```

### Sigma Engine

#### Authentication Middleware

```typescript
// All requests must include X-Sigma-Secret header
app.use((req, res, next) => {
  const apiKey = req.get("X-Sigma-Secret")

  if (!apiKey || apiKey !== process.env.SIGMA_SECRET) {
    console.warn({
      message: "UNAUTHORIZED ACCESS ATTEMPT",
      timestamp: new Date().toISOString(),
      ip: req.ip,
      path: req.path,
    })
    return res.status(403).json({ message: "Forbidden" })
  }

  next()
})
```

## Authentication & Security

### Frontend Authentication

#### Middleware Pattern

```typescript
// middleware.ts
const supabase = createServerClient(...)
const user = await supabase.auth.getUser()

// Route protection
if (!user.data.user) {
  return NextResponse.redirect("/accounts/sign-in")
}
```

#### Fetch with Auth

```typescript
// Server-side fetching
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"

// Client-side fetching
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"
```

### Backend Authentication

#### Go Middleware

```go
// JWT validation for user routes
func AuthMiddleware(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        token := extractToken(r.Header.Get("Authorization"))
        if !validateJWT(token) {
            http.Error(w, "Unauthorized", http.StatusUnauthorized)
            return
        }
        next.ServeHTTP(w, r)
    })
}
```

#### Service-to-Service Auth

- `X-Express-Secret` for Express API
- `X-Sigma-Secret` for Sigma Engine
- Bearer tokens for user authentication

### Security Best Practices

1. Store all secrets in environment variables
2. Use encryption for sensitive data (passwords, tokens)
3. Implement proper CORS policies
4. Validate all input with Zod schemas
5. Use Supabase RLS for database security

## Error Handling

### Frontend Error Patterns

#### Data Fetching

```typescript
// ✅ Correct - Consistent error/data pattern
export async function getUserInfo() {
  try {
    const user = await db.query.users.findFirst(...)
    if (!user) {
      return { data: null, error: "User not found" }
    }
    return { data: user, error: null }
  } catch (error) {
    console.error("Error fetching user:", error)
    return { data: null, error: "Failed to fetch user" }
  }
}

// Usage
const { data, error } = await getUserInfo()
if (!data || error) {
  return <ErrorState error={error} />
}
```

#### Error Boundaries

```typescript
// ✅ Use error.tsx for page-level errors
export default function Error({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    errorReporter.logError(error, "page-error")
  }, [error])

  return <ErrorUI error={error} reset={reset} />
}
```

### Backend Error Patterns

#### Express API

```typescript
// ✅ Correct - Structured error responses
try {
  const result = await operation()
  res.json({ success: true, data: result })
} catch (error) {
  logger.error("Operation failed:", error)
  res.status(500).json({
    success: false,
    error: "Operation failed",
    code: "OPERATION_FAILED",
  })
}
```

#### Error Codes

```typescript
// Use consistent error codes
export const ERROR_CODES = {
  // 4xx - Client errors
  INVALID_INPUT: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,

  // 5xx - Server errors
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
}
```

## Testing Standards

### Unit Testing

```typescript
// ✅ Test file naming
getUserInfo.test.ts // Matches getUserInfo.ts

// ✅ Test structure
describe("getUserInfo", () => {
  it("should return user data when user exists", async () => {
    const result = await getUserInfo()
    expect(result.data).toBeDefined()
    expect(result.error).toBeNull()
  })

  it("should return error when user not found", async () => {
    const result = await getUserInfo()
    expect(result.data).toBeNull()
    expect(result.error).toBe("User not found")
  })
})
```

### Integration Testing

- Test API endpoints with real database connections
- Use test fixtures for consistent data
- Clean up test data after each test

## Performance Guidelines

### Frontend Optimization

#### Code Splitting

```typescript
// ✅ Dynamic imports for heavy components
const HeavyComponent = dynamic(() => import("./HeavyComponent"), {
  loading: () => <Skeleton />,
})
```

#### Parallel Data Fetching

```typescript
// ✅ Fetch data in parallel
const [users, agents, analytics] = await Promise.all([getUsers(), getAgents(), getAnalytics()])
```

### Database Optimization

#### Indexes

```sql
-- Add indexes for frequently queried columns
CREATE INDEX idx_agents_user_id ON agents(user_id);
CREATE INDEX idx_posts_created_at ON posts(created_at DESC);
```

#### Query Optimization

```typescript
// ✅ Select only needed columns
const users = await db.query.users.findMany({
  columns: {
    id: true,
    email: true,
    name: true,
  },
})
```

### Caching Strategies

1. Use React Query for client-side caching
2. Implement Redis for session management
3. Use CDN for static assets
4. Enable Next.js ISR for static pages

## Git Workflow & PR Standards

### Branch Naming

```
feature/add-user-dashboard
fix/agent-start-error
refactor/database-schema
docs/update-readme
```

### Commit Messages

```
feat: add user dashboard with analytics
fix: resolve agent startup timeout issue
refactor: migrate to new database schema
docs: update installation instructions
```

### PR Requirements

1. **Title**: Clear description of changes
2. **Description**:
   - Problem being solved
   - Solution approach
   - Breaking changes (if any)
   - Testing performed
3. **Checklist**:
   - [ ] Tests pass
   - [ ] Type checking passes
   - [ ] Linting passes
   - [ ] Documentation updated
   - [ ] Database migrations generated (if schema changed)

### Code Review Standards

- All PRs require at least one approval
- Address all review comments
- Keep PRs focused and small
- Include screenshots for UI changes

## Migration Checklist

When making changes, ensure you:

- [ ] Follow file naming conventions
- [ ] Use Drizzle type inference (no manual types)
- [ ] Generate migrations for schema changes
- [ ] Add proper error handling
- [ ] Include loading states
- [ ] Test on both light and dark themes
- [ ] Update relevant documentation
- [ ] Add appropriate logging
- [ ] Consider performance implications
- [ ] Review security implications

## Environment Variables

### Required Variables

```env
# Database
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE=
SUPABASE_JWT_SECRET=

# APIs
EXPRESS_API_URL=
SIGMA_URL=
NEXT_PUBLIC_GO_API_URL=

# Secrets
EXPRESS_SECRET=
SIGMA_SECRET=
SCRAPER_SECRET=

# Third-party
ANTHROPIC_API_KEY=
STRIPE_SK=
```

### Environment-Specific

- Use `.env.local` for local development
- Use Vercel environment variables for production
- Never commit `.env` files

## Monitoring & Logging

### Logging Standards

```typescript
// ✅ Structured logging
logger.info("User action", {
  userId: user.id,
  action: "create_agent",
  timestamp: new Date().toISOString(),
})

// ❌ Avoid console.log in production
console.log("User created agent")
```

### Error Reporting

- Use Sentry for production error tracking
- Include context with errors
- Set up alerts for critical errors

## Conclusion

This guide represents the core standards and practices for the Squib codebase. When in doubt:

1. **Prefer type inference over manual types**
2. **Use server components by default**
3. **Follow established patterns in the codebase**
4. **Prioritize security and performance**
5. **Keep the database as the source of truth**

Remember: The goal is to maintain a clean, consistent, and scalable codebase that enables rapid development while ensuring reliability and security.
