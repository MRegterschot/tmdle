import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    remotePatterns: [new URL("https://trackmania.exchange/mapthumb/**")],
  },
}

export default nextConfig
