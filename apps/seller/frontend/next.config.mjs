// BUG-S16-071: the same set as the admin console. SAMEORIGIN: no other site may frame the portal. The camera stays allowed for the counter's barcode scanner.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // @markaz/notifications/whatsapp (wa.me links) and the phone rule it uses from @markaz/contracts/checkout ship TypeScript.
  transpilePackages: ["@markaz/notifications", "@markaz/contracts", "@markaz/platform-kit", "@markaz/design-tokens", "@markaz/web-query"],
  // S8-B4: lib/role-access.ts reads the seller capability matrix from packages/auth/src (one pure file, no imports; the package itself is server code and is not a
  // dependency of the portal), so a source file outside the app folder must be compiled.
  experimental: { externalDir: true },
  // Phase 5: the platform's font files live in a versioned folder (a changed file gets a new one), so a browser may keep them for a year.
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/mz-fonts/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};

export default nextConfig;
