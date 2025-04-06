# Data Flow

This guide describes the data flow patterns in the `new-src` codebase, explaining how data moves through the application and how different parts of the system interact.

## Table of Contents

- [Core Data Flow Principles](#core-data-flow-principles)
- [Server-side Data Flow](#server-side-data-flow)
- [Client-side Data Flow](#client-side-data-flow)
- [Data Fetching Patterns](#data-fetching-patterns)
- [State Updates and Mutations](#state-updates-and-mutations)
- [Data Flow Between Components](#data-flow-between-components)
- [Best Practices](#best-practices)

## Core Data Flow Principles

The `new-src` codebase follows these fundamental principles for data flow:

1. **Server-First Approach**: Data operations begin on the server whenever possible
2. **Unidirectional Flow**: Data flows down the component tree, events flow up
3. **Type Safety**: All data interactions are type-safe
4. **Centralized Actions**: Server actions are the central point for data operations
5. **Minimal Client State**: Client-side state is kept to a minimum

## Server-side Data Flow

### Database to Server Actions

The primary data flow begins at the database layer and moves through server actions:

```
Database → DB Client → Server Actions → Server/Client Components
```

1. **Database Layer**: The database stores all persistent data
2. **DB Client**: The DB client (Supabase/Prisma) provides a type-safe interface to the database
3. **Server Actions**: Server actions fetch, transform, and validate data
4. **Components**: Components receive and render the data

### Example Flow

```typescript
// 1. Server Action
"use server"

import { db } from "@/new-src/db";

export async function fetchUserAgents(userId: string) {
  try {
    // 2. Database Query
    const agents = await db.agents.findMany({
      where: { userId }
    });
    
    // 3. Data Transformation
    const enhancedAgents = await Promise.all(
      agents.map(async (agent) => {
        const stats = await getAgentStats(agent.id);
        return { ...agent, stats };
      })
    );
    
    // 4. Return Response
    return {
      success: true,
      data: enhancedAgents
    };
  } catch (error) {
    console.error("Error fetching user agents:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch agents"
    };
  }
}

// 5. Server Component
export default async function AgentsPage({ params }: { params: { userId: string } }) {
  // 6. Call Server Action
  const response = await fetchUserAgents(params.userId);
  
  if (!response.success) {
    return <ErrorDisplay message={response.error} />;
  }
  
  // 7. Pass Data to Client Component
  return <AgentsList agents={response.data} />;
}
```

## Client-side Data Flow

### Server-Initialized Client State

Client-side state is often initialized with server data and then managed locally:

```
Server Data → Client Component Props → React State → UI Rendering
```

```tsx
"use client"

import { useState, useEffect } from "react";
import { AgentTypes } from "@/new-src/actions/types";

// 1. Component receives server data via props
export function AgentsList({ agents: initialAgents }: { 
  agents: AgentTypes.AgentSchema[] 
}) {
  // 2. Initialize client state with server data
  const [agents, setAgents] = useState(initialAgents);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  
  // 3. Derive additional state
  const selectedAgent = agents.find(agent => agent.id === selectedAgentId) || null;
  
  // 4. UI Rendering
  return (
    <div className="agents-container">
      <div className="agents-list">
        {agents.map(agent => (
          <AgentCard 
            key={agent.id}
            agent={agent}
            isSelected={agent.id === selectedAgentId}
            onSelect={() => setSelectedAgentId(agent.id)}
          />
        ))}
      </div>
      
      {selectedAgent && (
        <AgentDetails agent={selectedAgent} />
      )}
    </div>
  );
}
```

### Client-side Updates

Client-side state can be updated in response to user actions:

```
User Action → Event Handler → State Update → UI Update → Server Action (optional)
```

## Data Fetching Patterns

### 1. Server Component Data Fetching

```tsx
// Server Component
export default async function DashboardPage() {
  // Data fetching happens on the server
  const userData = await fetchUserData();
  const metrics = await fetchUserMetrics();
  
  // Pass data to client components
  return (
    <Dashboard 
      userData={userData} 
      metrics={metrics} 
    />
  );
}
```

### 2. Client Component Data Fetching with useEffect

```tsx
"use client"

import { useEffect } from "react";
import { useFetchingState } from "@/new-src/hooks/use-fetching-state";
import { fetchAgentActivities } from "@/new-src/actions/agent";

export function AgentActivities({ agentId }: { agentId: string }) {
  const { 
    data: activities, 
    isLoading, 
    error, 
    setIsLoading, 
    setData, 
    setError 
  } = useFetchingState();
  
  useEffect(() => {
    async function loadActivities() {
      setIsLoading(true);
      
      try {
        const response = await fetchAgentActivities(agentId);
        
        if (!response.success) {
          setError(new Error(response.error || "Failed to load activities"));
          return;
        }
        
        setData(response.data);
      } catch (error) {
        setError(error instanceof Error ? error : new Error("Failed to load activities"));
      } finally {
        setIsLoading(false);
      }
    }
    
    loadActivities();
  }, [agentId, setData, setIsLoading, setError]);
  
  // Render based on state
  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorMessage message={error.message} />;
  if (!activities || activities.length === 0) return <EmptyState />;
  
  return (
    <div className="activities">
      {activities.map(activity => (
        <ActivityItem key={activity.id} activity={activity} />
      ))}
    </div>
  );
}
```

### 3. On-Demand Data Fetching

```tsx
"use client"

import { useState } from "react";
import { fetchAgentDetails } from "@/new-src/actions/agent";

export function AgentDetailsButton({ agentId }: { agentId: string }) {
  const [details, setDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  
  async function handleLoadDetails() {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetchAgentDetails(agentId);
      
      if (!response.success) {
        setError(response.error || "Failed to load details");
        return;
      }
      
      setDetails(response.data);
    } catch (error) {
      setError(error instanceof Error ? error.message : "An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  }
  
  return (
    <div>
      <button onClick={handleLoadDetails} disabled={isLoading}>
        {isLoading ? "Loading..." : "Load Details"}
      </button>
      
      {error && <div className="error">{error}</div>}
      
      {details && (
        <div className="details">
          {/* Render details */}
        </div>
      )}
    </div>
  );
}
```

## State Updates and Mutations

### Form Submission and Data Mutations

```tsx
"use client"

import { useState, FormEvent } from "react";
import { createAgent } from "@/new-src/actions/agent";

export function CreateAgentForm({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    
    try {
      // 1. Call server action with form data
      const response = await createAgent({
        name,
        description
      });
      
      // 2. Handle server response
      if (!response.success) {
        setError(response.error || "Failed to create agent");
        return;
      }
      
      // 3. Reset form on success
      setName("");
      setDescription("");
      
      // 4. Notify parent component
      onSuccess();
    } catch (err) {
      // 5. Handle client-side errors
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }
  
  return (
    <form onSubmit={handleSubmit}>
      {/* Form fields */}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating..." : "Create Agent"}
      </button>
      {error && <div className="error">{error}</div>}
    </form>
  );
}
```

### Optimistic Updates

For better user experience, implement optimistic updates:

```tsx
"use client"

import { useState } from "react";
import { toggleAgentStatus } from "@/new-src/actions/agent";

export function AgentStatusToggle({ agent, onStatusChange }: { 
  agent: AgentSchema;
  onStatusChange: (isActive: boolean) => void;
}) {
  const [isActive, setIsActive] = useState(agent.isActive);
  const [isPending, setIsPending] = useState(false);
  
  async function handleToggle() {
    setIsPending(true);
    
    // 1. Store previous value for rollback
    const previousValue = isActive;
    
    // 2. Optimistically update UI
    setIsActive(!isActive);
    onStatusChange(!isActive);
    
    try {
      // 3. Call server action
      const response = await toggleAgentStatus(agent.id, !isActive);
      
      // 4. Revert on error
      if (!response.success) {
        setIsActive(previousValue);
        onStatusChange(previousValue);
        // Show error notification
      }
    } catch (error) {
      // 5. Revert on exception
      setIsActive(previousValue);
      onStatusChange(previousValue);
      // Show error notification
    } finally {
      setIsPending(false);
    }
  }
  
  return (
    <button onClick={handleToggle} disabled={isPending}>
      {isActive ? "Deactivate" : "Activate"}
    </button>
  );
}
```

## Data Flow Between Components

### Props Down, Events Up

Follow the "props down, events up" pattern for data flow between components:

```tsx
// Parent Component
function AgentManager() {
  const [agents, setAgents] = useState([]);
  
  // Event handler (receives data up from child)
  function handleAgentCreated(newAgent) {
    setAgents([...agents, newAgent]);
  }
  
  return (
    <div>
      {/* Pass data down as props */}
      <AgentsList agents={agents} />
      
      {/* Pass callback down as prop */}
      <CreateAgentForm onAgentCreated={handleAgentCreated} />
    </div>
  );
}
```

### Context for Widely Shared State

Use Context API for state that needs to be accessed by many components:

```tsx
// 1. Create context
const AgentContext = createContext();

// 2. Provider component
function AgentProvider({ children }) {
  const [selectedAgent, setSelectedAgent] = useState(null);
  
  return (
    <AgentContext.Provider value={{ selectedAgent, setSelectedAgent }}>
      {children}
    </AgentContext.Provider>
  );
}

// 3. Consumer components
function AgentSelector() {
  const { setSelectedAgent } = useContext(AgentContext);
  // Implementation...
}

function AgentDetails() {
  const { selectedAgent } = useContext(AgentContext);
  // Implementation...
}

// 4. Parent component
function AgentDashboard() {
  return (
    <AgentProvider>
      <AgentSelector />
      <AgentDetails />
    </AgentProvider>
  );
}
```

## Best Practices

1. **Minimize Client-side State**: Keep as much state on the server as possible

2. **Colocate State**: Keep state as close as possible to where it's used

3. **Use Server Components**: Prefer server components for data fetching

4. **Type Everything**: Ensure all data structures and function parameters are typed

5. **Consistent Error Handling**: Use consistent patterns for error handling

6. **Optimize Data Transfer**: Only fetch the data you need

7. **Batch Related Updates**: Group related state updates to minimize re-renders

8. **Prefer Composition Over Props Drilling**: Use component composition to avoid passing props through many layers

9. **Use Loading and Error States**: Always handle loading and error states in the UI

10. **Document Data Flows**: Document complex data flows for future developers
