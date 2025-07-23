// This file configures the initialization of Sentry and PostHog on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import posthog from 'posthog-js';

const SENTRY_ENVIRONMENT = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV || 'development';


Sentry.init({
  dsn: "https://7a1d9e4336983469478fa2278a490253@o4509509540577280.ingest.us.sentry.io/4509509546737664",
  environment: SENTRY_ENVIRONMENT,



  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 1,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});

// Initialize PostHog
if (typeof window !== 'undefined' && process.env.NEXT_PUBLIC_POSTHOG_KEY) {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    defaults: '2025-05-24',
    // Better pageview tracking for SPAs - handled manually below
    capture_pageview: true,
    // Capture sessions automatically
    capture_pageleave: true,
    // Enable autocapture for clicks, form submissions, etc.
    autocapture: true,
    // Enable session recording
    disable_session_recording: false,
    // Enable heatmaps
    enable_heatmaps: true,
  });

  // Manual pageview tracking for better SPA support
  if (typeof window !== 'undefined') {
    const handleRouteChange = () => posthog.capture('$pageview');
    
    // Listen to route changes
    window.addEventListener('popstate', handleRouteChange);
    
    // Capture initial pageview
    handleRouteChange();
  }
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;