import { fileURLToPath } from "node:url";

// S11-B9d1: stands in for a theme's own stylesheet import, so only the active theme's CSS is loaded (components/theme-stylesheet.tsx).
const NO_CSS = fileURLToPath(new URL("./components/theme-css/none.css", import.meta.url));

// Sprint 15 phase 3: pictures the admin uploads for the marketing site come from Cloudinary (res.cloudinary.com, above) or from a host the operator names here
// (the same list the admin backend accepts at publish, SITE_CONTENT_IMAGE_HOSTS, comma separated). Anything else is refused by the image optimizer.
const EXTRA_IMAGE_HOSTS = (process.env.SITE_CONTENT_IMAGE_HOSTS ?? "")
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter((host) => /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host) && host !== "res.cloudinary.com");

// BUG-S16-071. No other site may frame a store or the marketing site (a hidden checkout under someone else's page). Strict-Transport-Security has no
// includeSubDomains: a store can live on the seller's own domain, and the platform must not decide about the other hosts under it.
const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // BUG-S16-081: the title, description and canonical link always go into the head. By default Next streams them into the body for browsers and Googlebot when
  // the data is not there yet, and a search engine does not read a canonical link in the body.
  htmlLimitedBots: /.*/,
  webpack(config, { webpack }) {
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(/^\.\/styles\/[a-z0-9-]+\.css$/, (resource) => {
        if (/[\\/]themes[\\/][a-z0-9-]+[\\/]src$/.test(resource.context)) resource.request = NO_CSS;
      }),
    );
    return config;
  },
  // Sprint 15 phase 4: an address that matches no page gets the marketing site's own 404. "fallback" runs only after every page route has been tried. A store's
  // addresses were already rewritten to /tenant/... by the middleware and are left alone, as are the API, Next's own files and anything with a file extension.
  async rewrites() {
    return { beforeFiles: [], afterFiles: [], fallback: [{ source: "/:path((?!tenant/|api/|_next/)[^.]+)", destination: "/page-not-found" }] };
  },
  // Phase 5: the platform's font files live in a versioned folder (a changed file gets a new one), so a browser may keep them for a year.
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/mz-fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Phase 7 part D: the product film and its pictures keep their names when they are replaced, so a day, not a year.
      { source: "/website/film/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400" }] },
    ];
  },
  allowedDevOrigins: ["*.localhost", "localhost"],
  // The shared workspace package ships TypeScript source (see its package.json `exports`).
  transpilePackages: [
    "@markaz/contracts",
    "@markaz/design-tokens",
    "@markaz/notifications",
    "@markaz/platform-kit",
    "@markaz/storefront-data",
    "@markaz/storefront-theme-kit",
    "@markaz/theme-stiletto",
    "@markaz/theme-milli",
    "@markaz/theme-rang",
    "@markaz/theme-noor",
  ],
  images: {
    // Tenant product and store media is served from Cloudinary (F15).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      ...EXTRA_IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname })),
    ],
  },
};

export default nextConfig;
/* @theme-integration-patch:next-config */
