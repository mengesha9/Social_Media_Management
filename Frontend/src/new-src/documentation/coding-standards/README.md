# Coding Standards

This guide outlines the coding standards and best practices for the `new-src` codebase. Following these standards ensures consistency, readability, and maintainability across the project.

## Table of Contents

- [Naming Conventions](./naming-conventions.md)
- [TypeScript Usage](./typescript.md)
- [Error Handling](./error-handling.md)
- [Documentation Standards](./documentation.md)

## General Principles

### Code Organization

- Use a logical and consistent directory structure
- Group related files together
- Separate concerns: UI components, logic, and utilities should be in appropriate directories

### Formatting

- Use consistent indentation (2 spaces)
- Follow the ESLint and Prettier configurations
- Maintain consistent line lengths (recommended max 80 characters)
- Use meaningful whitespace to improve readability

### Comments

- Use JSDoc comments for functions, interfaces, and classes
- Include parameter descriptions, return types, and throw declarations
- Add inline comments for complex logic or non-obvious implementations
- Keep comments up-to-date with code changes

### Imports

- Group imports by category: external libraries, internal modules, types, etc.
- Keep imports alphabetized within each group
- Use absolute imports with aliases (`@/`) for internal modules
- Avoid unnecessary imports

## Common Patterns

### Error Handling

All functions should have proper error handling:

```typescript
try {
  // Function logic
} catch (error) {
  console.error("Descriptive error message:", error);
  
  return {
    success: false,
    error: error instanceof Error ? error.message : "Fallback error message",
  };
}
```

### Response Structure

Server actions should return a consistent response structure:

```typescript
interface StandardResponse<T> {
  success: boolean;
  error?: string;
  data?: T;
}
```

### Type Safety

- Use explicit typing for all function parameters and return values
- Define interfaces for complex objects
- Avoid using `any` type; use proper type guards and assertions instead
- Use generics for reusable components and functions

## Best Practices

1. **DRY (Don't Repeat Yourself)**: Extract common logic into reusable functions
2. **KISS (Keep It Simple, Stupid)**: Prefer simple, readable code over complex solutions
3. **YAGNI (You Aren't Gonna Need It)**: Don't add functionality until it's necessary
4. **Immutability**: Prefer immutable data structures and avoid direct mutations
5. **Single Responsibility**: Each function or component should have a single, well-defined purpose 