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

export default nextConfig
