import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  transpilePackages: ["@media-graph/shared"],
  images: {
    unoptimized: true,
  },
}

export default nextConfig
