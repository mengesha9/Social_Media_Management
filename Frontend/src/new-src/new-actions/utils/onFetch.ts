"use server"

import { createClient } from "@/new-src/utils/supabase/server";

/**
 * Options for the fetch utility
 * @interface FetchOptions
 * @extends RequestInit
 * @property {boolean} [requireAuth=true] - Whether to include auth headers
 * @property {number} [timeoutMs=30000] - Request timeout in milliseconds
 * @property {number} [retryCount=1] - Number of retry attempts
 * @property {number} [retryDelayMs=500] - Base delay between retries in milliseconds
 */
interface FetchOptions extends RequestInit {
  requireAuth?: boolean;
  timeoutMs?: number;
  retryCount?: number;
  retryDelayMs?: number;
}

/**
 * Enhanced fetch utility with authentication, timeout, and retry capabilities
 * Automatically adds authorization headers from Supabase session
 * 
 * @param {string} url - The URL to send the request to
 * @param {FetchOptions} [options] - Request configuration options
 * @returns {Promise<Response>} Fetch response
 * @throws {Error} On network errors, aborted requests, or timeouts
 */
export async function onFetch(
  url: string,
  options: FetchOptions = {}
): Promise<Response> {
  // Validate URL
  if (!url) {
    throw new Error("URL is required for fetch operations");
  }

  // Extract and set default options
  const {
    requireAuth = true,
    timeoutMs = 30000,
    retryCount = 1,
    retryDelayMs = 500,
    ...fetchOptions
  } = options;

  // Set up abort controller for timeout handling
  const controller = new AbortController();
  const { signal } = controller;

  // Set up timeout
  const timeoutId = setTimeout(() => {
    controller.abort("Request timeout exceeded");
  }, timeoutMs);

  try {
    let attempts = 0;
    let lastError: Error | null = null;

    // Get authentication token if required (skip during SSR)
    let authHeaders = {};
    if (requireAuth && typeof window === "undefined") {
      try {
        const supabase = await createClient();
        const { data } = await supabase.auth.getSession();
        if (data.session?.access_token) {
          authHeaders = {
            Authorization: `Bearer ${data.session.access_token}`,
          };
        }
      } catch (error) {
        console.error("Authentication error:", error);
      }
    }

    // Attempt request with retries
    while (attempts <= retryCount) {
      try {
        // Merge headers
        const headers = {
          ...fetchOptions.headers,
          ...authHeaders,
        };

        // Make request with signal handling
        const response = await fetch(url, {
          ...fetchOptions,
          headers,
          signal: fetchOptions.signal || signal,
        });

        // Retry server errors if we have attempts left
        if (response.status >= 500 && attempts < retryCount) {
          attempts++;
          // Wait with exponential backoff before retry
          await new Promise(resolve => 
            setTimeout(resolve, retryDelayMs * Math.pow(2, attempts))
          );
          continue;
        }

        return response;
      } catch (error) {
        // Cast error to proper type
        lastError = error instanceof Error 
          ? error 
          : new Error(String(error));

        // Don't retry aborted requests
        if (lastError.name === "AbortError") {
          throw lastError;
        }

        // Retry for network errors if we have attempts left
        if (attempts < retryCount) {
          attempts++;
          // Wait with exponential backoff before retry
          await new Promise(resolve => 
            setTimeout(resolve, retryDelayMs * Math.pow(2, attempts))
          );
          continue;
        }

        throw lastError;
      }
    }

    // This should never happen due to the throw in the catch block
    throw lastError || new Error("Maximum retries reached");
  } finally {
    // Always clear the timeout to prevent memory leaks
    clearTimeout(timeoutId);
  }
}
