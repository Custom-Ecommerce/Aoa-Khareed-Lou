// BUG-S16-071: the same set as the admin backend. This server answers JSON only.
const securityHeaders = [
{ key: 'X-Content-Type-Options', value: 'nosniff' },
{ key: 'Referrer-Policy', value: 'no-referrer' },
{ key: 'X-Frame-Options', value: 'DENY' },
{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'" },
{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
{ key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
poweredByHeader: false,
async headers() {
return [{ source: '/:path*', headers: securityHeaders }];
},
// Workspace packages ship TypeScript source (package.json main -> src/index.ts).
transpilePackages: [
'@markaz/auth',
'@markaz/contracts',
'@markaz/design-tokens',
'@markaz/db-schemas',
'@markaz/notifications',
'@markaz/platform-kit',
'@markaz/sync-core',
],
};
export default nextConfig;
