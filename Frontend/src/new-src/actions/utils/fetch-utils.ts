/**
 * Enhanced fetch utility with abort control
 */
export async function fetchWithAbort(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30000 // Default 30 second timeout
): Promise<Response> {
  const controller = new AbortController();
  const { signal } = controller;
  
  // Create a timeout that will abort the request if it takes too long
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: options.signal || signal,
    });
    
    return response;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Creates a new AbortController and returns its signal and abort function.
 * Useful for cases where you need to abort multiple requests at once.
 */
export function createAbortController(timeoutMs?: number) {
  const controller = new AbortController();
  const { signal } = controller;
  
  let timeoutId: NodeJS.Timeout | undefined;
  
  if (timeoutMs) {
    timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
  }
  
  return {
    signal,
    abort: () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      controller.abort();
    },
    clear: () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    }
  };
}

/**
 * Utility to ensure safe abort handling
 */
export function safeAbort(controller: AbortController | null) {
  if (controller) {
    try {
      controller.abort();
    } catch (error) {
      console.error("Error aborting request:", error);
    }
  }
} 