// This file configures the initialization of Sentry for edge features (middleware, edge routes, and so on).
// The config you add here will be used whenever one of the edge features is loaded.
// Note that this config is unrelated to the Vercel Edge Runtime and is also required when running locally.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";


const SENTRY_ENVIRONMENT = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV || 'development';

Sentry.init({
  dsn: "https://7a1d9e4336983469478fa2278a490253@o4509509540577280.ingest.us.sentry.io/4509509546737664",
  environment: SENTRY_ENVIRONMENT,

  // Ignore third-party script errors (e.g., analytics/tracking scripts)
  ignoreErrors: [
    // Filter out third-party script errors with this specific pattern
    /Object Not Found Matching Id:\d+, MethodName:update, ParamCount:\d+/,
  ],

  // Additional filtering via beforeSend for more robust detection
  beforeSend(event) {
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

    // Drop third-party script errors completely
    if (isThirdPartyError) {
      return null;
    }

    return event;
  },

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});
