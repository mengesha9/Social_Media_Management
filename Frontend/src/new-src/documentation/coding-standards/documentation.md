# Documentation Standards

Proper documentation is essential for maintaining a scalable and collaborative codebase. This guide outlines the documentation standards to follow when contributing to the `new-src` codebase.

## Table of Contents

- [General Principles](#general-principles)
- [JSDoc Standards](#jsdoc-standards)
- [Interface and Type Documentation](#interface-and-type-documentation)
- [Function Documentation](#function-documentation)
- [Component Documentation](#component-documentation)
- [Inline Comments](#inline-comments)
- [File Header Documentation](#file-header-documentation)

## General Principles

- **Be Clear and Concise**: Documentation should be clear, concise, and easy to understand.
- **Keep It Updated**: Documentation should be updated when code changes.
- **Document Why, Not What**: Focus on explaining why something is done a certain way, not just what it does.
- **Use Examples**: Provide examples for complex or non-obvious functionality.
- **Be Consistent**: Follow the same documentation style throughout the codebase.

## JSDoc Standards

JSDoc comments are used extensively throughout the codebase to document functions, interfaces, and classes. These comments are processed by IDEs to provide intellisense and type information.

### Basic JSDoc Format

```typescript
/**
 * Brief description of what the function/interface/class does
 *
 * Longer description if needed, explaining more details
 * or providing context on usage
 */
```

### JSDoc Tags

Use these common JSDoc tags to provide structured documentation:

- `@param`: Document function parameters
- `@returns`: Document return values
- `@throws`: Document exceptions that might be thrown
- `@example`: Provide usage examples
- `@interface`: Document interfaces
- `@property`: Document interface properties
- `@deprecated`: Mark deprecated features

## Interface and Type Documentation

Document interfaces and types with JSDoc comments that explain their purpose and properties:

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

/**
 * Response structure for the fetchCommonPageData function
 * @interface FetchCommonPageDataResponse
 * @property {boolean} success - Operation success indicator
 * @property {string} [error] - Error message in case of failure
 * @property {object} [data] - Result data when operation succeeds
 * @property {UserData} data.user - Complete user profile and related data
 * @property {AgentTypes.AgentSchema[]} data.agents - User's configured agents
 * @property {AgentTypes.AgentStatusSchema} data.agentStatus - Current runtime status of all agents
 * @property {AuthTypes.ProfileCompletion} data.completionStatus - User onboarding progress status
 */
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

## Function Documentation

Functions should be documented with JSDoc comments that explain their purpose, parameters, return values, and any exceptions they might throw:

```typescript
/**
 * Fetches common data required across multiple pages of the application
 * This is a core utility function that centralizes data fetching for user context
 * 
 * @param {FetchCommonPageDataOptions} options - Configuration options
 * @returns {Promise<FetchCommonPageDataResponse>} Standardized response with user data
 * @throws {Error} When unable to retrieve required user information
 * 
 * @example
 * // Fetch all user data
 * const response = await fetchCommonPageData();
 * 
 * // Fetch only basic user data without subscriptions or sessions
 * const basicResponse = await fetchCommonPageData({
 *   withSubscriptions: false,
 *   withAgentRuntimeSessions: false,
 *   withOngoingAgentRuntimeSessions: false
 * });
 */
export async function fetchCommonPageData({
  withSubscriptions = true,
  withAgentRuntimeSessions = true,
  withOngoingAgentRuntimeSessions = true,
}: FetchCommonPageDataOptions = {}): Promise<FetchCommonPageDataResponse> {
  // Implementation...
}
```

## Component Documentation

React components should be documented with JSDoc comments that explain their purpose, props, and any important behaviors:

```typescript
/**
 * AgentCard displays summary information for a single agent
 * 
 * @component
 * @param {object} props - Component props
 * @param {AgentTypes.AgentSchema} props.agent - The agent data to display
 * @param {boolean} [props.isSelected=false] - Whether the agent is currently selected
 * @param {(agent: AgentTypes.AgentSchema) => void} props.onSelect - Callback when the agent is selected
 * @returns {JSX.Element} Rendered component
 */
export function AgentCard({
  agent,
  isSelected = false,
  onSelect,
}: {
  agent: AgentTypes.AgentSchema;
  isSelected?: boolean;
  onSelect: (agent: AgentTypes.AgentSchema) => void;
}): JSX.Element {
  // Implementation...
}
```

## Inline Comments

Use inline comments to explain complex or non-obvious logic within function implementations:

```typescript
function calculateAgentMetrics(sessions: AgentSession[]): AgentMetrics {
  // Filter out inactive sessions
  const activeSessions = sessions.filter(session => 
    session.status !== 'terminated' && session.status !== 'failed'
  );
  
  // Calculate total duration across all sessions
  // We use reduce to sum up all durations, handling both completed and ongoing sessions
  const totalDuration = activeSessions.reduce((total, session) => {
    // For ongoing sessions, calculate duration up to now
    if (session.status === 'running') {
      const endTime = new Date();
      const startTime = new Date(session.startedAt);
      return total + (endTime.getTime() - startTime.getTime());
    }
    
    // For completed sessions, use the recorded duration
    return total + (session.duration || 0);
  }, 0);
  
  // Convert milliseconds to minutes for better readability
  const totalMinutes = Math.floor(totalDuration / (1000 * 60));
  
  // Return the calculated metrics
  return {
    totalSessions: sessions.length,
    activeSessions: activeSessions.length,
    totalMinutes,
    averageSessionLength: sessions.length > 0 ? totalMinutes / sessions.length : 0
  };
}
```

## File Header Documentation

Each file should begin with a JSDoc comment that explains the purpose of the file and provides any necessary context:

```typescript
/**
 * @file Authentication Server Actions
 * 
 * This file contains all server actions related to user authentication,
 * including login, registration, password reset, and session management.
 * 
 * These functions use the Supabase Auth API and should maintain consistent
 * error handling and response formats.
 * 
 * @module actions/auth
 */

"use server"

// Imports...
```

### Module Organization Comments

Use comments to organize sections within larger files:

```typescript
// =========================================================
// User Registration and Account Creation
// =========================================================

/**
 * Registers a new user with email and password
 */
export async function registerUser(...): Promise<...> {
  // Implementation...
}

// =========================================================
// Authentication and Session Management
// =========================================================

/**
 * Logs in a user with email and password
 */
export async function loginUser(...): Promise<...> {
  // Implementation...
}
``` 