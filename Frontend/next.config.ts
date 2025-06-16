import {withSentryConfig} from "@sentry/nextjs";
import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // ===== TYPESCRIPT OPTIMIZATIONS =====
  typescript: {
    // Enable type checking during build for better type safety
    ignoreBuildErrors: false,
  },

  // ===== ESLINT OPTIMIZATIONS =====
  eslint: {
    // Enable ESLint during builds for code quality
    ignoreDuringBuilds: false,
  },

  // ===== IMAGES CONFIGURATION =====
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "54321",
        pathname: "/storage/v1/object/sign/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
    // Optimize image loading
    formats: ["image/webp", "image/avif"],
    minimumCacheTTL: 60,
  },

  // ===== HEADERS FOR PERFORMANCE =====
  async headers() {
    return [
      {
        source: "/site.webmanifest",
        headers: [
          {
            key: "Content-Type",
            value: "application/manifest+json",
          },
        ],
      },
      // Add security and performance headers
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ]
  },

  // ===== OUTPUT CONFIGURATION =====
  output: "standalone",
}

export default withSentryConfig(nextConfig, {
  org: "squiblabs",
  project: "javascript-nextjs",
  
  // Silence output
  silent: true,
  
  // Source maps configuration
  sourcemaps: {
    // Exclude node_modules and other unnecessary files
    ignore: [
      'node_modules/**',
      '.next/cache/**',
      'standalone/**',
      '**/*.test.*',
      '**/*.spec.*',
      '**/webpack/**',
    ],

    // Only upload your app's source maps, not dependencies
    assets: [
      '.next/static/chunks/app',
      '.next/static/chunks/pages',
    ],
    // Disable source map uploading for non-production
    disable: process.env.NEXT_PUBLIC_VERCEL_ENV !== 'production',
    // Delete source maps after uploading to Sentry
    deleteSourcemapsAfterUpload: true,
  },
  
  // Tree-shake Sentry logger
  disableLogger: true,
  
  // Include Next.js internal code for better sourcemaps
  widenClientFileUpload: true,
  
  // Disable automatic monitors for lightweight setup
  automaticVercelMonitors: false,
  
  // Disable debug messages
  debug: false,
});