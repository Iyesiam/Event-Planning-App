import type { NextConfig } from "next";

const API_URL = process.env.API_URL || "http://localhost:5100";

const nextConfig: NextConfig = {
  // The browser only ever talks to this origin. /api/* is forwarded to the
  // backend, so the session cookie is first-party and no CORS is involved.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
  // The floating dev badge sits on top of the sidebar's collapse button
  devIndicators: false,
};

export default nextConfig;
