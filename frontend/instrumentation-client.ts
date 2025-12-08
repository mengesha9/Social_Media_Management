// This file configures the initialization of Sentry and PostHog on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs"
import posthog from "posthog-js"

const SENTRY_ENVIRONMENT =
  process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV || "development"
const IS_DEV = process.env.NODE_ENV === "development"

// Skip all initialization in development
if (!IS_DEV) {
  Sentry.init({
    dsn: "https://7a1d9e4336983469478fa2278a490253@o4509509540577280.ingest.us.sentry.io/4509509546737664",
    environment: SENTRY_ENVIRONMENT,

    // Ignore errors from browser extensions, PostHog injected scripts, and common noise
    ignoreErrors: [
      // Browser extension errors (use regex for flexible matching)
      /Cannot access '.*' before initialization/,
      /chrome.*runtime.*getURL/i,
      /chrome is not defined/i,
      /extension.*error/i,
      // Common undefined variable errors from extensions/third-party scripts
      /options is not defined/i,
      // PostHog and timeout errors
      "WrappedError: Timeout",
      /Timeout/,
      "Non-Error promise rejection captured",
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications",
      // Filter out third-party script errors (e.g., analytics/tracking scripts)
      /Object Not Found Matching Id:\d+, MethodName:update, ParamCount:\d+/,
    ],

    // Deny errors from injected scripts and browser extensions
    denyUrls: [
      // PostHog injected scripts (handles both app:// protocol and regular paths)
      /injected-scripts\/host-network-events\.js/,
      /injected-scripts\/.*/,
      /app:\/\/\/injected-scripts/,
      // Browser extension scripts
      /inject-script\.js/,
      /extensions\//,
      /^chrome:\/\//,
      /^chrome-extension:\/\//,
      /^moz-extension:\/\//,
      /safari-extension:\/\//,
      /app:\/\/\/assets\/js\//, // Extension content scripts using app:// protocol
    ],

    // Additional filtering via beforeSend for more robust detection
    beforeSend(event) {
      // Check if error is from a browser extension
      const extensionErrorPatterns = [
        /Cannot access '.*' before initialization/,
        /chrome.*runtime.*getURL/i,
        /chrome is not defined/i,
        /runtime\.sendMessage/i,
      ]

      const isExtensionError =
        // Check error messages with regex patterns
        event.exception?.values?.some((ex) =>
          extensionErrorPatterns.some((pattern) => pattern.test(ex.value || "")),
        ) ||
        // Check stack frames for extension markers
        event.exception?.values?.some((ex) =>
          ex.stacktrace?.frames?.some((frame) =>
            [
              "inject-script.js",
              "chrome-extension://",
              "moz-extension://",
              "safari-extension://",
              "app:///assets/js/",
              "content-script",
            ].some((marker) => frame.filename?.includes(marker)),
          ),
        )

      // Check for third-party script errors (e.g., analytics/tracking scripts)
      const isThirdPartyError = event.exception?.values?.some((ex) => {
        const errorValue = ex.value || ""
        if (typeof errorValue === "string") {
          return /Object Not Found Matching Id:\d+, MethodName:update, ParamCount:\d+/.test(
            errorValue,
          )
        }
        return false
      })

      // Drop extension errors and third-party script errors completely
      if (isExtensionError || isThirdPartyError) {
        return null
      }

      return event
    },

    tracesSampleRate: 1,
    debug: false,
  })

  // Initialize PostHog (only in non-dev environments)
  if (typeof window !== "undefined" && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    try {
      posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
        api_host: "/ingest",
        ui_host: "https://us.posthog.com",
        person_profiles: "identified_only",
        capture_pageview: false,
        capture_pageleave: true,
        autocapture: true,
        disable_session_recording: false,
        enable_heatmaps: true,
      })

      // Manual pageview tracking for better SPA support
      if (typeof window !== "undefined") {
        const handleRouteChange = () => posthog.capture("$pageview")
        window.addEventListener("popstate", handleRouteChange)
        handleRouteChange()
      }
    } catch (error) {
      console.error("Error initializing PostHog:", error)
    }
  }
}

export const onRouterTransitionStart = IS_DEV ? () => {} : Sentry.captureRouterTransitionStart
