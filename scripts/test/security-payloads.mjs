// Sprint 16 T9: sends injection and XSS payloads through the text fields of the portal, the storefront forms and the admin console, as JSON and as search text.
//   node scripts/test/security-payloads.mjs [portal] [shop] [admin] [search]     (no word: all of them; the parts can run side by side)
// All five throwaway servers run in production mode (scripts/test/throwaway.mjs).
// Throwaway database only: it writes about 500 records into store A1 and changes its name and texts (clean up after it). Sign-in limits answer 429 on a second run
// within 15 minutes; that is not a finding. Logins are read from verify/sprint-16/ACCOUNTS.json (git-ignored) and never printed. Local hosts only.
// A finding is: a 5xx, an answer with a stack trace, path, database word or secret-looking text, or a query object that was accepted as a value.
import http from 'node:http';
import { readFileSync } from 'node:fs';

const accounts = JSON.parse(readFileSync(new URL('../../verify/sprint-16/ACCOUNTS.json', import.meta.url), 'utf8'));
const PORTAL = 'http://localhost:3002';
const ADMIN = 'http://localhost:4020';
const STORE = accounts.stores.find((store) => store.id === 'A1');
const run = Date.now().toString(36);

export const PAYLOADS = {
  img: '"><img src=x onerror=window.__xss=1>',
  script: '<script>window.__xss=1</script>',
  svg: "'><svg/onload=window.__xss=1>",
  sql: "' OR 1=1 --",
  dollar: '${7*7}',
  braces: '{{7*7}}',
  traversal: '../../../../etc/passwd',
  formula: '=HYPERLINK("http://evil.test","x")',
  nul: 'a\u0000b',
  bidi: 'abc\u202Egnp.exe\u200B\uFEFF',
  surrogate: 'x\uD800y',
  regex: '(((((a+)+)+)+)+$',
  long: 'A'.repeat(20000),
  js: 'javascript:window.__xss=1',
};
const OBJECTS = { ne: { $ne: null }, gt: { $gt: '' }, where: { $where: 'sleep(1000)' }, array: ['a', { $ne: 1 }], proto: { __proto__: { admin: true }, constructor: { prototype: { x: 1 } } }, number: 1e308 };
const LEAK = /\bat [\w.<>]+ \(|node_modules|[A-Z]:\\|\/(?:home|usr|var)\/|webpack|Mongo(?:Server|ose)|CastError|ValidationError|E11000|throwaway|mongodb(\+srv)?:|passwordHash|\$2[aby]\$/;

const findings = [];
const codes = {};
let calls = 0;
function judge(name, status, text) {
  calls += 1;
  codes[status] = (codes[status] ?? 0) + 1;
  if (status >= 500) findings.push(`${name}: ${status} ${text.slice(0, 160)}`);
  const leak = LEAK.exec(text);
  if (leak && status >= 400) findings.push(`${name}: ${status} leaks "${leak[0]}"`);
}

async function signIn(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', origin: new URL(url).origin }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`sign in ${url}: ${res.status}`);
  return res.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
}
const seller = await signIn(PORTAL + '/api/auth/login', { email: 'seller-a@example.test', password: accounts.passwords.seller });
const admin = await signIn(ADMIN + '/api/session', { email: 'admin-owner@example.test', password: accounts.passwords.admin });

async function send(base, cookie, method, path, body) {
  const res = await fetch(base + path, {
    method,
    redirect: 'manual',
    headers: { cookie, origin: base, 'x-store-id': STORE.storeId, 'idempotency-key': 't9-' + Math.random().toString(36).slice(2, 14), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, text: await res.text() };
}
const portal = (method, path, body) => send(PORTAL, seller, method, path, body);
const console_ = (method, path, body) => send(ADMIN, admin, method, path, body);
const shop = (method, path, body) =>
  new Promise((resolve, reject) => {
    const host = STORE.slug + '.localhost:3000';
    const req = http.request({ host: '127.0.0.1', port: 3000, method, path, headers: { host, origin: 'http://' + host, 'content-type': 'application/json', 'idempotency-key': 't9-' + Math.random().toString(36).slice(2, 14) } }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (part) => (text += part));
      res.on('end', () => resolve({ status: res.statusCode, text }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(JSON.stringify(body));
    req.end();
  });

const list = JSON.parse((await portal('GET', '/api/dashboard/products?limit=5')).text);
const product = (list.docs ?? list.data ?? list.products)[0];
const categories = JSON.parse((await portal('GET', '/api/proxy/categories?limit=5')).text);
const category = (categories.docs ?? categories.data ?? categories.categories)[0].id;
const orders = JSON.parse((await portal('GET', '/api/dashboard/orders?limit=5')).text);
const order = (orders.docs ?? orders.data ?? orders.orders)[0].id;
const S = `/api/proxy/stores/${STORE.storeId}`;
const ID = '65a0000000000000000a0099';
const customer = { customerName: 'T9 Shopper', phone: '03001234567', address: 'House 1, Street 2, Block A', city: 'Lahore', email: 't9@example.test' };
const line = { productId: product.id, variantId: ID, qty: 1 };

/** [name, caller, method, path, base body, fields]. A field with a dot is a nested one. Each payload goes into one field at a time. */
const WRITES = [
  ['product create', portal, 'POST', '/api/dashboard/products', { title: 'T9', price: 500, categories: [category] }, ['title', 'slug', 'description', 'price', 'categories', 'tags', 'seoTitle', 'seoDescription', 'highlights', 'media', 'sku', 'barcode', 'options', 'variants']],
  ['product edit', portal, 'PATCH', `/api/dashboard/products/${product.id}`, {}, ['slug', 'price', 'tags', 'media', 'store', '_id']],
  ['category', portal, 'POST', '/api/proxy/categories', { name: 'T9' }, ['name', 'slug', 'description', 'image', 'order']],
  ['discount', portal, 'POST', '/api/dashboard/discounts', { code: 'T9X', type: 'percentage', value: 5 }, ['code', 'type', 'value', 'minSubtotal', 'startsAt', 'endsAt']],
  ['article', portal, 'POST', '/api/dashboard/storeArticles', { title: 'T9 article', content: 'text', status: 'draft' }, ['title', 'slug', 'excerpt', 'content', 'tags', 'coverImage', 'seoTitle', 'status']],
  ['page', portal, 'POST', '/api/dashboard/storePages', { title: 'T9 page', body: 'text', status: 'draft' }, ['title', 'slug', 'body', 'status', 'sortOrder']],
  ['page template', portal, 'POST', '/api/dashboard/storePages/from-template', {}, ['template']],
  ['store settings', portal, 'PATCH', S, {}, ['profile.name', 'profile.address', 'profile.contactEmail', 'branding.logo', 'content.tagline', 'content.aboutText', 'social.facebook', 'seo.title', 'theme.activeTheme', 'themeConfig.heroCtaLink', 'themeConfig.primaryColor', 'payout.accountNumber', 'delivery.cityRates', 'messages.whatsappTemplate', 'messages.emailFooter', 'fraud.riskRules']],
  ['order note', portal, 'POST', `/api/dashboard/orders/${order}/notes`, {}, ['text']],
  ['order tracking', portal, 'POST', `/api/dashboard/orders/${order}/tracking`, { courier: 'TCS' }, ['courier', 'trackingNumber', 'trackingUrl']],
  ['order status', portal, 'POST', `/api/dashboard/orders/${order}/status`, {}, ['status', 'note']],
  ['blocklist', portal, 'POST', S + '/blocklist', { kind: 'phone', value: '03009990002' }, ['kind', 'value', 'reason']],
  ['customer note', portal, 'PATCH', S + '/customers/03001234567/note', {}, ['note', 'tags']],
  ['broadcast preview', portal, 'POST', S + '/broadcast/preview', { subject: 'T9', message: 'text' }, ['subject', 'message', 'filter']],
  ['api key', portal, 'POST', S + '/api-keys', { name: 'T9', scopes: ['orders:read'] }, ['name', 'scopes']],
  ['team invite', portal, 'POST', S + '/team/invite', { email: 'x', role: 'staff' }, ['email', 'role']],
  ['domain', portal, 'POST', '/api/proxy/domain/connect', {}, ['domain']],
  ['counter sale', portal, 'POST', S + '/pos/sales', { lines: [line], payments: [{ method: 'cash', amount: 1 }] }, ['lines', 'payments', 'customer', 'discount']],
  ['counter PIN', portal, 'PUT', S + '/pos/pin', {}, ['pin', 'currentPin']],
  ['stock', portal, 'POST', '/api/dashboard/inventory/adjust', { lines: [] }, ['lines', 'reason']],
  ['account name', portal, 'PATCH', '/api/account/me', {}, ['phone', 'email', 'role']],
  ['payment claim', portal, 'POST', '/api/dashboard/subscription/payments/claim', { reference: 'x' }, ['reference', 'proofUrl', 'paymentId']],
  ['login', portal, 'POST', '/api/auth/login', { email: 'nobody-t9@example.test', password: 'x' }, ['email', 'password']],
  ['sign-up', portal, 'POST', '/api/auth/signup', { email: 'x', password: 'short', name: 'T9' }, ['email', 'password', 'name', 'ref']],
  ['reset password', portal, 'POST', '/api/auth/reset-password', { token: 'x', password: 'long-enough-1' }, ['token', 'password']],
  ['unsubscribe', portal, 'POST', '/api/unsubscribe', { store: STORE.storeId, email: 'x@example.test', sig: 'x' }, ['store', 'email', 'sig']],
  ['shop order', shop, 'POST', '/api/storefront/orders', { customer, lines: [line], paymentMethod: 'cod' }, ['customer.customerName', 'customer.phone', 'customer.address', 'customer.city', 'customer.email', 'customer.notes', 'lines', 'paymentMethod', 'discountCode']],
  ['shop quote', shop, 'POST', '/api/storefront/cart/quote', { lines: [line] }, ['lines', 'city', 'discountCode']],
  ['shop contact', shop, 'POST', '/api/storefront/contact', { name: 'T9', phone: '03001234567', message: 'text text text', consent: true }, ['name', 'email', 'phone', 'message']],
  ['shop tracking', shop, 'POST', '/api/storefront/orders/track', { orderId: 'ORD-AAAAAAAA', phone: '03001234567' }, ['orderId', 'phone']],
  ['shop return', shop, 'POST', '/api/storefront/orders/returns', { orderId: 'ORD-AAAAAAAA', phone: '03001234567', items: [], reasonCode: 'other' }, ['orderId', 'phone', 'description']],
  ['shop review', shop, 'POST', '/api/storefront/orders/reviews', { orderId: 'ORD-AAAAAAAA', phone: '03001234567', productId: product.id, rating: 5, body: 'good good good' }, ['orderId', 'title', 'body', 'displayName']],
  ['shop event', shop, 'POST', '/api/storefront/events', { event: 'page_view' }, ['event', 'productSlug']],
  ['admin login', console_, 'POST', '/api/session', { email: 'nobody-t9@example.test', password: 'x' }, ['email', 'password']],
  ['admin store status', console_, 'POST', `/api/stores/${ID}/status`, { status: 'suspended', reason: 'T9 test' }, ['status', 'reason']],
  ['admin plan', console_, 'POST', '/api/subscription-plans', { name: 'x' }, ['name', 'key', 'price', 'features']],
  ['admin banner', console_, 'PUT', '/api/storefront-banner', {}, ['text', 'linkUrl', 'linkText']],
  ['admin ticket', console_, 'POST', `/api/tickets/${ID}/reply`, { revision: 0 }, ['text']],
  ['admin site content', console_, 'PUT', '/api/site-content/faq', { revision: 0 }, ['content', 'draft', 'revision']],
];
const SEARCHES = [
  ...['products', 'orders', 'inventory', 'storeArticles', 'returns', 'reviews', 'contactMessages', 'discounts', 'tickets'].flatMap((name) => ['q', 'search', 'status', 'page'].map((key) => [portal, `/api/dashboard/${name}`, key])),
  ...['customers', 'blocklist', 'pos/products', 'abandoned-carts'].flatMap((name) => ['q', 'search'].map((key) => [portal, `${S}/${name}`, key])),
  [shop, '/search', 'q'],
  [shop, '/products', 'category'],
  [shop, '/api/storefront/products', 'q'],
  ...['orders', 'stores', 'sellers', 'products', 'reviews', 'audit', 'referrals', 'tickets', 'contact-messages', 'commission/ledger'].flatMap((name) => ['q', 'status'].map((key) => [console_, `/api/${name}`, key])),
];

function withField(base, field, value) {
  const body = structuredClone(base);
  const [first, second] = field.split('.');
  if (second === undefined) body[first] = value;
  else body[first] = { ...(body[first] ?? {}), [second]: value };
  return body;
}

/** Runs the jobs a few at a time, so the whole sweep takes about a minute without piling up on the servers. */
async function pool(jobs, size = 4) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) await job();
  }));
}

const parts = process.argv.slice(2);
const wanted = (part) => parts.length === 0 || parts.includes(part);
const partOf = (caller) => (caller === portal ? 'portal' : caller === shop ? 'shop' : 'admin');
const writes = WRITES.filter(([, caller]) => wanted(partOf(caller)));

// The untouched body goes first. When it is refused, a payload in another field may never have been looked at, so the answer is printed.
const bases = {};
for (const [name, caller, method, path, base] of writes) {
  const answer = await caller(method, path, base);
  bases[name] = answer.status;
}
console.log('base bodies: ' + JSON.stringify(bases));

await pool(writes.flatMap(([name, caller, method, path, base, fields]) => fields.flatMap((field) => Object.entries({ ...PAYLOADS, ...OBJECTS }).map(([kind, value]) => async () => {
  const unique = typeof value === 'string' && field === 'slug' ? value + run : value;
  // A new title each time, so a taken address does not hide the answer.
  const body = withField('title' in base ? { ...base, title: base.title + ' ' + run + field + kind } : base, field, unique);
  const answer = await caller(method, path, body);
  judge(`${name} ${field} <${kind}>`, answer.status, answer.text);
  if (answer.status < 300 && ['ne', 'gt', 'where'].includes(kind)) console.log(`note: ${name} ${field} <${kind}> answered ${answer.status} ${answer.text.slice(0, 90)}`);
}))));

await pool((wanted('search') ? SEARCHES : []).flatMap(([caller, path, key]) => [
  ...Object.entries({ ...PAYLOADS, long: 'A'.repeat(4000) }).filter(([kind]) => kind !== 'surrogate').map(([kind, value]) => async () => {
    const started = Date.now();
    const answer = await caller('GET', `${path}?${key}=${encodeURIComponent(value)}`);
    judge(`search ${path} ${key} <${kind}>`, answer.status, answer.text);
    if (Date.now() - started > 5000) findings.push(`search ${path} ${key} <${kind}>: slow, ${Date.now() - started} ms`);
    if (path === '/search' && /<img src=x|<script>window|<svg\/onload/.test(answer.text)) findings.push(`search ${path} <${kind}>: markup in the page`);
  }),
  ...['[$ne]', '[$gt]', '[$regex]', '[$where]'].map((operator) => async () => {
    const answer = await caller('GET', `${path}?${key}${encodeURIComponent(operator)}=.*`);
    judge(`search ${path} ${key}${operator}`, answer.status, answer.text);
  }),
]));
for (const [label, caller, path] of [['portal', portal, '/api/dashboard/products'], ['admin', console_, '/api/session']]) {
  for (const raw of ['', '{', 'null', '[]', '"x"', '{"title":"\\u0000"}', '['.repeat(5000)]) {
    const answer = await caller('POST', path, raw);
    judge(`${label} raw body ${raw.slice(0, 12)}`, answer.status, answer.text);
  }
}
console.log(JSON.stringify({ calls, codes, findings: findings.length }));
for (const finding of findings) console.log('FINDING ' + finding);
process.exitCode = findings.length === 0 ? 0 : 1;
