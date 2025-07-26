import { withSentryConfig } from "@sentry/nextjs"
import type { NextConfig } from "next"
import { config } from "dotenv"

if (process.env.NODE_ENV !== "production") {
  config({ path: "../.env" })
}

const nextConfig: NextConfig = {
  env: {},
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "54321",
        pathname: "/storage/v1/object/**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ]
  },
}

export default withSentryConfig(nextConfig, {
  org: "squiblabs",
  project: "javascript-nextjs",

  // Basic configuration
  silent: true, // Silence build logs in production
  debug: false, // Disable debug mode

  // Source maps configuration
  sourcemaps: {
    // Specific includes - first priority files for source mapping
    assets: [
      ".next/static/chunks/pages/**",
      ".next/static/chunks/app/**",
      ".next/static/chunks/main*.js",
      ".next/static/chunks/webpack*.js",
      ".next/static/chunks/framework*.js",
      "static/chunks/pages/**",
      "static/chunks/app/**",
      "static/chunks/main*.js",
      "static/chunks/webpack*.js",
      "static/chunks/framework*.js",
    ],

    // Files to ignore - reduce noise and prevent errors
    ignore: ["node_modules/**", ".next/cache/**", "standalone/**", "**/*.test.*", "**/*.spec.*"],

    // Make sure this is false to enable sourcemap uploading
    disable: false,

    // Upload source maps then delete them for security
    deleteSourcemapsAfterUpload: true,
  },

  // Include Next.js framework code for better debugging
  widenClientFileUpload: true,

  // Performance settings
  disableLogger: true, // Disable sentry logger in client code for better performance

  // Other settings
  automaticVercelMonitors: false,
})
