import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [new URL("https://trackmania.exchange/mapthumb/**")],
  },
}

export default nextConfig
