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
  
  // Basic configuration
  silent: true, // Silence build logs in production
  debug: false, // Disable debug mode
  
  // Source maps configuration
  sourcemaps: {
    // Specific includes - first priority files for source mapping
    assets: [
      '.next/static/chunks/pages/**',
      '.next/static/chunks/app/**',
      '.next/static/chunks/main*.js',
      '.next/static/chunks/webpack*.js',
      '.next/static/chunks/framework*.js',
      'static/chunks/pages/**',
      'static/chunks/app/**',
      'static/chunks/main*.js',
      'static/chunks/webpack*.js',
      'static/chunks/framework*.js',
    ],
    
    // Files to ignore - reduce noise and prevent errors
    ignore: [
      'node_modules/**',
      '.next/cache/**',
      'standalone/**',
      '**/*.test.*',
      '**/*.spec.*',
    ],
    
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
});