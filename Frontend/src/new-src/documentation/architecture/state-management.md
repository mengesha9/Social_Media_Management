# State Management

This guide outlines the state management patterns used in the `new-src` codebase, explaining how client-side state is handled and how it interacts with server-side data.

## Table of Contents

- [State Management Philosophy](#state-management-philosophy)
- [Local Component State](#local-component-state)
- [Custom Hooks](#custom-hooks)
- [Context API](#context-api)
- [Server State](#server-state)
- [Form State](#form-state)
- [Best Practices](#best-practices)

## State Management Philosophy

The `new-src` codebase follows a minimalist approach to state management, preferring to keep state as local as possible and only lifting it up when necessary. The primary state management tools are:

1. **React's built-in hooks** for local component state
2. **Custom hooks** for reusable state logic
3. **Context API** for shared state across components
4. **Server Components and Actions** for server-derived state

This approach avoids the complexity of global state management libraries while maintaining a predictable data flow.

## Local Component State

For component-specific state that doesn't need to be shared, use React's built-in `useState` and `useReducer` hooks:

### useState Example

```tsx
"use client"

import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);
  
  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={() => setCount(count + 1)}>Increment</button>
      <button onClick={() => setCount(count - 1)}>Decrement</button>
    </div>
  );
}
```

### useReducer Example

For more complex state logic:

```tsx
"use client"

import { useReducer } from "react";

// Define the state shape
interface CounterState {
  count: number;
  lastIncremented: Date | null;
  lastDecremented: Date | null;
}

// Define the action types
type CounterAction =
  | { type: "INCREMENT" }
  | { type: "DECREMENT" }
  | { type: "RESET" };

// Define the reducer function
function counterReducer(state: CounterState, action: CounterAction): CounterState {
  switch (action.type) {
    case "INCREMENT":
      return {
        ...state,
        count: state.count + 1,
        lastIncremented: new Date()
      };
    case "DECREMENT":
      return {
        ...state,
        count: state.count - 1,
        lastDecremented: new Date()
      };
    case "RESET":
      return {
        count: 0,
        lastIncremented: null,
        lastDecremented: null
      };
    default:
      return state;
  }
}

function AdvancedCounter() {
  const [state, dispatch] = useReducer(counterReducer, {
    count: 0,
    lastIncremented: null,
    lastDecremented: null
  });
  
  return (
    <div>
      <p>Count: {state.count}</p>
      <button onClick={() => dispatch({ type: "INCREMENT" })}>Increment</button>
      <button onClick={() => dispatch({ type: "DECREMENT" })}>Decrement</button>
      <button onClick={() => dispatch({ type: "RESET" })}>Reset</button>
      {state.lastIncremented && (
        <p>Last incremented: {state.lastIncremented.toLocaleString()}</p>
      )}
      {state.lastDecremented && (
        <p>Last decremented: {state.lastDecremented.toLocaleString()}</p>
      )}
    </div>
  );
}
```

## Custom Hooks

Custom hooks encapsulate state logic and make it reusable across components. The `new-src` codebase uses several custom hooks for common patterns:

### useFetchingState Hook

This hook manages loading, error, and data states for async operations:

```typescript
"use client"

import { useState, useCallback } from "react";

export function useFetchingState<T>() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<T | null>(null);
  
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
```

Usage example:

```tsx
"use client"

import { useEffect } from "react";
import { useFetchingState } from "@/new-src/hooks/use-fetching-state";
import { fetchAgents } from "@/new-src/actions/agent";
import { AgentTypes } from "@/new-src/actions/types";

function AgentList() {
  const { 
    data: agents, 
    isLoading, 
    error, 
    setIsLoading, 
    setData, 
    setError 
  } = useFetchingState<AgentTypes.AgentSchema[]>();
  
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
  
  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;
  if (!agents || agents.length === 0) return <div>No agents found</div>;
  
  return (
    <ul>
      {agents.map(agent => (
        <li key={agent.id}>{agent.name}</li>
      ))}
    </ul>
  );
}
```

### useAbortController Hook

This hook manages an AbortController for cancellable fetch requests:

```typescript
"use client"

import { useCallback, useEffect, useRef } from "react";

export function useAbortController() {
  const controllerRef = useRef<AbortController | null>(null);
  
  const createController = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    
    controllerRef.current = new AbortController();
    return controllerRef.current;
  }, []);
  
  const getSignal = useCallback(() => {
    if (!controllerRef.current) {
      createController();
    }
    return controllerRef.current!.signal;
  }, [createController]);
  
  const abort = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);
  
  useEffect(() => {
    return () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
      }
    };
  }, []);
  
  return {
    createController,
    getSignal,
    abort
  };
}
```

## Context API

For state that needs to be shared across multiple components without prop drilling, the `new-src` codebase uses React's Context API:

### Context Creation

```typescript
"use client"

import { createContext, useContext, useState, ReactNode } from "react";
import { AgentTypes } from "@/new-src/actions/types";

interface AgentContextState {
  selectedAgent: AgentTypes.AgentSchema | null;
  setSelectedAgent: (agent: AgentTypes.AgentSchema | null) => void;
  isAgentRunning: boolean;
  setIsAgentRunning: (isRunning: boolean) => void;
}

const AgentContext = createContext<AgentContextState | undefined>(undefined);

export function AgentProvider({ children, initialAgent = null }: { 
  children: ReactNode; 
  initialAgent?: AgentTypes.AgentSchema | null;
}) {
  const [selectedAgent, setSelectedAgent] = useState<AgentTypes.AgentSchema | null>(initialAgent);
  const [isAgentRunning, setIsAgentRunning] = useState(false);
  
  return (
    <AgentContext.Provider value={{
      selectedAgent,
      setSelectedAgent,
      isAgentRunning,
      setIsAgentRunning
    }}>
      {children}
    </AgentContext.Provider>
  );
}

export function useAgentContext() {
  const context = useContext(AgentContext);
  
  if (context === undefined) {
    throw new Error("useAgentContext must be used within an AgentProvider");
  }
  
  return context;
}
```

### Context Usage

```tsx
"use client"

import { useAgentContext } from "@/new-src/contexts/agent-context";
import { AgentTypes } from "@/new-src/actions/types";

function AgentSelector({ agents }: { agents: AgentTypes.AgentSchema[] }) {
  const { selectedAgent, setSelectedAgent } = useAgentContext();
  
  return (
    <div>
      <h2>Select an Agent</h2>
      <ul>
        {agents.map(agent => (
          <li 
            key={agent.id}
            className={selectedAgent?.id === agent.id ? "selected" : ""}
            onClick={() => setSelectedAgent(agent)}
          >
            {agent.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AgentDetails() {
  const { selectedAgent, isAgentRunning, setIsAgentRunning } = useAgentContext();
  
  if (!selectedAgent) {
    return <div>No agent selected</div>;
  }
  
  return (
    <div>
      <h2>{selectedAgent.name}</h2>
      <p>Status: {isAgentRunning ? "Running" : "Stopped"}</p>
      <button onClick={() => setIsAgentRunning(!isAgentRunning)}>
        {isAgentRunning ? "Stop Agent" : "Start Agent"}
      </button>
    </div>
  );
}

// Parent component that uses the provider
function AgentDashboard({ agents }: { agents: AgentTypes.AgentSchema[] }) {
  return (
    <AgentProvider>
      <div className="dashboard">
        <AgentSelector agents={agents} />
        <AgentDetails />
      </div>
    </AgentProvider>
  );
}
```

## Server State

For data that originates from the server, the `new-src` codebase uses server components and server actions:

### Server Component with State

```tsx
// This is a Server Component
import { fetchAgents } from "@/new-src/actions/agent";
import { AgentList } from "@/new-src/components/AgentList";

export default async function AgentsPage() {
  // This data fetching happens on the server
  const response = await fetchAgents();
  
  if (!response.success) {
    return <div>Error: {response.error}</div>;
  }
  
  const agents = response.data;
  
  // Pass the server-fetched data to a client component
  return <AgentList initialAgents={agents} />;
}
```

### Client Component with Server State

```tsx
"use client"

import { useState } from "react";
import { AgentTypes } from "@/new-src/actions/types";

interface AgentListProps {
  initialAgents: AgentTypes.AgentSchema[];
}

export function AgentList({ initialAgents }: AgentListProps) {
  // Initialize client state with server data
  const [agents, setAgents] = useState(initialAgents);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Filter agents based on client-side state
  const filteredAgents = agents.filter(agent => 
    agent.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  return (
    <div>
      <input
        type="text"
        placeholder="Search agents..."
        value={searchQuery}
        onChange={e => setSearchQuery(e.target.value)}
      />
      
      <ul>
        {filteredAgents.map(agent => (
          <li key={agent.id}>{agent.name}</li>
        ))}
      </ul>
    </div>
  );
}
```

## Form State

For form handling, the `new-src` codebase uses a combination of controlled components and form submission with server actions:

### Controlled Form

```tsx
"use client"

import { useState, FormEvent } from "react";
import { createAgent } from "@/new-src/actions/agent";
import { AgentTypes } from "@/new-src/actions/types";

interface CreateAgentFormProps {
  userId: string;
  onSuccess: (agent: AgentTypes.AgentSchema) => void;
}

export function CreateAgentForm({ userId, onSuccess }: CreateAgentFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    
    try {
      const response = await createAgent({
        name,
        description,
        userId
      });
      
      if (!response.success) {
        setError(response.error || "Failed to create agent");
        return;
      }
      
      // Clear form
      setName("");
      setDescription("");
      
      // Notify parent of success
      onSuccess(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }
  
  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="name">Agent Name</label>
        <input
          id="name"
          value={name}
          onChange={e => setName(e.target.value)}
          required
          disabled={isSubmitting}
        />
      </div>
      
      <div>
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          value={description}
          onChange={e => setDescription(e.target.value)}
          disabled={isSubmitting}
        />
      </div>
      
      {error && <div className="error">{error}</div>}
      
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating..." : "Create Agent"}
      </button>
    </form>
  );
}
```

### Form with useController Hook

For more complex forms, the `new-src` codebase uses a custom `useController` hook that integrates with server actions:

```typescript
"use client"

import { useState, useCallback } from "react";

export function useController<T, R>() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<R | null>(null);
  
  const execute = useCallback(async (
    action: (data: T) => Promise<{ success: boolean; error?: string; data?: R }>,
    actionData: T
  ) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await action(actionData);
      
      if (!response.success) {
        setError(response.error || "Operation failed");
        return { success: false, error: response.error };
      }
      
      setData(response.data || null);
      return { success: true, data: response.data };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred";
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setIsLoading(false);
    }
  }, []);
  
  return {
    isLoading,
    error,
    data,
    execute,
    reset: useCallback(() => {
      setIsLoading(false);
      setError(null);
      setData(null);
    }, [])
  };
}
```

Usage example:

```tsx
"use client"

import { useState, FormEvent } from "react";
import { useController } from "@/new-src/store/use-controller";
import { createAgent } from "@/new-src/actions/agent";
import { AgentTypes } from "@/new-src/actions/types";

export function CreateAgentFormWithController({ userId, onSuccess }: {
  userId: string;
  onSuccess: (agent: AgentTypes.AgentSchema) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  
  const {
    isLoading,
    error,
    execute
  } = useController<
    { name: string; description: string; userId: string },
    AgentTypes.AgentSchema
  >();
  
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    
    const result = await execute(createAgent, {
      name,
      description,
      userId
    });
    
    if (result.success && result.data) {
      setName("");
      setDescription("");
      onSuccess(result.data);
    }
  }
  
  return (
    <form onSubmit={handleSubmit}>
      {/* Form fields same as before */}
      {error && <div className="error">{error}</div>}
      <button type="submit" disabled={isLoading}>
        {isLoading ? "Creating..." : "Create Agent"}
      </button>
    </form>
  );
}
```

## Best Practices

Follow these best practices for state management in the `new-src` codebase:

1. **Keep state as local as possible**: Only lift state up when it truly needs to be shared.

2. **Use server components for data fetching**: Move as much data fetching as possible to server components.

3. **Derive state when possible**: Compute derived state instead of storing it.

   ```tsx
   // Instead of this:
   const [filteredAgents, setFilteredAgents] = useState([]);
   
   useEffect(() => {
     setFilteredAgents(agents.filter(agent => agent.name.includes(searchQuery)));
   }, [agents, searchQuery]);
   
   // Do this:
   const filteredAgents = agents.filter(agent => 
     agent.name.includes(searchQuery)
   );
   ```

4. **Use context sparingly**: Context is powerful but can make component reuse harder.

5. **Split complex state with useReducer**: For complex state logic, use `useReducer` instead of multiple `useState` calls.

6. **Create custom hooks for reusable state logic**: Encapsulate common state patterns in custom hooks.

7. **Maintain a unidirectional data flow**: State should flow down through props, and events should flow up through callbacks.

8. **Separate UI state from data state**: Keep UI-specific state (like form input values) separate from application data.

9. **Use immutable updates**: Always use immutable update patterns to avoid subtle bugs.

10. **Consider the performance impact**: Use `React.memo`, `useMemo`, and `useCallback` for computationally expensive operations. 