import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";

// Aby Turbopack nepoužíval špatný kořen, když máš jinde na disku další package-lock.json
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  allowedDevOrigins: ["localhost", "127.0.0.1", "[::1]"],
  turbopack: {
    root: projectRoot,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-DNS-Prefetch-Control", value: "off" },
        ],
      },
      {
        // Only our current leaflet PDFs may be embedded by this site's reader.
        source: "/api/letaky/:id/file",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/moznosti-reseni",
        destination: "/plan-nakupu",
        permanent: true,
      },
      {
        source: "/nakupni-seznam",
        destination: "/mapa",
        permanent: true,
      },
      {
        source: "/nabidkova-karta",
        destination: "/mapa",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

// The Workers AI binding is remote-only; don't open a local proxy during CI/production builds.
if (process.env.NODE_ENV === "development") {
  import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
}
