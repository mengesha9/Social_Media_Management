# Server-Side Functionality

This directory contains server-side functionality for the application. All code in this directory should follow these guidelines:

## Guidelines

1. Always include `"use server"` at the top of files containing server actions
2. Never import client-side only libraries in server code
3. Use proper error handling with try/catch
4. Keep authentication logic in server/auth.ts
5. Use server/utils for server-side utility functions
6. Ensure proper data validation before processing
7. Always use the server-side Supabase client (`@/lib/utils/supabase/server`) for database access
8. Use AbortController/AbortSignal for cancellable requests
9. Never expose sensitive information or server-side environment variables to the client
10. Use the `safeDbOperation` utility for database operations
11. Always validate environment variables using the `validateServerEnvVars` utility
12. Implement proper error classes and use the `handleActionError` utility

## Structure

- `index.ts` - Exports all server-side functionality
- `utils/` - Server utility functions
  - `db.ts` - Database utilities
  - `env.ts` - Environment variable utilities
- Server actions are organized in the `actions/server` directory by feature

## Usage

```typescript
// Import server components
import { yourServerAction, safeDbOperation, getServerEnvVar } from "@/new-src/server"

// Use in a client component with React Server Actions
export default function YourClientComponent() {
  const handleSubmit = async (formData: FormData) => {
    'use client'
    // Call server action from client component
    const result = await yourServerAction(formData)
    // Handle result...
  }
  
  return (
    <form action={handleSubmit}>
      {/* form fields */}
    </form>
  )
}
```

## Error Handling

All server actions should follow this pattern:

```typescript
"use server"

export async function serverAction() {
  try {
    // Implement action logic
    return { success: true, data: result }
  } catch (error) {
    // Use handleActionError to properly format the error response
    return handleActionError(error, { defaultValues })
  }
}
``` 