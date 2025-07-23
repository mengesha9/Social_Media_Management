import * as Sentry from "@sentry/nextjs"

export async function register() {
  if (process.env.NODE_ENV === "development") {
    // In development, still load client instrumentation for PostHog
    if (process.env.NEXT_RUNTIME === "browser") {
      await import("./instrumentation-client")
    }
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

// peters id: a74d0a17-8de6-4434-a0fb-0fa069f0732d
// peters character: 272fd42d-e718-4a9e-8560-9349591ecba9

// other guys id: 272fd42d-e718-4a9e-8560-9349591ecba9
// other guys character: 272fd42d-e718-4a9e-8560-9349591ecba9

export const onRequestError = Sentry.captureRequestError
