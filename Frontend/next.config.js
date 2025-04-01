/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    dirs: ["src"],
  },
  serverExternalPackages: ["pg"],
  images: {
    domains: [
      "ui-avatars.com",
      "pbs.twimg.com",
      "abs.twimg.com",
      "localhost",
      "dev.heysquib.com",
    ],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "ui-avatars.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "pbs.twimg.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "abs.twimg.com",
        pathname: "/**",
      },
      {
        protocol: "http",
        hostname: "localhost",
        port: "3001",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "dev.heysquib.com",
        pathname: "/**",
      },
    ],
  },
  // Add asset prefix for static files in production
  assetPrefix:
    process.env.NODE_ENV === "production"
      ? "https://squib-git-dev-setup-squib.vercel.app"
      : "",
  // Enable static file serving from the public directory
  webpack: (config) => {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    })
    config.module.rules.push({
      test: /\.(png|jpg|jpeg|gif)$/,
      use: {
        loader: "url-loader",
        options: {
          limit: 8192,
          publicPath: "/_next/static/images/",
          outputPath: "static/images/",
          name: "[name].[hash].[ext]",
        },
      },
    })
    return config
  },
}

module.exports = nextConfig
