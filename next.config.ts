import type { NextConfig } from "next";

/**
 * STATIC_EXPORT=1 writes a plain static site to out/ for any static
 * host. Turbopack still compiles through .next, so stop a running `next start`
 * first and run `npm run build` again afterwards.
 * STATIC_ASSET_PREFIX (for example "/assets") serves the JS, CSS and fonts from
 * <prefix>/_next/ for hosts that cannot publish paths starting with "_".
 * STATIC_DIST_DIR writes the export somewhere other than out/ (the Mac app build).
 */
const staticExport = Boolean(process.env.STATIC_EXPORT);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(staticExport
    ? { output: "export", distDir: process.env.STATIC_DIST_DIR || "out", assetPrefix: process.env.STATIC_ASSET_PREFIX || undefined }
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
