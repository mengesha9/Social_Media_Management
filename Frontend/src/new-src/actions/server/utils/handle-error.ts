"use server"

import { ActionError, ActionErrorResult } from './errors';

export async function handleActionError<T extends Record<string, unknown>>(
  error: unknown, 
  defaultValues: T
): Promise<ActionErrorResult<T>> {
  console.error(error);
  
  if (error instanceof ActionError) {
    return {
      success: false,
      error: error.message,
      ...defaultValues
    };
  }
  
  return {
    success: false,
    error: error instanceof Error ? error.message : 'An unknown error occurred',
    ...defaultValues
  };
} 