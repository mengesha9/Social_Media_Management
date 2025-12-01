import * as Sentry from "@sentry/nextjs"

export async function register() {
  if (process.env.NODE_ENV === "development") {
    // Skip ALL instrumentation in dev
    return
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./sentry.server.config")
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config")
  }

  if (process.env.NEXT_RUNTIME === "browser") {
    await import("./instrumentation-client")
  }
}

export const onRequestError =
  process.env.NODE_ENV === "development" ? () => {} : Sentry.captureRequestError
