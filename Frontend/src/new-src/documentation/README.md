# New-Src Directory Developer Documentation

## Overview

The `new-src` directory contains the core frontend architecture of the application, organized into logical modules for better maintainability and separation of concerns. This codebase follows a modern React/Next.js approach with server actions, strict TypeScript typing, and modular design patterns.

## Table of Contents

- [Directory Structure](#directory-structure)
- [Coding Standards](./coding-standards/README.md)
  - [Naming Conventions](./coding-standards/naming-conventions.md)
  - [TypeScript Usage](./coding-standards/typescript.md)
  - [Error Handling](./coding-standards/error-handling.md)
  - [Documentation Standards](./coding-standards/documentation.md)
- [Architecture Guides](./architecture/README.md)
  - [Server Actions](./architecture/server-actions.md)
  - [State Management](./architecture/state-management.md)
  - [Data Flow](./architecture/data-flow.md)
- [Component Guides](./components/README.md)
- [Contribution Guidelines](./contributing.md)
- [Development Workflow](./workflow.md)

## Directory Structure

The `new-src` directory is structured as follows:

### `/actions`
Server-side actions for data fetching and state mutations. Implements Next.js server actions pattern for type-safe server communication.

### `/db`
Database schema definitions and utility functions for database interactions.

### `/hooks`
Custom React hooks for reusable UI logic and state management.

### `/store`
State management utilities for client-side state.

### `/utils`
Utility functions and helpers used throughout the application.

### `/constants`
Constant values and enumerations used across the codebase.

## Core Design Principles

1. **Type Safety**: Extensive use of TypeScript interfaces and types to ensure type safety across the codebase.
2. **Separation of Concerns**: Clear separation between UI components, data fetching logic, and business logic.
3. **Documentation**: Comprehensive documentation through JSDoc comments and explicit typing.
4. **Error Handling**: Consistent error handling patterns with informative error messages.
5. **Performance**: Optimized data fetching with proper caching and loading states.

## Getting Started

To start developing with this codebase, please review the [Coding Standards](./coding-standards/README.md) and [Architecture Guides](./architecture/README.md) first to understand the project's patterns and conventions.
