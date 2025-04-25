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
}

export default nextConfig
