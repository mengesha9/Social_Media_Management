import type { inferAsyncReturnType } from "@trpc/server";

/**
 * Base tRPC context that includes user authentication information
 */
export interface TRPCContext {
  userId?: string;
  email?: string;
  isAdmin?: boolean;
}

/**
 * Type helper to infer context from createContext function
 */
export type Context = inferAsyncReturnType<() => Promise<TRPCContext>>;
