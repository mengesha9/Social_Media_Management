import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // ===== MEMORY & PERFORMANCE OPTIMIZATIONS =====
  experimental: {
    // Enable webpack memory optimizations (Next.js 15+)
    webpackMemoryOptimizations: true,

    // Enable webpack build worker for better memory management
    webpackBuildWorker: true,

    // Optimize package imports for better tree-shaking
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "framer-motion",
      "react-hook-form",
      "@hookform/resolvers",
      "zod",
    ],

    // Enable static generation optimizations
    staticGenerationRetryCount: 1,
    staticGenerationMaxConcurrency: 2, // Reduced for memory
    staticGenerationMinPagesPerWorker: 10, // Reduced for memory

    // Enable Turbopack for dev (faster builds)
    turbo: {
      rules: {
        "*.ts": {
          loaders: ["ts-loader"],
        },
      },
    },
  },

  // ===== WEBPACK OPTIMIZATIONS =====
  webpack: (config, { dev, isServer }) => {
    // Optimize memory usage in webpack cache
    if (config.cache && !dev) {
      config.cache = Object.freeze({
        type: "memory",
      })
    }

    // Optimize module resolution for performance
    config.resolve.symlinks = false

    // Enable tree shaking optimizations
    config.optimization = {
      ...config.optimization,
      sideEffects: false,
    }

    return config
  },

  // ===== COMPILER OPTIMIZATIONS =====
  compiler: {
    // Enable SWC minification for better performance
    removeConsole: process.env.NODE_ENV === "production",
  },

  // ===== TYPESCRIPT OPTIMIZATIONS =====
  typescript: {
    // Skip type checking during build to avoid memory issues
    // Type checking will be handled separately
    ignoreBuildErrors: process.env.NODE_ENV === "production",
  },

  // ===== ESLINT OPTIMIZATIONS =====
  eslint: {
    // Skip ESLint during builds to save memory
    ignoreDuringBuilds: process.env.NODE_ENV === "production",
  },

  // ===== BUILD OPTIMIZATIONS =====
  // Disable source maps for production to save memory
  productionBrowserSourceMaps: false,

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

export default nextConfig
