import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const selfHosted = ["1", "true", "yes"].includes((process.env.SELF_HOSTED ?? "").toLowerCase());
// The Docker image runs Next's standalone server; Vercel builds ignore this.
const standalone = process.env.NEXT_OUTPUT === "standalone";

// Strict in production; development adds what HMR and React Refresh need (eval, websockets).
// 'unsafe-inline' scripts cover Next's hydration bootstrap and the inline theme/JSON-LD tags;
// pdf.js runs its worker from a same-origin chunk, so worker-src stays 'self' plus blob:.
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: { NEXT_PUBLIC_SELF_HOSTED: selfHosted ? "true" : "false" },
  ...(standalone ? { output: "standalone" as const } : {}),
  // Resolved at runtime from node_modules so its optional platform binaries stay untouched.
  serverExternalPackages: ["node-latex-compiler"],
  // The Vercel function bundles the compiler and its warm cache. The Docker image copies them in
  // itself, so its standalone output stays lean.
  ...(standalone
    ? {}
    : {
        outputFileTracingIncludes: {
          "/api/compile": ["./vendor/bin/**", "./node_modules/.cache/tectonic/**"],
        },
      }),
  outputFileTracingExcludes: {
    "/api/compile": ["./node_modules/@node-latex-compiler/**"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
        ],
      },
    ];
  },
};

export default nextConfig;
