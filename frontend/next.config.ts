import { withSentryConfig } from "@sentry/nextjs"
import type { NextConfig } from "next"
import { config } from "dotenv"

if (process.env.NODE_ENV !== "production") {
  config({ path: "../.env" })
}

const nextConfig: NextConfig = {
  env: {},
  transpilePackages: ["@squib/logger"],
  serverComponentsExternalPackages: [
    "@squib/llm", 
    "promptlayer",
    "pdf-parse",
    "officeparser",
    "pdfjs-dist",
    "@napi-rs/canvas",
    "canvas",
  ],
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Ignore optional dependencies from promptlayer that we don't use
      config.externals = config.externals || []
      config.externals.push({
        '@google/genai': 'commonjs @google/genai',
        '@anthropic-ai/vertex-sdk': 'commonjs @anthropic-ai/vertex-sdk',
        '@aws-sdk/client-bedrock-runtime': 'commonjs @aws-sdk/client-bedrock-runtime',
        '@anthropic-ai/bedrock-sdk': 'commonjs @anthropic-ai/bedrock-sdk',
        '@mistralai/mistralai': 'commonjs @mistralai/mistralai',
      })
      
      const pdfCanvasExternals = {
        'pdfjs-dist': 'commonjs pdfjs-dist',
        '@napi-rs/canvas': 'commonjs @napi-rs/canvas',
        'canvas': 'commonjs canvas',
      }
      config.externals.push(pdfCanvasExternals)
      
      config.externals.push(
        function ({ request }: { request: string }, callback: (err?: Error | null, result?: string) => void) {
          if (request && (request.includes('pdfjs-dist') || request.includes('pdfjs-dist/legacy'))) {
            return callback(null, 'commonjs ' + request)
          }
          callback()
        }
      )
    }
    return config
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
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
  experimental: {
    optimizePackageImports: [
      '@heroicons/react',
      'lucide-react',
      '@radix-ui/react-accordion',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-select',
      '@radix-ui/react-tabs',
      'framer-motion',
      'motion'
    ],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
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
