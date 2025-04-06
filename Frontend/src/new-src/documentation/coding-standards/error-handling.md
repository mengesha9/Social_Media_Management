# Error Handling

Proper error handling is critical for maintaining a robust and user-friendly application. This guide outlines the standard error handling patterns used in the `new-src` codebase.

## Table of Contents

- [General Principles](#general-principles)
- [Standard Error Response Pattern](#standard-error-response-pattern)
- [Client-Side Error Handling](#client-side-error-handling)
- [Server-Side Error Handling](#server-side-error-handling)
- [Error Boundary Usage](#error-boundary-usage)
- [Error Logging](#error-logging)

## General Principles

- **Fail Gracefully**: Always handle errors in a way that provides a meaningful user experience.
- **Detailed Messages**: Include detailed error messages for debugging, but show user-friendly messages to end-users.
- **Consistent Structure**: Use a consistent error response structure throughout the application.
- **Error Recovery**: Provide ways for the application to recover from errors when possible.
- **Type Safety**: Leverage TypeScript for type-safe error handling.

## Standard Error Response Pattern

All server actions and data fetching functions should follow a consistent response pattern:

```typescript
interface StandardResponse<T> {
  success: boolean;
  error?: string;
  data?: T;
}
```

This pattern allows for consistent error handling throughout the application:

```typescript
export async function fetchUserData(): Promise<StandardResponse<UserData>> {
  try {
    // Implementation...
    return {
      success: true,
      data: userData
    };
  } catch (error) {
    console.error("Error fetching user data:", error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error occurred"
    };
  }
}
```

## Client-Side Error Handling

When calling server actions or making API requests from the client, follow these practices:

### Using Try-Catch Blocks

```typescript
async function handleSubmit() {
  try {
    const response = await createAgent(formData);
    
    if (!response.success) {
      // Handle error gracefully
      setError(response.error || "Failed to create agent");
      return;
    }
    
    // Handle success
    setAgent(response.data);
    showSuccessMessage("Agent created successfully");
  } catch (error) {
    // Handle unexpected errors
    setError(error instanceof Error ? error.message : "An unexpected error occurred");
    console.error("Error creating agent:", error);
  } finally {
    setIsLoading(false);
  }
}
```

### Using the `useFetchingState` Hook

For components that need to track loading and error states:

```typescript
function AgentList() {
  const { data, isLoading, error, setData, setIsLoading, setError } = 
    useFetchingState<AgentTypes.AgentSchema[]>();
  
  useEffect(() => {
    async function loadAgents() {
      setIsLoading(true);
      
      try {
        const response = await fetchAgents();
        
        if (!response.success) {
          setError(new Error(response.error || "Failed to load agents"));
          return;
        }
        
        setData(response.data);
      } catch (error) {
        setError(error instanceof Error ? error : new Error("Failed to load agents"));
      } finally {
        setIsLoading(false);
      }
    }
    
    loadAgents();
  }, [setData, setIsLoading, setError]);
  
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error.message} />;
  if (!data || data.length === 0) return <EmptyState />;
  
  return (
    <div>
      {data.map(agent => (
        <AgentCard key={agent.id} agent={agent} />
      ))}
    </div>
  );
}
```

## Server-Side Error Handling

For server-side code, including Next.js server actions:

### Detailed Error Handling

```typescript
export async function createAgent(data: AgentTypes.CreateAgentRequest): Promise<StandardResponse<AgentTypes.AgentSchema>> {
  try {
    // Validate input
    if (!data.name) {
      return {
        success: false,
        error: "Agent name is required"
      };
    }
    
    // Database operations
    try {
      const agent = await db.agents.create({
        data: {
          name: data.name,
          userId: data.userId,
          // other fields
        }
      });
      
      return {
        success: true,
        data: agent
      };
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
  } catch (error) {
    console.error("Error creating agent:", error);
    
    // Return a standardized error response
    return {
      success: false,
      error: error instanceof Error 
        ? error.message 
        : "An unexpected error occurred while creating the agent"
    };
  }
}
```

### Error Categorization

When appropriate, categorize errors to help with client-side handling:

```typescript
export type ErrorCode = 
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR';

interface EnhancedErrorResponse {
  success: false;
  error: string;
  code: ErrorCode;
  details?: Record<string, any>;
}

// Usage example
if (!isAuthorized) {
  return {
    success: false,
    error: "You are not authorized to perform this action",
    code: 'UNAUTHORIZED'
  };
}
```

## Error Boundary Usage

Use React Error Boundaries to catch and handle errors in the component tree:

```tsx
import { ErrorBoundary } from 'react-error-boundary';

function ErrorFallback({ error, resetErrorBoundary }) {
  return (
    <div role="alert">
      <p>Something went wrong:</p>
      <pre>{error.message}</pre>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      onReset={() => {
        // Reset app state here
      }}
    >
      <YourApplication />
    </ErrorBoundary>
  );
}
```

## Error Logging

For production environments, implement proper error logging:

```typescript
function logError(error: Error, context?: Record<string, any>) {
  // In development, just console.error
  if (process.env.NODE_ENV === 'development') {
    console.error(error);
    if (context) {
      console.error('Error context:', context);
    }
    return;
  }
  
  // In production, send to error logging service
  try {
    // Example using a hypothetical error logging service
    errorLoggingService.captureException(error, {
      extra: context,
      tags: {
        component: context?.component || 'unknown',
        action: context?.action || 'unknown'
      }
    });
  } catch (loggingError) {
    // Fallback if logging fails
    console.error('Failed to log error:', loggingError);
    console.error('Original error:', error);
  }
}
``` 