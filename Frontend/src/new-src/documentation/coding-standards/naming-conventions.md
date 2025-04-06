# Naming Conventions

Consistent naming conventions improve readability and make the codebase more maintainable. This guide outlines the naming standards to follow when contributing to the `new-src` codebase.

## Table of Contents

- [General Rules](#general-rules)
- [Files and Directories](#files-and-directories)
- [JavaScript/TypeScript](#javascripttypescript)
- [React Components](#react-components)
- [CSS/Styling](#cssstyling)

## General Rules

- Names should be descriptive and convey their purpose
- Avoid abbreviations unless they are widely understood (e.g., `id`, `url`)
- Be consistent with existing patterns in the codebase
- Prefer longer, more descriptive names over short, ambiguous ones

## Files and Directories

### Directory Names

- Use kebab-case for directory names: `new-src`, `coding-standards`
- Group related functionality: `/actions`, `/hooks`, `/utils`

### File Names

- Use kebab-case for file names: `use-abort-controller.ts`, `error-handling.md`
- For React components, use PascalCase: `ProfileCard.tsx`, `LoginForm.tsx`
- Use descriptive suffixes to indicate the file type or purpose:
  - Hooks: `use-abort-controller.ts`, `use-fetching-state.ts`
  - Types: `auth.types.ts`, `agent.types.ts`
  - Utils: `string.utils.ts`, `date.utils.ts`
  - Tests: `auth.test.ts`, `ProfileCard.test.tsx`

## JavaScript/TypeScript

### Variables and Functions

- Use camelCase for variables and function names: `fetchUserData`, `userProfile`
- Boolean variables should have a prefix that indicates their boolean nature: `isLoading`, `hasPermission`, `shouldRefresh`
- Use verb prefixes for functions that perform an action: `fetchData`, `validateInput`, `handleSubmit`

### Constants

- Use UPPER_SNAKE_CASE for constants: `MAX_RETRIES`, `API_URL`
- Group related constants in a single object with descriptive name:

```typescript
export const AGENT_LIMITS = {
  MAX_SESSIONS: 5,
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
  RETRY_ATTEMPTS: 3,
};
```

### Interfaces and Types

- Use PascalCase for interfaces and type aliases
- Suffix interfaces with descriptive nouns: `UserData`, `AgentConfig`
- Use consistent suffixes for related types:
  - Response types: `FetchUserDataResponse`, `CreateAgentResponse`
  - Props types: `ButtonProps`, `ProfileCardProps`
  - Schema types: `AgentSchema`, `UserSchema`

```typescript
interface FetchCommonPageDataOptions {
  withSubscriptions?: boolean;
  withAgentRuntimeSessions?: boolean;
  withOngoingAgentRuntimeSessions?: boolean;
}

interface FetchCommonPageDataResponse {
  success: boolean;
  error?: string;
  data?: {
    user: UserData;
    agents: AgentTypes.AgentSchema[];
    agentStatus: AgentTypes.AgentStatusSchema;
    completionStatus: AuthTypes.ProfileCompletion;
  };
}
```

## React Components

### Component Names

- Use PascalCase for component names: `UserProfile`, `AgentCard`
- Use descriptive, noun-based names that describe what the component renders or does

### Custom Hooks

- Prefix custom hooks with `use`: `useAbortController`, `useFetchingState`
- The name should describe the hook's purpose or the value it provides

```typescript
export function useAbortController() {
  // Implementation...
}

export function useFetchingState<T>() {
  // Implementation...
}
```

## CSS/Styling

### CSS Classes

- Use kebab-case for CSS class names: `button-primary`, `user-avatar`
- Follow a consistent naming convention like BEM (Block, Element, Modifier) if applicable:
  - Block: `card`
  - Element: `card__title`, `card__content`
  - Modifier: `card--large`, `card--highlighted`

### CSS Variables (CSS Custom Properties)

- Use kebab-case for CSS variables
- Prefix variables with their scope or purpose:

```css
:root {
  --color-primary: #3f51b5;
  --color-secondary: #f50057;
  --spacing-sm: 0.5rem;
  --spacing-md: 1rem;
  --font-size-heading: 1.5rem;
}
``` 