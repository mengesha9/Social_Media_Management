// This file configures the initialization of Sentry and PostHog on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import posthog from 'posthog-js';

const SENTRY_ENVIRONMENT = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV || 'development';


Sentry.init({
  dsn: "https://7a1d9e4336983469478fa2278a490253@o4509509540577280.ingest.us.sentry.io/4509509546737664",
  environment: SENTRY_ENVIRONMENT,

  // Ignore errors from browser extensions, PostHog injected scripts, and common noise
  ignoreErrors: [
    // Browser extension errors
    "Cannot access 'Ws' before initialization",
    "Cannot access 'js' before initialization",
    "chrome?.runtime?.getURL is not a function",
    // PostHog and timeout errors
    "WrappedError: Timeout",
    "Timeout",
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
    const isExtensionError =
      // Check error messages
      event.exception?.values?.some((ex) =>
        [
          "Cannot access 'Ws' before initialization",
          "Cannot access 'js' before initialization",
          "chrome?.runtime?.getURL is not a function",
        ].some((msg) => ex.value?.includes(msg))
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
          ].some((marker) => frame.filename?.includes(marker))
        )
      );

    // Check for third-party script errors (e.g., analytics/tracking scripts)
    // This pattern matches errors like "Object Not Found Matching Id:3, MethodName:update, ParamCount:4"
    const isThirdPartyError = event.exception?.values?.some((ex) => {
      const errorValue = ex.value || "";
      // Check if it's a string and matches the pattern
      if (typeof errorValue === "string") {
        return /Object Not Found Matching Id:\d+, MethodName:update, ParamCount:\d+/.test(
          errorValue
        );
      }
      return false;
    });

    // Drop extension errors and third-party script errors completely
    if (isExtensionError || isThirdPartyError) {
      return null;
    }

    return event;
  },

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});

// Initialize PostHog
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
  try {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: false, // We'll handle pageviews manually for better SPA support
    capture_pageleave: true,
    autocapture: true,
    disable_session_recording: false,
    enable_heatmaps: true,
    loaded: (posthog) => {
      if (process.env.NODE_ENV === 'development') {
        console.log('PostHog initialized successfully')
      }
    }
  });

  // Manual pageview tracking for better SPA support
  if (typeof window !== 'undefined') {
    const handleRouteChange = () => posthog.capture('$pageview');
    
    // Listen to route changes
    window.addEventListener('popstate', handleRouteChange);
    
    // Capture initial pageview
    handleRouteChange();
  }
  } catch (error) {
    console.error("Error initializing PostHog:", error)
  }
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;