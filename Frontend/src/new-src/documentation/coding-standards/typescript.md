# TypeScript Usage

This guide outlines how TypeScript should be used in the `new-src` codebase to maintain type safety, improve code quality, and enhance developer experience.

## Table of Contents

- [General Principles](#general-principles)
- [Type Declarations](#type-declarations)
- [Function Typing](#function-typing)
- [Type Guards](#type-guards)
- [Generics](#generics)
- [Utility Types](#utility-types)
- [Enums and Constants](#enums-and-constants)

## General Principles

- **Strict Mode**: The codebase uses TypeScript with strict mode enabled. This ensures maximum type safety.
- **Explicit Typing**: Always provide explicit type annotations for function parameters and return types.
- **Avoid `any`**: Avoid using the `any` type whenever possible. Use proper types or `unknown` with type guards.
- **Namespace Organization**: Types are organized into namespaces to prevent pollution of the global namespace.

## Type Declarations

### Interfaces vs. Types

- Use `interface` for object shapes that might be extended or implemented
- Use `type` for union types, mapped types, or types that won't be extended
- Be consistent with existing patterns in the codebase

```typescript
// Interface for an object shape that might be extended
interface UserData {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  emailVerified: boolean;
}

// Type for a union
type LoginMethod = 'email' | 'google' | 'github';

// Type for a function signature
type ErrorHandler = (error: Error) => void;
```

### Organizing Type Declarations

- Group related types in namespaces to avoid name collisions
- Use descriptive namespaces that indicate the domain

```typescript
// Example from the codebase
export namespace AgentTypes {
  export interface AgentSchema {
    id: string;
    name: string;
    // ...other properties
  }

  export interface AgentStatusSchema {
    isRunning: boolean;
    lastActivity: string;
    // ...other properties
  }
}
```

### Documentation for Types

- Use JSDoc comments to describe types, especially complex ones
- Document optional properties and their default values

```typescript
/**
 * Options for fetching common page data across the application
 * @interface FetchCommonPageDataOptions
 * @property {boolean} [withSubscriptions=true] - Include user subscription information
 * @property {boolean} [withAgentRuntimeSessions=true] - Include all agent runtime sessions
 * @property {boolean} [withOngoingAgentRuntimeSessions=true] - Include only ongoing agent runtime sessions
 */
interface FetchCommonPageDataOptions {
  withSubscriptions?: boolean;
  withAgentRuntimeSessions?: boolean;
  withOngoingAgentRuntimeSessions?: boolean;
}
```

## Function Typing

- Always specify parameter types and return types
- Use descriptive type names for complex parameters or return values
- Document functions with JSDoc comments

```typescript
/**
 * Fetches common data required across multiple pages of the application
 * This is a core utility function that centralizes data fetching for user context
 * 
 * @param {FetchCommonPageDataOptions} options - Configuration options
 * @returns {Promise<FetchCommonPageDataResponse>} Standardized response with user data
 * @throws {Error} When unable to retrieve required user information
 */
export async function fetchCommonPageData({
  withSubscriptions = true,
  withAgentRuntimeSessions = true,
  withOngoingAgentRuntimeSessions = true,
}: FetchCommonPageDataOptions = {}): Promise<FetchCommonPageDataResponse> {
  // Implementation...
}
```

## Type Guards

Use type guards to narrow down types, especially when working with union types or `unknown` values:

```typescript
// Type guard for checking if an object is a valid UserData
function isUserData(obj: unknown): obj is UserData {
  if (!obj || typeof obj !== 'object') return false;
  
  const user = obj as Partial<UserData>;
  return (
    typeof user.id === 'string' &&
    typeof user.email === 'string' &&
    typeof user.emailVerified === 'boolean'
  );
}

// Using the type guard
function processUserData(data: unknown) {
  if (isUserData(data)) {
    // TypeScript now knows data is UserData
    console.log(data.email);
  } else {
    console.error('Invalid user data');
  }
}
```

## Generics

Use generics for creating reusable, type-safe components and functions:

```typescript
/**
 * Custom hook for managing fetching state with proper typing
 */
export function useFetchingState<T>() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<T | null>(null);
  
  // Reset function is type-safe
  const reset = useCallback(() => {
    setIsLoading(false);
    setError(null);
    setData(null);
  }, []);
  
  return {
    isLoading,
    setIsLoading,
    error,
    setError,
    data,
    setData,
    reset
  };
}

// Usage with specific type
const { data, isLoading } = useFetchingState<UserData>();
```

## Utility Types

TypeScript provides several utility types that can help make your code more robust:

- `Partial<T>`: Makes all properties of `T` optional
- `Required<T>`: Makes all properties of `T` required
- `Pick<T, K>`: Creates a type with only the properties `K` from `T`
- `Omit<T, K>`: Creates a type without the properties `K` from `T`
- `Record<K, T>`: Creates a type with properties of type `K` and values of type `T`

```typescript
// Example of using utility types
type UserDataUpdateRequest = Partial<Omit<UserData, 'id' | 'email'>>;

// This allows updating user data without changing id or email
const updateUserProfile = async (
  userId: string, 
  updateData: UserDataUpdateRequest
): Promise<StandardResponse<UserData>> => {
  // Implementation...
};
```

## Enums and Constants

- Use TypeScript enums for related values when you need both type checking and runtime values
- Use string literal unions with constants for values that don't need runtime representation

```typescript
// Enum example
enum AgentStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  ERROR = 'error',
  STOPPED = 'stopped'
}

// String literal union with constants
const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PREMIUM: 'premium',
  ENTERPRISE: 'enterprise'
} as const;

type SubscriptionTier = typeof SUBSCRIPTION_TIERS[keyof typeof SUBSCRIPTION_TIERS];
``` 