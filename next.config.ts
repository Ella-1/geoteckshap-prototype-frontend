import type { NextConfig } from "next";

// The Go API, reached by this server (not the browser). Requests to /api/* on this site are
// forwarded there, so the session cookie is first-party and the API can stay private.
const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:8080").replace(/\/$/, "");
// Object storage the browser uploads to and views files from, through signed links.
const STORAGE_ORIGIN = (process.env.NEXT_PUBLIC_STORAGE_ORIGIN ?? "http://localhost:8333").replace(/\/$/, "");

const csp = [
  "default-src 'self'",
  // Next.js inlines its bootstrap scripts; nothing else runs.
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${STORAGE_ORIGIN}`,
  "font-src 'self'",
  // Map tiles for the site location plan in the report (fetched, then drawn into the page).
  `connect-src 'self' ${STORAGE_ORIGIN} https://tile.openstreetmap.org`,
  `frame-src ${STORAGE_ORIGIN}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
