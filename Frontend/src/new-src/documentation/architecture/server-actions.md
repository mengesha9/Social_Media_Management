# Server Actions

This guide documents the usage of Next.js Server Actions in the `new-src` codebase, providing developers with the patterns and best practices to follow when working with server-side code.

## Table of Contents

- [Introduction](#introduction)
- [Server Action Structure](#server-action-structure)
- [Response Patterns](#response-patterns)
- [Error Handling](#error-handling)
- [Authentication and Authorization](#authentication-and-authorization)
- [Data Validation](#data-validation)
- [Optimistic Updates](#optimistic-updates)
- [Common Patterns](#common-patterns)

## Introduction

Server Actions are a Next.js feature that allows developers to define server-side functions that can be called directly from client components. In our architecture, Server Actions serve as the primary method for:

- Fetching data from databases or external APIs
- Performing mutations (create, update, delete operations)
- Handling authentication and authorization
- Processing form submissions
- Executing business logic that requires server-side resources

Server Actions are defined in files with the `"use server"` directive at the top, either in separate files or within server components.

## Server Action Structure

### Basic Structure

```typescript
"use server"

import { db } from "@/new-src/db";
import { validateServerEnvVars } from "@/new-src/utils/env";

/**
 * Creates a new agent for the user
 * 
 * @param {object} params - The agent creation parameters
 * @returns {Promise<StandardResponse<AgentSchema>>} The created agent or error
 */
export async function createAgent(params: {
  name: string;
  userId: string;
  settings?: AgentSettings;
}): Promise<{
  success: boolean;
  error?: string;
  data?: AgentSchema;
}> {
  try {
    // Validate environment variables first
    await validateServerEnvVars();
    
    // Input validation
    if (!params.name) {
      return {
        success: false,
        error: "Agent name is required"
      };
    }
    
    // Database operation
    const agent = await db.agents.create({
      data: {
        name: params.name,
        userId: params.userId,
        settings: params.settings || {},
      }
    });
    
    // Return success response
    return {
      success: true,
      data: agent
    };
  } catch (error) {
    // Error handling
    console.error("Error creating agent:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "An unexpected error occurred"
    };
  }
}
```

### File Organization

Server Actions are typically organized in the `/actions` directory, with files grouped by domain or feature:

- `/actions/auth.ts`: Authentication-related actions
- `/actions/agent.ts`: Agent-related actions
- `/actions/subscription.ts`: Subscription-related actions

For larger features, actions may be further organized into subdirectories with an `index.ts` file exporting all actions.

## Response Patterns

All Server Actions should return a consistent response pattern to facilitate error handling and type safety on the client side.

### Standard Response Type

```typescript
/**
 * Generic interface for all server action responses
 * @interface StandardResponse
 * @template T - The type of data returned on success
 * @property {boolean} success - Whether the operation was successful
 * @property {string} [error] - Error message in case of failure
 * @property {T} [data] - The data returned on success
 */
export interface StandardResponse<T> {
  success: boolean;
  error?: string;
  data?: T;
}
```

### Success Response

```typescript
return {
  success: true,
  data: result
};
```

### Error Response

```typescript
return {
  success: false,
  error: "Descriptive error message"
};
```

## Error Handling

Server Actions should handle errors comprehensively to prevent uncaught exceptions and provide meaningful feedback to users.

### Try-Catch Pattern

```typescript
export async function fetchUserData(userId: string): Promise<StandardResponse<UserData>> {
  try {
    // Implementation...
  } catch (error) {
    console.error("Error fetching user data:", error);
    
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "An unexpected error occurred"
    };
  }
}
```

### Specific Error Handling

For known error conditions, provide specific error messages:

```typescript
try {
  // Database operations
} catch (dbError) {
  // Handle specific database errors
  if (dbError instanceof Prisma.PrismaClientKnownRequestError) {
    if (dbError.code === 'P2002') {
      return {
        success: false,
        error: "An agent with this name already exists"
      };
    }
  }
  
  // Re-throw for general handling
  throw dbError;
}
```

## Authentication and Authorization

Server Actions that access protected resources should include authentication and authorization checks.

### Authentication Check

```typescript
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/new-src/config/auth";

export async function updateUserProfile(data: UserProfileUpdate): Promise<StandardResponse<UserData>> {
  try {
    // Get the current session
    const session = await getServerSession(authOptions);
    
    // Check if user is authenticated
    if (!session || !session.user) {
      return {
        success: false,
        error: "Authentication required"
      };
    }
    
    // Continue with the action...
  } catch (error) {
    // Error handling...
  }
}
```

### Authorization Check

```typescript
export async function deleteAgent(agentId: string): Promise<StandardResponse<void>> {
  try {
    // Get the current session
    const session = await getServerSession(authOptions);
    
    // Check if user is authenticated
    if (!session || !session.user) {
      return {
        success: false,
        error: "Authentication required"
      };
    }
    
    // Check if the agent belongs to the user
    const agent = await db.agents.findUnique({
      where: { id: agentId }
    });
    
    if (!agent) {
      return {
        success: false,
        error: "Agent not found"
      };
    }
    
    if (agent.userId !== session.user.id) {
      return {
        success: false,
        error: "Not authorized to delete this agent"
      };
    }
    
    // Continue with the deletion...
  } catch (error) {
    // Error handling...
  }
}
```

## Data Validation

Server Actions should validate input data before processing it:

### Inline Validation

```typescript
export async function createAgent(params: CreateAgentParams): Promise<StandardResponse<AgentSchema>> {
  try {
    // Validate required fields
    if (!params.name) {
      return {
        success: false,
        error: "Agent name is required"
      };
    }
    
    if (params.name.length < 3) {
      return {
        success: false,
        error: "Agent name must be at least 3 characters"
      };
    }
    
    // Continue with the action...
  } catch (error) {
    // Error handling...
  }
}
```

### Schema-Based Validation

For complex validation, use a schema validation library like Zod:

```typescript
import { z } from "zod";

// Define the validation schema
const CreateAgentSchema = z.object({
  name: z.string().min(3, "Name must be at least 3 characters"),
  description: z.string().optional(),
  settings: z.object({
    model: z.string(),
    temperature: z.number().min(0).max(1).default(0.7)
  }).optional()
});

export async function createAgent(params: unknown): Promise<StandardResponse<AgentSchema>> {
  try {
    // Validate the input against the schema
    const validationResult = CreateAgentSchema.safeParse(params);
    
    if (!validationResult.success) {
      return {
        success: false,
        error: validationResult.error.errors[0].message || "Invalid input"
      };
    }
    
    const validParams = validationResult.data;
    
    // Continue with the action using validated data...
  } catch (error) {
    // Error handling...
  }
}
```

## Optimistic Updates

For a better user experience, client components can implement optimistic updates when calling Server Actions:

### Server Action

```typescript
"use server"

export async function toggleAgentStatus(agentId: string, isActive: boolean): Promise<StandardResponse<{ isActive: boolean }>> {
  try {
    // Update the agent status in the database
    await db.agents.update({
      where: { id: agentId },
      data: { isActive }
    });
    
    return {
      success: true,
      data: { isActive }
    };
  } catch (error) {
    console.error("Error toggling agent status:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update agent status"
    };
  }
}
```

### Client Component with Optimistic Update

```tsx
"use client"

import { useState } from "react";
import { toggleAgentStatus } from "@/new-src/actions/agent";

export function AgentStatusToggle({ agent }) {
  const [isActive, setIsActive] = useState(agent.isActive);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  async function handleToggle() {
    setError(null);
    setIsPending(true);
    
    // Optimistically update the UI
    const previousValue = isActive;
    setIsActive(!isActive);
    
    try {
      // Call the server action
      const response = await toggleAgentStatus(agent.id, !isActive);
      
      if (!response.success) {
        // Revert the optimistic update on error
        setIsActive(previousValue);
        setError(response.error || "Failed to update status");
      }
    } catch (err) {
      // Handle unexpected errors
      setIsActive(previousValue);
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsPending(false);
    }
  }
  
  return (
    <div>
      <button 
        onClick={handleToggle} 
        disabled={isPending}
      >
        {isActive ? "Deactivate" : "Activate"}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
```

## Common Patterns

### Data Fetching with Caching

```typescript
import { cache } from "react";

// This action is cached by Next.js
export const fetchAgentById = cache(async (agentId: string): Promise<StandardResponse<AgentSchema>> => {
  try {
    const agent = await db.agents.findUnique({
      where: { id: agentId }
    });
    
    if (!agent) {
      return {
        success: false,
        error: "Agent not found"
      };
    }
    
    return {
      success: true,
      data: agent
    };
  } catch (error) {
    console.error("Error fetching agent:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch agent"
    };
  }
});
```

### Form Handling

```typescript
"use server"

import { redirect } from "next/navigation";

export async function processContactForm(formData: FormData): Promise<StandardResponse<{ messageId: string }>> {
  try {
    // Extract and validate form data
    const name = formData.get("name") as string;
    const email = formData.get("email") as string;
    const message = formData.get("message") as string;
    
    if (!name || !email || !message) {
      return {
        success: false,
        error: "All fields are required"
      };
    }
    
    // Process the form data (e.g., send email, store in database)
    const messageId = await submitContactMessage({ name, email, message });
    
    return {
      success: true,
      data: { messageId }
    };
  } catch (error) {
    console.error("Error processing contact form:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to submit message"
    };
  }
}

// Special action that redirects after form submission
export async function processContactFormWithRedirect(formData: FormData) {
  const result = await processContactForm(formData);
  
  if (result.success) {
    // Redirect on success
    redirect("/contact/thank-you");
  } else {
    // Return the error for display
    return result;
  }
}
```

### Progressive Enhancement

Server Actions support progressive enhancement, allowing forms to work even without JavaScript:

```tsx
// Server Component
export default function ContactPage() {
  return (
    <form action={processContactFormWithRedirect}>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" required />
      
      <label htmlFor="email">Email</label>
      <input id="email" name="email" type="email" required />
      
      <label htmlFor="message">Message</label>
      <textarea id="message" name="message" required></textarea>
      
      <button type="submit">Send Message</button>
    </form>
  );
}
``` 