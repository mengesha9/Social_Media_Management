import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // webpack: (config, { isServer }) => {
  //   // Add workspace package resolution
  //   config.resolve.alias = {
  //     ...config.resolve.alias,
  //     "@squib/db": require.resolve("@squib/db"),
  //   }
  //   return config
  // },

  experimental: {
    serverActions: {
      // Allow up to 10MB for server actions to handle multiple 2MB files
      bodySizeLimit: "10mb",
    },
  },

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
    ]
  },
}

export default nextConfig
