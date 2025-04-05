# Architecture Overview

This section provides documentation on the architectural patterns and design decisions used in the `new-src` codebase.

## Table of Contents

- [Server Actions](./server-actions.md)
- [State Management](./state-management.md)
- [Data Flow](./data-flow.md)

## Core Architecture Principles

The `new-src` codebase follows a modern React/Next.js architecture with the following core principles:

### 1. Server-First Approach

The application uses Next.js server components and server actions as the primary method for data fetching and mutations. This approach provides several benefits:

- Improved security by keeping sensitive operations on the server
- Better performance by reducing client-side JavaScript
- Enhanced SEO through server-rendered content
- Type-safe data transfer between client and server

### 2. Clear Separation of Concerns

The codebase is organized around clear separation of concerns:

- **Server Actions**: Handles data fetching, mutations, and business logic
- **UI Components**: Focuses on rendering and user interactions
- **Hooks**: Manages client-side state and behaviors
- **Utilities**: Provides reusable helper functions

### 3. Type-Driven Development

TypeScript is used extensively to provide type safety and self-documenting code:

- Explicit interfaces for data structures
- Type-safe function parameters and return values
- Generic types for reusable patterns
- Namespaced types for organization

### 4. Consistent Data Flow

Data flows through the application in a consistent manner:

1. Server actions fetch or mutate data
2. Components consume server actions
3. UI state is managed through React hooks
4. Form state is handled with uniform validation patterns

### 5. Progressive Enhancement

The application is built with progressive enhancement in mind:

- Core functionality works without JavaScript
- Enhanced features are added when JavaScript is available
- Graceful degradation when features are not supported

## Architecture Diagram

```
┌────────────────────────────────────────────────────────────────┐
│                       Next.js Application                       │
├────────────────────────────────────────────────────────────────┤
│ ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐│
│ │   UI Components  │  │  Server Actions  │  │   Client Hooks   ││
│ │                  │  │                  │  │                  ││
│ │ - Pages          │  │ - Data Fetching  │  │ - State          ││
│ │ - Layouts        │  │ - Authentication │  │ - Effects        ││
│ │ - Components     │  │ - Validation     │  │ - Context        ││
│ └──────────────────┘  └──────────────────┘  └──────────────────┘│
│ ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐│
│ │   Type System    │  │ Utility Functions│  │  Error Handling  ││
│ │                  │  │                  │  │                  ││
│ │ - Interfaces     │  │ - Helpers        │  │ - Boundaries     ││
│ │ - Type Guards    │  │ - Formatters     │  │ - Response Types ││
│ │ - Generics       │  │ - Validators     │  │ - Logging        ││
│ └──────────────────┘  └──────────────────┘  └──────────────────┘│
└────────────────────────────────────────────────────────────────┘
           │                      │                     │
           ▼                      ▼                     ▼
┌────────────────┐      ┌────────────────┐     ┌────────────────┐
│   Database     │      │     APIs       │     │  Auth Service  │
└────────────────┘      └────────────────┘     └────────────────┘
```

## Technology Stack

- **Frontend Framework**: Next.js (App Router)
- **Language**: TypeScript
- **Styling**: CSS Modules / Tailwind CSS
- **State Management**: React Hooks / Context API
- **Data Fetching**: Server Actions
- **Authentication**: Supabase Auth
- **Database**: Supabase PostgreSQL

## Further Reading

For more details on specific aspects of the architecture, refer to the individual guides linked in the table of contents. 