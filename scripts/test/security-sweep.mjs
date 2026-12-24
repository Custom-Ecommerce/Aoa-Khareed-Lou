// Sprint 16 T9: one read-mostly security sweep of the running platform. Run it again after any change to headers, sessions, proxies or next.config files.
//   node scripts/test/security-sweep.mjs
// All five throwaway servers run in production mode (scripts/test/throwaway.mjs). Local hosts only. Logins come from verify/sprint-16/ACCOUNTS.json
// (git-ignored) and are never printed. It checks: security headers, cookie flags, cross-origin writes, every route without a login, the phone routes,
// robots and sitemap, error answers, and secrets in pages and scripts. A secret that is found is named by its kind, its value is never printed.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const accounts = JSON.parse(readFileSync(path.join(root, 'verify/sprint-16/ACCOUNTS.json'), 'utf8'));
const PORTAL = 'http://localhost:3002';
const ADMIN = 'http://localhost:4020';
const SELLER_API = 'http://localhost:4001';
const ADMIN_API = 'http://localhost:4010';
const SITE = 'http://localhost:3000';
const STORE = accounts.stores.find((store) => store.id === 'A1');
const ID = '65a0000000000000000a0099';

const findings = [];
const counts = {};
const count = (name) => (counts[name] = (counts[name] ?? 0) + 1);
const fail = (text) => findings.push(text);

/** node:http, because fetch may not set Host (needed for a store's own address). */
function ask(url, { method = 'GET', headers = {}, body, host } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const req = http.request({ host: '127.0.0.1', port: target.port, method, path: target.pathname + target.search, headers: { host: host ?? target.host, ...(body === undefined ? {} : { 'content-length': Buffer.byteLength(body) }), ...headers } }, (res) => {
      const parts = [];
      res.on('data', (part) => parts.push(part));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}
async function pool(jobs, size = 4) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  }));
}

const STORE_HOST = STORE.slug + '.localhost:3000';
const LEAK = /\bat [\w.<>]+ \(|node_modules|[A-Z]:\\\\?[A-Za-z]|\/(?:home|usr|var)\/|webpack-internal|MongoServerError|MongooseError|CastError|BSONError|E11000|_throwaway|mongodb(?:\+srv)?:\/\//;

// ---------------------------------------------------------------------------------------------------------- 1. headers
const HEADERS = { 'x-content-type-options': /^nosniff$/, 'x-frame-options': /^(DENY|SAMEORIGIN)$/, 'content-security-policy': /frame-ancestors/, 'strict-transport-security': /max-age=\d{8}/, 'referrer-policy': /./ };
for (const [name, url, host] of [['portal page', PORTAL + '/login'], ['portal API', PORTAL + '/api/account/me'], ['console page', ADMIN + '/login'], ['console API', ADMIN + '/api/me'], ['seller backend', SELLER_API + '/api/health'], ['admin backend', ADMIN_API + '/api/admin/me'], ['marketing site', SITE + '/'], ['store page', SITE + '/', STORE_HOST], ['store 404', SITE + '/no-such-page', STORE_HOST], ['store API', SITE + '/api/storefront/products', STORE_HOST]]) {
  const answer = await ask(url, { host });
  count('header checks');
  for (const [header, wanted] of Object.entries(HEADERS)) if (!wanted.test(answer.headers[header] ?? '')) fail(`${name}: header ${header} is "${answer.headers[header] ?? 'missing'}"`);
  if (answer.headers['x-powered-by']) fail(`${name}: says x-powered-by ${answer.headers['x-powered-by']}`);
}

// ---------------------------------------------------------------------------------------------------------- 2. cookies
const signIn = async (base, route, email, password) => {
  const answer = await ask(base + route, { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ email, password }) });
  const cookies = answer.headers['set-cookie'] ?? [];
  if (answer.status !== 200 || cookies.length === 0) throw new Error(`sign in ${base}: ${answer.status}`);
  for (const cookie of cookies.filter((line) => /session=/.test(line) && !/session=;/.test(line))) {
    count('session cookies');
    const [pair] = cookie.split(';');
    for (const flag of [/HttpOnly/i, /SameSite=(Lax|Strict)/i, /Secure/i, /Path=\//i]) if (!flag.test(cookie)) fail(`${base}: session cookie without ${flag.source}`);
    if (answer.text.includes(pair.slice(pair.indexOf('=') + 1))) fail(`${base}: the sign-in answer shows the session token to scripts`);
  }
  return cookies.map((cookie) => cookie.split(';')[0]).join('; ');
};
const seller = await signIn(PORTAL, '/api/auth/login', 'seller-a@example.test', accounts.passwords.seller);
const admin = await signIn(ADMIN, '/api/session', 'admin-owner@example.test', accounts.passwords.admin);
const tokenOf = (cookie) => /session=([^;]+)/.exec(cookie)[1];

// The two sessions are not interchangeable, by cookie or by header.
for (const [name, url, headers] of [
  ['seller session as console cookie', ADMIN + '/api/me', { cookie: 'markaz-admin-session=' + tokenOf(seller) }],
  ['admin session as portal cookie', PORTAL + '/api/account/me', { cookie: 'markaz-session=' + tokenOf(admin) }],
  ['seller token on the admin backend', ADMIN_API + '/api/admin/me', { authorization: 'Bearer ' + tokenOf(seller) }],
  ['admin token on the seller backend', SELLER_API + '/api/users/me', { authorization: 'Bearer ' + tokenOf(admin) }],
]) {
  const answer = await ask(url, { headers });
  count('session mix-ups');
  if (answer.status !== 401) fail(`${name}: ${answer.status}, wanted 401`);
}

// ------------------------------------------------------------------------------------- 3. every route, and cross-origin writes
/** [address, methods] of every route file under a folder. */
function routes(folder, prefix) {
  const files = execFileSync('git', ['ls-files', folder], { cwd: root, encoding: 'utf8' }).split('\n').filter((file) => file.endsWith('/route.ts'));
  return files.map((file) => {
    const source = readFileSync(path.join(root, file), 'utf8');
    const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].filter((method) => new RegExp(`export (?:async )?(?:function|const) ${method}\\b|export \\{[^}]*\\b${method}\\b`).test(source));
    const address = prefix + file.slice(folder.length).replace(/\/route\.ts$/, '').replace(/\/\([^)]+\)/g, '').replace(/\[action\]/g, 'reply').replace(/\[\.{3}\w+\]|\[\w+\]/g, ID);
    return [address, methods];
  });
}
const portalRoutes = routes('apps/seller/frontend/app/api', PORTAL + '/api');
const consoleRoutes = routes('apps/admin/frontend/app/api', ADMIN + '/api');
const sellerRoutes = routes('apps/seller/backend/src/app/api', SELLER_API + '/api');
const adminRoutes = routes('apps/admin/backend/src/app/api', ADMIN_API + '/api');
/** Open by design: signing in and up, account links, invites, the shop API, API keys, health, unsubscribe, the signed Stripe webhook. */
const OPEN = /\/api\/(auth\/|session$|invite|password|users\/login|signup|unsubscribe|health|storefront\/|v1\/|webhooks\/|team\/invite$|admin\/(session$|password\/|invite\/))/;
const writes = (list) => list.flatMap(([url, methods]) => methods.filter((method) => method !== 'GET').map((method) => [url, method]));
const isPhone = (url) => /\/mobile\//.test(url);
/**
 * The console looks at the shape of a body before it hands it to lib/proxy.ts, where the origin and the session are checked. An empty body then says
 * nothing about those two, so the file must use a guarded sender (below), and some routes get a valid body (VALID).
 */
const SHAPE = [400, 404, 422];
const GUARDED = /proxyToBackend\(|proxyUpload\(|proxyPublicPost\(|forwardSectionWrite\(|isSameOrigin\(/;
for (const file of execFileSync('git', ['ls-files', 'apps/admin/frontend/app/api'], { cwd: root, encoding: 'utf8' }).split('\n').filter((name) => name.endsWith('/route.ts'))) {
  const source = readFileSync(path.join(root, file), 'utf8');
  if (/export (?:async )?function (?:POST|PUT|PATCH|DELETE)/.test(source) && !GUARDED.test(source)) fail(`${file}: a write without a guarded sender`);
  if (/backendFetch\(/.test(source) && /export (?:async )?function (?:POST|PUT|PATCH|DELETE)/.test(source) && !/isSameOrigin\(/.test(source)) fail(`${file}: talks to the backend past the guard`);
}
const VALID = {
  '/notifications/retry': { ids: [ID] }, ['/sellers/' + ID + '/status']: { status: 'active', reason: 'T9 test' }, '/payouts/details': { storeId: ID }, '/users': { name: 'T9', email: 't9-never@example.test', adminLevel: 'customer_support' },
  ['/stores/' + ID + '/status']: { status: 'suspended', reason: 'T9 test' }, '/platform-appearance': { platformName: 'T9 Never' }, '/session': { email: 'nobody-t9@example.test', password: 'x' },
};
const json = { 'content-type': 'application/json' };

await pool([...portalRoutes, ...consoleRoutes, ...sellerRoutes, ...adminRoutes].flatMap(([url, methods]) => methods.map((method) => async () => {
  const answer = await ask(url, { method, headers: { ...json, origin: new URL(url).origin }, body: method === 'GET' ? undefined : '{}' });
  if (LEAK.test(answer.text)) fail(`no login ${method} ${url}: the answer shows internals`);
  if (isPhone(url)) {
    count('phone routes');
    if (answer.status !== 404) fail(`phone route ${method} ${url}: ${answer.status}, wanted 404 (MOBILE_API_ENABLED is not set)`);
    return;
  }
  if (OPEN.test(url)) return;
  if (url.startsWith(ADMIN) && SHAPE.includes(answer.status)) return count('console routes that refuse the empty body first');
  count('routes without a login');
  // 503: a machine route whose secret is not set in this environment is closed as well.
  if (![401, 403, 404, 410, 503].includes(answer.status)) fail(`no login ${method} ${url}: ${answer.status} ${answer.text.slice(0, 80)}`);
})));

/** What a form on another site can send with the visitor's cookie: no preflight is needed for text/plain. */
const FOREIGN = [{ origin: 'http://evil.test', 'sec-fetch-site': 'cross-site' }, { origin: 'http://' + STORE_HOST, 'sec-fetch-site': 'same-site' }, { origin: 'http://evil.test' }];
await pool([...writes(portalRoutes).map((entry) => [...entry, seller]), ...writes(consoleRoutes).map((entry) => [...entry, admin]), ...writes(sellerRoutes).filter(([url]) => !OPEN.test(url) && !isPhone(url) && !/\/internal\//.test(url)).map((entry) => [...entry, seller])].flatMap(([url, method, cookie]) => FOREIGN.map((foreign) => async () => {
  const valid = url.startsWith(ADMIN) ? VALID[url.slice((ADMIN + '/api').length)] : undefined;
  const answer = await ask(url, { method, headers: { ...foreign, cookie, 'content-type': 'text/plain' }, body: JSON.stringify(valid ?? {}) });
  if (url.startsWith(ADMIN) && valid === undefined && SHAPE.includes(answer.status)) return count('console routes that refuse the empty body first');
  count('cross-origin writes');
  if (url.endsWith('/team/' + ID + '/reply') && answer.status === 404) return; // no such action
  // 401: a route that takes no cookie at all.
  if (![401, 403].includes(answer.status)) fail(`cross-origin ${method} ${url} (${foreign['sec-fetch-site'] ?? 'Origin only'}): ${answer.status} ${answer.text.slice(0, 80)}`);
})));

// ---------------------------------------------------------------------------------------------------------- 4. robots and sitemap
for (const [name, host] of [['marketing site', undefined], ['store', STORE_HOST]]) {
  const robots = await ask(SITE + '/robots.txt', { host });
  const sitemap = await ask(SITE + '/sitemap.xml', { host });
  count('robots and sitemap');
  if (robots.status !== 200 || !/user-agent/i.test(robots.text)) fail(`${name}: robots.txt ${robots.status}`);
  if (sitemap.status !== 200 || !/<urlset|<sitemapindex/.test(sitemap.text)) fail(`${name}: sitemap.xml ${sitemap.status}`);
}
for (const base of [PORTAL, ADMIN]) {
  const page = await ask(base + '/login');
  if (!/<meta name="robots" content="[^"]*noindex/.test(page.text) && !/noindex/.test(page.headers['x-robots-tag'] ?? '')) fail(`${base}: search engines may list it`);
}

// ---------------------------------------------------------------------------------------------------------- 5. error answers
for (const [url, options] of [
  [PORTAL + '/no-such-page', {}], [PORTAL + '/api/no-such-route', {}], [PORTAL + '/%', {}], [PORTAL + '/s/%00/orders', { headers: { cookie: seller } }],
  [ADMIN + '/no-such-page', {}], [ADMIN + '/stores/%00', { headers: { cookie: admin } }], [ADMIN + '/api/stores/not-an-id', { headers: { cookie: admin } }],
  [SELLER_API + '/api/orders/not-an-id', { headers: { cookie: seller } }], [SELLER_API + '/no-such', {}], [SELLER_API + '/api/users/login', { method: 'POST', headers: json, body: '{' }],
  [ADMIN_API + '/no-such', {}], [ADMIN_API + '/api/admin/session', { method: 'POST', headers: json, body: '{' }],
  [SITE + '/%E0%A4%A', { host: STORE_HOST }], [SITE + '/products/%00', { host: STORE_HOST }], [SITE + '/products/' + 'a'.repeat(3000), { host: STORE_HOST }], [SITE + '/', { host: 'no-such-store.localhost:3000' }],
  [SITE + '/_next/image?url=http%3A%2F%2F127.0.0.1%3A4001%2Fapi%2Fhealth&w=640&q=75', {}], [SITE + '/_next/image?url=%2F..%2F..%2F.env&w=640&q=75', {}], [SITE + '/.env', {}], [PORTAL + '/.env', {}], [ADMIN + '/.git/config', {}], [SITE + '/..%2f..%2f.env', {}],
]) {
  const answer = await ask(url, options);
  count('error answers');
  if (answer.status >= 500 || LEAK.test(answer.text)) fail(`error answer ${url.slice(0, 90)}: ${answer.status}${LEAK.test(answer.text) ? ' shows internals: ' + LEAK.exec(answer.text)[0] : ''}`);
  if (/\.env|\.git|127\.0\.0\.1/.test(url.replaceAll('%2F', '/')) && answer.status === 200) fail(`${url}: answered 200`);
}

// ---------------------------------------------------------------------------------------------------------- 6. secrets in pages and scripts
const SECRETS = {
  'database address': /mongodb(?:\+srv)?:\/\//, 'Stripe secret': /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{10}|whsec_[A-Za-z0-9]{10}/, 'Resend key': /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8}/, 'AWS key': /\bAKIA[0-9A-Z]{16}\b/,
  'private key': /BEGIN [A-Z ]*PRIVATE KEY/, 'Google key': /\bAIza[0-9A-Za-z_-]{35}/, 'Slack or GitHub token': /\bxox[bap]-|\bgh[pousr]_[A-Za-z0-9]{20}/, 'platform API key': /mkz_live_[0-9a-f]{8}_/, 'password hash': /\$2[aby]\$\d\d\$/, 'Cloudinary address': /cloudinary:\/\/\d/,
  'name of a server secret': /\b(?:[A-Z]+_)*(?:AUTH_SECRET|SIGNING_SECRET|CRON_SECRET|API_SECRET|REVALIDATE_SECRET|MONGODB_URI|SMTP_PASS|RESEND_API_KEY|STRIPE_SECRET_KEY|ORDER_ACCESS_SECRET|SYNC_SECRET_CURRENT)\b/,
};
// The real values this environment runs with (local test values), so a value without a known shape is found too.
const values = [...readFileSync(path.join(root, 'scripts/dev/dev-throwaway.mjs'), 'utf8').matchAll(/^\s*([A-Z_]*(?:SECRET|KEY|PASS|TOKEN)[A-Z_]*):\s*"([^"]{8,})"/gm)].map((match) => [match[1], match[2]]);
const scanned = new Set();
function scan(where, text) {
  for (const [kind, pattern] of Object.entries(SECRETS)) if (pattern.test(text)) fail(`${where}: ${kind}`);
  for (const [name, value] of values) if (text.includes(value)) fail(`${where}: the value of ${name}`);
}
const S = '/s/' + STORE.storeId;
const PAGES = [
  ...['/login', '/signup', '/forgot-password', '/reset-password?token=x', '/accept-invite?token=x', '/verify-email', '/unsubscribe'].map((page) => [PORTAL, page]),
  ...['/', '/stores', '/stores/new', ...['', '/abandoned-carts', '/account', '/analytics', '/api-keys', '/billing', '/blocklist', '/blog', '/blog/new', '/broadcast', '/categories', '/customers', '/discounts', '/domain', '/earnings', '/inbox', '/inventory', '/media', '/online-store', '/orders', '/pages', '/pages/new', '/pos', '/products', '/products/import', '/products/new', '/referrals', '/returns', '/reviews', '/store', '/support', '/support/new', '/team'].map((page) => S + page)].map((page) => [PORTAL, page, seller]),
  ...['/login', '/forgot-password', '/reset-password?token=x'].map((page) => [ADMIN, page]),
  ...['/', '/account', '/audit', '/commission', '/contact', '/orders', '/platform-banner', '/products', '/referrals', '/retention', '/reviews', '/sellers', '/settings', '/settings/appearance', '/site-content', '/site-content/faq', '/stores', '/stores/' + STORE.storeId, '/subscription-payments', '/subscriptions', '/support', '/sync', '/users'].map((page) => [ADMIN, page, admin]),
  ...['/', '/about', '/contact', '/features', '/pricing', '/themes', '/legal/terms'].map((page) => [SITE, page]),
  ...accounts.stores.flatMap((store) => ['/', '/products', '/cart', '/checkout', '/blog', '/track', '/search?q=a', '/favourites', '/feedback'].map((page) => [SITE, page, undefined, store.slug + '.localhost:3000'])),
];
const scripts = new Map();
await pool(PAGES.map(([base, page, cookie, host]) => async () => {
  const answer = await ask(base + page, { host, headers: cookie ? { cookie } : {} });
  count('pages read');
  const where = (host ?? base) + page;
  if (answer.status >= 500) fail(`${where}: ${answer.status}`);
  scan(where, answer.text);
  if (LEAK.test(answer.text.replace(/<script\b[^>]*src=[^>]*>/g, ''))) fail(`${where}: shows internals: ${LEAK.exec(answer.text)?.[0]}`);
  if (cookie && answer.text.includes(tokenOf(cookie))) fail(`${where}: the session token is in the page`);
  for (const [, file] of answer.text.matchAll(/"?(\/?_?(?:_next\/)?static\/chunks\/[^"'\\ ]+?\.js)/g)) scripts.set(base + '/_next/' + file.replace(/^\/?(?:_next\/)?/, ''), base);
}));
await pool([...scripts.keys()].map((url) => async () => {
  if (scanned.has(url)) return;
  scanned.add(url);
  const answer = await ask(url);
  if (answer.status !== 200) return fail(`script ${url}: ${answer.status}`);
  count('scripts read');
  scan('script ' + url, answer.text);
  if (/\/\/# sourceMappingURL=/.test(answer.text)) fail(`script ${url}: points to a source map`);
  const map = await ask(url + '.map');
  if (map.status === 200) fail(`source map is public: ${url}.map`);
}), 6);

console.log(JSON.stringify({ ...counts, findings: findings.length }));
for (const finding of findings) console.log('FINDING ' + finding);
process.exitCode = findings.length === 0 ? 0 : 1;
