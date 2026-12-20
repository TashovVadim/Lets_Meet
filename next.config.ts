import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async rewrites() {
    return {
      // Served before the filesystem: the "/" route shows the Let's Meet
      // mobile-web build (static export copied into public/), and API calls
      // are proxied to the FastAPI backend running on port 8000.
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [
        {
          source: "/api/:path*",
          destination: "http://127.0.0.1:8000/api/:path*",
        },
        // SPA fallback: deep links into the Expo Router app (e.g. /meeting/4,
        // /login, /profile) must serve the mobile-web shell instead of 404.
        {
          source: "/:path*",
          destination: "/index.html",
        },
      ],
    };
  },
};

export default nextConfig;
