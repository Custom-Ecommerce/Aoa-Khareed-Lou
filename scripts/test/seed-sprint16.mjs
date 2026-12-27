// Sprint 16 (EP-41) test seed for the full end-to-end testing. THROWAWAY DATABASE ONLY: it refuses unless SELLER_MONGODB_URI is a local database whose
// name contains "throwaway" (no override). Idempotent: everything is found by a stable key (email, store name, slug, idempotency key, alt text) and only
// what is missing is created. Run it through the launcher, so the throwaway env and the simulated email outbox are set:
//
//   node scripts/test/throwaway.mjs run apps/seller/backend node --import tsx ../../../scripts/test/seed-sprint16.mjs
//
// Creates (plan in scripts/test/lib/sprint16-seed-plan.mjs): seller A (Growth, 3 stores, team manager/staff/support/cashier on store A1) and seller B
// (Free, 1 store, 10 products: the Free limit), verified emails @example.test; 32 products with variants and pictures per Growth store, categories,
// discounts, 20+ orders per store in every state (pending=new, confirmed, processing=packed, dispatched=shipped, delivered, cancelled, returned),
// customers, reviews, returns, contact messages, a support ticket per store, one admin per level, a blocked phone number.
// Pictures come from the Sprint 15 example-stores images and are stored as local files in verify/example-stores-media (no Cloudinary), served by
// scripts/serve-example-stores-media.mjs at https://localhost:4100. Credentials go to
// verify/sprint-16/ACCOUNTS.json (git-ignored) and are never printed.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CUSTOMERS, ALT_TEXT, customerPhone } from '../lib/example-stores-catalogue.mjs';
import { imageSize, orderTimes, picturePlan, planStore, productRequest, settingsRequest } from '../lib/example-stores-plan.mjs';
import { ADMINS, BLOCKED_PHONE, SELLERS, STORE_PLAN, TEAM, orderKey, seedTarget, shopperEmail, storeSpec } from './lib/sprint16-seed-plan.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMAGES = join(ROOT, 'docs/project/sprints/sprint-15/assets/example-stores/images');
// The same folder and address as the example stores, so one media server (scripts/serve-example-stores-media.mjs) serves both.
const MEDIA_DIR = join(ROOT, 'verify/example-stores-media');
const MEDIA_BASE = 'https://localhost:4100';
const ACCOUNTS_FILE = join(ROOT, 'verify/sprint-16/ACCOUNTS.json');

const uri = (process.env.SELLER_MONGODB_URI ?? '').trim();
const target = seedTarget(uri);
if (!target.ok) {
  console.error('seed-sprint16: refused (' + target.reason + '). It only runs against a local database whose name contains "throwaway". Nothing was written.');
  process.exit(1);
}
const say = console.log.bind(console);

// One password per kind of account, kept across runs in the git-ignored accounts file.
const previous = existsSync(ACCOUNTS_FILE) ? JSON.parse(readFileSync(ACCOUNTS_FILE, 'utf8')) : {};
const makePassword = () => 'S16-' + randomBytes(6).toString('hex') + '-Aa1!';
const passwords = { seller: previous.passwords?.seller ?? makePassword(), team: previous.passwords?.team ?? makePassword(), admin: previous.passwords?.admin ?? makePassword() };

// Pictures: read once, before anything is written.
const pictures = new Map();
for (const plan of STORE_PLAN) {
  const spec = storeSpec(plan);
  for (const item of picturePlan(spec)) {
    const path = join(IMAGES, item.file);
    if (!existsSync(path)) {
      console.error('seed-sprint16: missing picture ' + item.file + '. Nothing was written.');
      process.exit(3);
    }
    pictures.set(spec.key + '/' + item.key, { bytes: readFileSync(path), mime: item.mime, name: item.file.split('/').pop(), alt: 'S16 ' + plan.id + ': ' + (ALT_TEXT[spec.key]?.[item.key] ?? item.key) });
  }
}

delete process.env.MONGODB_URI;
for (const name of ['STOREFRONT_URL', 'ADMIN_BACKEND_URL', 'ADMIN_BACKEND_API_URL', 'RESEND_API_KEY', 'SMTP_HOST', 'SMTP_PASS', 'EXPO_PUSH_ACCESS_TOKEN']) delete process.env[name];
// Emails of the seed (order confirmations, invites) go to the simulated outbox when the launcher set it, else only to the outbox collection.
if ((process.env.EMAIL_TRANSPORT ?? '') === '') process.env.EMAIL_PROVIDER = 'log';
for (const name of ['SELLER_AUTH_SECRET', 'ORDER_ACCESS_SECRET', 'PREVIEW_TOKEN_SECRET', 'CLIENT_ADDRESS_SIGNING_SECRET', 'UNSUBSCRIBE_SIGNING_SECRET']) {
  process.env[name] ||= randomBytes(32).toString('hex');
}

// Media: the Cloudinary upload is answered inside this process; the file is written to verify/example-stores-media.
const LOCAL_CLOUD = 's16-local';
process.env.CLOUDINARY_CLOUD_NAME = LOCAL_CLOUD;
process.env.CLOUDINARY_API_KEY = 'local';
process.env.CLOUDINARY_API_SECRET = randomBytes(16).toString('hex');
{
  const realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const prefix = 'https://api.cloudinary.com/v1_1/' + LOCAL_CLOUD + '/';
    if (!url.startsWith(prefix)) return realFetch(input, init);
    const action = url.slice(prefix.length);
    const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
    if (action === 'image/upload') {
      const bytes = Buffer.from(await init.body.get('file').arrayBuffer());
      const size = imageSize(bytes);
      if (size === null) return new Response('{"error":{"message":"Invalid image file"}}', { status: 400 });
      const ext = size.type === 'jpeg' ? 'jpg' : size.type;
      const publicId = String(init.body.get('folder')) + '/' + createHash('sha256').update(bytes).digest('hex').slice(0, 20);
      const file = join(MEDIA_DIR, publicId + '.' + ext);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, bytes);
      return json({ secure_url: MEDIA_BASE + '/' + publicId + '.' + ext, public_id: publicId, resource_type: 'image', width: size.width, height: size.height, bytes: bytes.length, format: ext });
    }
    if (action.endsWith('/destroy')) return json({ result: 'ok' });
    return new Response('{"error":{"message":"not supported by the local stand-in"}}', { status: 400 });
  };
}

console.log = console.info = console.warn = () => undefined;

const SRC = new URL('../../apps/seller/backend/src/', import.meta.url);
const load = (path) => import(new URL(path, SRC).href);
const requireSeller = createRequire(new URL('../../apps/seller/backend/package.json', import.meta.url));
const { NextRequest } = requireSeller('next/server');
globalThis.__sellerMongo = { promise: requireSeller('mongoose').connect(uri, { bufferCommands: false, heartbeatFrequencyMS: 1_000_000_000 }) };
await globalThis.__sellerMongo.promise;

const services = await load('lib/services.ts');
const { connectSellerDb } = await load('lib/mongo.ts');
const { issueToken } = await load('lib/accounts.ts');
const { provisionStore } = await load('lib/workspace.ts');
const { ensureSellerMirror } = await load('lib/seller-mirror.ts');
const { requestUpgrade, claimPayment } = await load('lib/subscription-payments.ts');
const { confirmPayment } = await load('lib/subscription-payment-admin.ts');
const { transitionOrder } = await load('lib/order-transition.ts');
const { cancelOrder } = await load('lib/order-cancel.ts');
const { decideConfirmation } = await load('lib/order-confirmation.ts');
const { refundCapFor } = await load('lib/returns.ts');
const { inviteMember, acceptInvite, newInviteToken } = await load('lib/team.ts');
const r = async (path) => load('app/api/' + path + '/route.ts');
const routes = {
  store: await r('stores/[id]'),
  goLive: await r('stores/[id]/go-live'),
  branding: await r('stores/[id]/branding/[kind]'),
  media: await r('media'),
  categories: await r('categories'),
  category: await r('categories/[id]'),
  products: await r('products'),
  product: await r('products/[id]'),
  publish: await r('products/[id]/publish'),
  discounts: await r('discounts'),
  articles: await r('storeArticles'),
  pages: await r('storePages'),
  tickets: await r('tickets'),
  blocklist: await r('stores/[id]/blocklist'),
  checkout: await r('storefront/v1/stores/[id]/orders'),
  contact: await r('storefront/v1/stores/[id]/contact'),
  review: await r('storefront/v1/stores/[id]/orders/[number]/reviews'),
  returnCreate: await r('storefront/v1/stores/[id]/orders/[number]/returns'),
  returnApprove: await r('stores/[id]/returns/[returnId]/approve'),
  returnReject: await r('stores/[id]/returns/[returnId]/reject'),
  returnReceive: await r('stores/[id]/returns/[returnId]/receive'),
  returnRefund: await r('stores/[id]/returns/[returnId]/refund'),
  collect: await r('orders/[id]/payment'),
};
const { planBootstrap, PLATFORM_SETTINGS_GLOBAL_TYPE } = await import(new URL('../lib/bootstrap-admin-plan.mjs', import.meta.url).href);
const { User, Store, Product, Category, Media, Order, Discount, Review, Return, StoreArticle, StorePage, ContactMessage, SupportTicket, Subscription, SubscriptionPayment, StoreMember, BlockedContact, hashPassword } = services;

// ------------------------------------------------------------------ clock and calls (as in scripts/seed-example-stores.mjs)
const RealDate = globalThis.Date;
let offset = 0;
const ShiftedDate = new Proxy(RealDate, {
  construct: (t, argList, newTarget) => Reflect.construct(t, argList.length ? argList : [t.now() + offset], newTarget),
  apply: (t) => new t(t.now() + offset).toString(),
  get: (t, prop, receiver) => (prop === 'now' ? () => t.now() + offset : Reflect.get(t, prop, receiver)),
});
const clockAt = (millis) => {
  offset = millis - RealDate.now();
  globalThis.Date = ShiftedDate;
};
const realClock = () => {
  offset = 0;
  globalThis.Date = RealDate;
};
const settle = (ms = 250) => new Promise((done) => setTimeout(done, ms));
const NOW = RealDate.now();
const DAY = 86_400_000;

const ctxOf = (user) => ({ userId: String(user._id), userObjectId: user._id, role: 'seller', actor: 'seller', tokenVersion: user.tokenVersion ?? 0, storeRole: 'owner', emailVerified: true });
const tokenOf = (user) => issueToken(String(user._id), 'seller', user.tokenVersion ?? 0);

async function call(handler, { method = 'POST', path, token, storeId, body, form, headers = {}, params, allow = [] }) {
  const request = new NextRequest('http://seller.local' + path, {
    method,
    headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: 'JWT ' + token } : {}), ...(storeId ? { 'x-store-id': storeId } : {}), ...headers },
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const response = await handler(request, { params: Promise.resolve(params ?? {}) });
  const answer = await response.json().catch(() => null);
  if (response.status >= 300 && !allow.includes(response.status)) {
    throw new Error(`${method} ${path.replace(/[a-f0-9]{24}/g, ':id')} answered ${response.status} ${JSON.stringify(answer).slice(0, 400)}`);
  }
  return { status: response.status, answer };
}

const fileForm = (picture, alt) => {
  const form = new FormData();
  form.append('file', new Blob([picture.bytes], { type: picture.mime }), picture.name);
  if (alt !== undefined) form.append('alt', alt);
  return form;
};

// ------------------------------------------------------------------ accounts
async function platformDefaults(db) {
  const settingsDocs = await db.collection('globals').find({ globalType: PLATFORM_SETTINGS_GLOBAL_TYPE }).toArray();
  const planDocs = await db.collection('subscriptionPlans').find({}, { projection: { key: 1 } }).toArray();
  const plan = planBootstrap({ settingsDocs, planDocs, sellerUsers: [], stores: [], sellerMirrors: [] });
  const now = new Date();
  for (const row of plan.createPlans) await db.collection('subscriptionPlans').insertOne({ ...row, createdAt: now, updatedAt: now });
  if (plan.createSettings) await db.collection('globals').insertOne({ ...plan.createSettings, createdAt: now, updatedAt: now });
}

/** A verified, active account; the password is set to the one in ACCOUNTS.json on every run (so the file is always right). */
async function account({ name, email }, password, extra = {}) {
  const passwordHash = await hashPassword(password);
  const existing = await User.findOne({ email });
  if (existing) {
    await User.updateOne({ _id: existing._id }, { $set: { passwordHash, accountStatus: 'active', loginAttempts: 0, lockUntil: null, emailVerifiedAt: existing.emailVerifiedAt ?? new Date(), ...extra } });
    return User.findById(existing._id);
  }
  return User.create({ name, email, role: 'seller', store: null, passwordHash, loginAttempts: 0, accountStatus: 'active', tokenVersion: 0, emailVerifiedAt: new Date(), lockUntil: null, ...extra });
}

async function growth(owner) {
  const sellerId = String(owner._id);
  const current = await Subscription.findOne({ seller: owner._id }).lean();
  if (current?.planKey === 'growth' && current.status === 'active') return;
  let payment = await SubscriptionPayment.findOne({ seller: owner._id, isOpen: true }).lean();
  if (!payment) {
    await requestUpgrade(sellerId, 'growth');
    payment = await SubscriptionPayment.findOne({ seller: owner._id, isOpen: true }).lean();
  }
  if (payment.status === 'requested') await claimPayment(sellerId, { paymentId: String(payment._id), method: 'jazzcash', reference: 'S16-' + sellerId.slice(-6) });
  await confirmPayment({ paymentId: String(payment._id), amountRs: payment.amountRs, reason: 'Sprint 16 test seed (throwaway database)' }, 's16-seed');
}

// ------------------------------------------------------------------ one store
async function ensureStore(owner, spec) {
  let found = await Store.findOne({ owner: owner._id, name: spec.name });
  if (!found) {
    const result = await provisionStore(ctxOf(owner), spec.createName);
    if (!result.ok) throw new Error(spec.name + ': ' + JSON.stringify(result.body));
    found = await Store.findById(result.store.id);
  }
  await ensureSellerMirror(owner._id);
  return String(found._id);
}

async function removeStarterItems(storeId, owner) {
  for (const row of await Product.find({ store: storeId, isDemo: true }).select('_id').lean()) {
    await call(routes.product.DELETE, { method: 'DELETE', path: `/api/products/${row._id}`, params: { id: String(row._id) }, token: await tokenOf(owner), storeId });
  }
  for (const row of await Category.find({ store: storeId, isDemo: true }).select('_id').lean()) {
    await call(routes.category.DELETE, { method: 'DELETE', path: `/api/categories/${row._id}`, params: { id: String(row._id) }, token: await tokenOf(owner), storeId });
  }
}

async function ensureMedia(storeId, owner, spec) {
  const ids = new Map();
  process.env.CLOUDINARY_FOLDER = 's16/' + spec.testId.toLowerCase();
  for (const item of picturePlan(spec)) {
    if (item.key === 'logo') continue;
    const picture = pictures.get(spec.key + '/' + item.key);
    let row = await Media.findOne({ store: storeId, alt: picture.alt }).select('_id').lean();
    if (!row) {
      const { answer } = await call(routes.media.POST, { path: '/api/media', token: await tokenOf(owner), storeId, form: fileForm(picture, picture.alt) });
      row = { _id: answer.id };
    }
    ids.set(item.key, String(row._id));
  }
  let logoId = (await Store.findById(storeId).lean())?.storefront?.logo;
  if (!logoId) {
    await call(routes.branding.POST, { path: `/api/stores/${storeId}/branding/logo`, params: { id: storeId, kind: 'logo' }, token: await tokenOf(owner), storeId, form: fileForm(pictures.get(spec.key + '/logo')) });
    logoId = (await Store.findById(storeId).lean()).storefront.logo;
  }
  ids.set('logo', String(logoId));
  return ids;
}

async function ensureCatalogue(storeId, owner, spec, mediaId) {
  const categoryIds = new Map();
  for (const category of spec.categories) {
    let row = await Category.findOne({ store: storeId, slug: category.slug }).select('_id').lean();
    if (!row) {
      await call(routes.categories.POST, { path: '/api/categories', token: await tokenOf(owner), storeId, body: { name: category.name, slug: category.slug, description: category.description, banner: mediaId(category.banner) } });
      row = await Category.findOne({ store: storeId, slug: category.slug }).select('_id').lean();
    }
    categoryIds.set(category.slug, String(row._id));
  }
  for (const product of spec.products) {
    let row = await Product.findOne({ store: storeId, slug: product.slug }).select('_id isPublished').lean();
    if (!row) {
      await call(routes.products.POST, { path: '/api/products', token: await tokenOf(owner), storeId, body: productRequest(product, { categoryId: categoryIds.get(product.category), mediaId }) });
      row = await Product.findOne({ store: storeId, slug: product.slug }).select('_id isPublished').lean();
    }
    if (!row.isPublished) await call(routes.publish.POST, { path: `/api/products/${row._id}/publish`, params: { id: String(row._id) }, token: await tokenOf(owner), storeId });
  }
  for (const discount of spec.discounts) {
    if (await Discount.exists({ store: storeId, code: discount.code })) continue;
    await call(routes.discounts.POST, { path: '/api/discounts', token: await tokenOf(owner), storeId, body: { ...discount, isActive: true } });
  }
}

// ------------------------------------------------------------------ orders
const CHAIN = ['pending', 'confirmed', 'processing', 'dispatched', 'delivered'];

async function placeOrder(storeId, order, bySlug, times) {
  const row = await Order.findOne({ store: storeId, idempotencyKey: order.key }).lean();
  if (row) return row;
  const [name, city, address] = CUSTOMERS[order.customer];
  clockAt(times.placed);
  await call(routes.checkout.POST, {
    path: `/api/storefront/v1/stores/${storeId}/orders`,
    params: { id: storeId },
    headers: { 'idempotency-key': order.key },
    body: {
      customer: { customerName: name, phone: customerPhone(order.customer), address, city, email: shopperEmail(name) },
      lines: order.lines.map((line) => {
        const product = bySlug.get(line.slug);
        return { productId: String(product._id), variantId: String(product.variants[line.variantIndex]._id), qty: line.qty };
      }),
      paymentMethod: 'cod',
      ...(order.discountCode ? { discountCode: order.discountCode } : {}),
    },
  });
  await settle();
  realClock();
  return Order.findOne({ store: storeId, idempotencyKey: order.key }).lean();
}

async function progressOrder(storeId, owner, order, row, times) {
  const id = String(row._id);
  const actor = { userObjectId: owner._id, auditActor: 'seller:' + String(owner._id) };
  if (order.status === 'cancelled') {
    if (row.status !== 'cancelled') {
      clockAt(times.cancelled);
      const result = await cancelOrder({ orderId: id, storeId, reason: 'Customer asked to cancel on the phone', actor });
      if (result.outcome !== 'cancelled') throw new Error('cancel: ' + result.outcome);
    }
    realClock();
    return;
  }
  const targetStatus = order.status === 'returned' ? 'delivered' : order.status;
  for (let step = CHAIN.indexOf(row.status) + 1; step >= 1 && step <= CHAIN.indexOf(targetStatus); step += 1) {
    const to = CHAIN[step];
    clockAt(times[to]);
    const fresh = await Order.findById(id).lean();
    if (fresh.confirmationStatus === 'unconfirmed') await decideConfirmation({ storeId, orderId: id, actor, request: { result: 'confirmed', note: 'Confirmed on the phone' } });
    await transitionOrder(ctxOf(owner), storeId, id, { status: to, ...(to === 'dispatched' ? { courier: order.courier, trackingNumber: order.trackingNumber, trackingUrl: order.trackingUrl } : {}) });
    await settle(100);
  }
  if (targetStatus === 'delivered' && (await Order.findById(id).lean()).paymentStatus !== 'collected') {
    clockAt(times.collected);
    await call(routes.collect.POST, { path: `/api/orders/${id}/payment`, params: { id }, token: await tokenOf(owner), storeId, body: {} });
  }
  realClock();
}

async function afterDelivery(storeId, owner, order, row, times, bySlug) {
  if (!order.after) return;
  const phone = customerPhone(order.customer);
  const number = row.orderId;
  const product = bySlug.get(order.lines[0].slug);
  if (order.after.kind === 'review') {
    if (await Review.exists({ order: row._id, product: product._id })) return;
    clockAt(times.afterDelivery);
    const [name] = CUSTOMERS[order.customer];
    await call(routes.review.POST, {
      path: `/api/storefront/v1/stores/${storeId}/orders/${number}/reviews`,
      params: { id: storeId, number },
      body: { phone, productId: String(product._id), rating: order.after.rating, title: order.after.title, body: order.after.body, displayName: name.split(' ')[0] + ' ' + name.split(' ')[1][0] + '.' },
    });
    await settle(120);
    realClock();
    return;
  }
  let ret = await Return.findOne({ store: storeId, order: row._id }).lean();
  const items = order.lines.map((line) => ({ productId: String(bySlug.get(line.slug)._id), variantId: String(bySlug.get(line.slug).variants[line.variantIndex]._id), quantity: line.qty }));
  if (!ret) {
    clockAt(times.afterDelivery);
    const notes = { damaged: 'It arrived damaged.', changed_mind: 'Changed my mind, unused, in the box.', wrong_item: 'I ordered a different colour.', other: 'It was a gift and they already have one.' };
    await call(routes.returnCreate.POST, {
      path: `/api/storefront/v1/stores/${storeId}/orders/${number}/returns`,
      params: { id: storeId, number },
      body: { phone, items: order.after.outcome === 'refunded' ? items : items.slice(0, 1), reasonCode: order.after.reasonCode, note: notes[order.after.reasonCode] },
    });
    await settle(120);
    ret = await Return.findOne({ store: storeId, order: row._id }).lean();
  }
  const id = String(ret._id);
  const base = { params: { id: storeId, returnId: id }, storeId };
  const path = (action) => `/api/stores/${storeId}/returns/${id}/${action}`;
  const outcome = order.after.outcome;
  if (outcome === 'rejected' && ret.status === 'requested') {
    clockAt(times.returnApproved);
    await call(routes.returnReject.POST, { ...base, path: path('reject'), token: await tokenOf(owner), body: { reason: 'The item was used and cannot be resold.' } });
  }
  if ((outcome === 'approved' || outcome === 'refunded') && ret.status === 'requested') {
    clockAt(times.returnApproved);
    await call(routes.returnApprove.POST, { ...base, path: path('approve'), token: await tokenOf(owner) });
    ret = await Return.findById(id).lean();
  }
  if (outcome === 'refunded' && ret.status === 'approved') {
    clockAt(times.returnReceived);
    await call(routes.returnReceive.POST, { ...base, path: path('receive'), token: await tokenOf(owner), body: { items: items.map((item) => ({ ...item, restock: true })) } });
    ret = await Return.findById(id).lean();
  }
  if (outcome === 'refunded' && ret.status === 'received') {
    clockAt(times.refunded);
    const siblings = await Return.find({ store: storeId, order: row._id, status: { $in: ['received', 'refunded'] } }).lean();
    const amount = (refundCapFor(ret, await Order.findById(row._id).lean(), siblings) ?? 0) - (ret.refundAmount ?? 0);
    if (amount > 0) await call(routes.returnRefund.POST, { ...base, path: path('refund'), token: await tokenOf(owner), body: { amount, method: 'jazzcash', reference: 'JC-' + row.orderId } });
  }
  await settle(120);
  realClock();
}

// ------------------------------------------------------------------ words, ticket, team, block list, admins
async function ensureWords(storeId, owner, spec, mediaId) {
  if (!(await StoreArticle.exists({ store: storeId, slug: spec.article.slug }))) {
    const { article } = spec;
    await call(routes.articles.POST, { path: '/api/storeArticles', token: await tokenOf(owner), storeId, body: { title: article.title, slug: article.slug, excerpt: article.excerpt, content: article.content, coverImage: mediaId(article.cover), status: 'published', tags: article.tags } });
  }
  if (!(await StorePage.exists({ store: storeId, slug: spec.page.slug }))) {
    await call(routes.pages.POST, { path: '/api/storePages', token: await tokenOf(owner), storeId, body: { title: spec.page.title, slug: spec.page.slug, body: spec.page.body, status: 'published', showInFooter: true } });
  }
  for (const message of spec.contact) {
    if (await ContactMessage.exists({ store: storeId, message: message.message })) continue;
    const [name] = CUSTOMERS[message.customer];
    await call(routes.contact.POST, { path: `/api/storefront/v1/stores/${storeId}/contact`, params: { id: storeId }, body: { name, email: shopperEmail(name), phone: customerPhone(message.customer), message: message.message, consent: true } });
  }
  if (!(await SupportTicket.exists({ store: storeId, subject: spec.ticket.subject }))) {
    await call(routes.tickets.POST, { path: '/api/tickets', token: await tokenOf(owner), body: { subject: spec.ticket.subject, message: spec.ticket.message, store: storeId } });
  }
}

async function ensureTeam(storeId, owner, password) {
  const out = [];
  for (const member of TEAM) {
    const user = await account(member, password);
    let row = await StoreMember.findOne({ store: storeId, email: member.email }).lean();
    if (!row) {
      await inviteMember(storeId, { userId: String(owner._id), userObjectId: owner._id, role: 'owner' }, { email: member.email, role: member.role });
      row = await StoreMember.findOne({ store: storeId, email: member.email }).lean();
    }
    if (row.status === 'invited') {
      // The invite email holds the only copy of the raw token; the seed puts a token it knows on the row and accepts through the same function.
      const token = newInviteToken(new Date());
      await StoreMember.updateOne({ _id: row._id, status: 'invited' }, { $set: { tokenHash: token.tokenHash, expiresAt: token.expiresAt } });
      await acceptInvite({ userId: String(user._id), userObjectId: user._id }, token.raw);
    }
    out.push({ role: member.role, name: member.name, email: member.email, store: storeId });
  }
  return out;
}

async function ensureBlockedPhone(storeId, owner) {
  if ((await BlockedContact.countDocuments({ store: storeId, kind: 'phone' })) > 0) return;
  await call(routes.blocklist.POST, { path: `/api/stores/${storeId}/blocklist`, params: { id: storeId }, token: await tokenOf(owner), storeId, body: { kind: 'phone', value: BLOCKED_PHONE, reason: 'S16 test: refused orders' }, allow: [409] });
}

async function ensureAdmins(password) {
  const out = [];
  for (const admin of ADMINS) {
    const passwordHash = await hashPassword(password);
    const existing = await User.findOne({ email: admin.email }).lean();
    if (existing && existing.role !== 'admin') throw new Error(admin.email + ' exists and is not an admin');
    if (existing) await User.updateOne({ _id: existing._id }, { $set: { passwordHash, adminLevel: admin.level, accountStatus: 'active', loginAttempts: 0, lockUntil: null } });
    else await User.create({ name: admin.name, email: admin.email, role: 'admin', adminLevel: admin.level, store: null, passwordHash, loginAttempts: 0, lockUntil: null, accountStatus: 'active', tokenVersion: 0, emailVerifiedAt: new Date() });
    out.push({ level: admin.level, name: admin.name, email: admin.email });
  }
  return out;
}

// ------------------------------------------------------------------ run
async function seedStore(plan, owner, accounts) {
  const spec = storeSpec(plan);
  const storeId = await ensureStore(owner, spec);
  await removeStarterItems(storeId, owner);
  const media = await ensureMedia(storeId, owner, spec);
  const mediaId = (key) => {
    const id = media.get(key);
    if (!id) throw new Error(plan.id + ': no picture ' + key);
    return id;
  };
  clockAt(NOW - 47 * DAY);
  const settings = settingsRequest(spec, mediaId);
  settings.payout = { ...settings.payout, accountTitle: owner.name };
  await call(routes.store.PATCH, { method: 'PATCH', path: `/api/stores/${storeId}`, params: { id: storeId }, token: await tokenOf(owner), body: settings });
  await ensureCatalogue(storeId, owner, spec, mediaId);
  const storeDoc = await Store.findById(storeId).lean();
  if (storeDoc.status !== 'active') await call(routes.goLive.POST, { path: `/api/stores/${storeId}/go-live`, params: { id: storeId }, token: await tokenOf(owner), storeId });
  realClock();

  const bySlug = new Map((await Product.find({ store: storeId, deletedAt: null }).lean()).map((row) => [row.slug, row]));
  const { orders } = planStore(spec);
  for (const order of orders) order.key = orderKey(plan, order.key);
  const timeline = orders.map((order) => ({ order, times: orderTimes(order, NOW) })).sort((a, b) => a.times.placed - b.times.placed);
  for (const { order, times } of timeline) {
    const row = await placeOrder(storeId, order, bySlug, times);
    await progressOrder(storeId, owner, order, row, times);
    await afterDelivery(storeId, owner, order, await Order.findById(row._id).lean(), times, bySlug);
  }
  await ensureWords(storeId, owner, spec, mediaId);
  await settle(800);
  const fresh = await Store.findById(storeId).select('slug name status').lean();
  const statuses = {};
  for (const row of await Order.find({ store: storeId }).select('status').lean()) statuses[row.status] = (statuses[row.status] ?? 0) + 1;
  const entry = {
    id: plan.id,
    storeId,
    name: fresh.name,
    slug: fresh.slug,
    status: fresh.status,
    theme: spec.theme,
    seller: plan.seller,
    products: await Product.countDocuments({ store: storeId, deletedAt: null }),
    categories: await Category.countDocuments({ store: storeId }),
    discounts: await Discount.countDocuments({ store: storeId }),
    orders: await Order.countDocuments({ store: storeId }),
    orderStatuses: statuses,
    returns: await Return.countDocuments({ store: storeId }),
    reviews: await Review.countDocuments({ store: storeId }),
    customers: new Set((await Order.find({ store: storeId }).select('phone').lean()).map((row) => row.phone)).size,
    contactMessages: await ContactMessage.countDocuments({ store: storeId }),
    tickets: await SupportTicket.countDocuments({ store: storeId }),
    media: await Media.countDocuments({ store: storeId }),
  };
  accounts.stores.push(entry);
  say(`${plan.id} ${entry.name} (${entry.slug}): products ${entry.products}, orders ${entry.orders} ${JSON.stringify(statuses)}, returns ${entry.returns}, reviews ${entry.reviews}, customers ${entry.customers}, tickets ${entry.tickets}`);
  return storeId;
}

async function main() {
  const mongoose = await connectSellerDb();
  await platformDefaults(mongoose.connection.db);
  const accounts = {
    note: 'Sprint 16 test accounts (throwaway database only, git-ignored). Made by scripts/test/seed-sprint16.mjs. Never copy into a tracked file.',
    generatedAt: new RealDate(NOW).toISOString(),
    passwords,
    sellers: [],
    team: [],
    admins: [],
    stores: [],
    blockedPhone: { store: 'A1', phone: BLOCKED_PHONE },
    urls: { sellerPortal: 'http://localhost:3002', admin: 'http://localhost:4020', storefront: 'http://localhost:3000' },
  };
  const owners = new Map();
  for (const seller of SELLERS) {
    const user = await account(seller, passwords.seller);
    if (seller.plan === 'growth') await growth(user);
    owners.set(seller.key, user);
    accounts.sellers.push({ key: seller.key, name: seller.name, email: seller.email, plan: seller.plan, password: 'passwords.seller' });
  }
  for (const plan of STORE_PLAN) {
    const storeId = await seedStore(plan, owners.get(plan.seller), accounts);
    if (plan.id === 'A1') {
      accounts.team = (await ensureTeam(storeId, owners.get('A'), passwords.team)).map((row) => ({ ...row, storeTestId: 'A1', password: 'passwords.team' }));
      await ensureBlockedPhone(storeId, owners.get('A'));
    }
  }
  accounts.admins = (await ensureAdmins(passwords.admin)).map((row) => ({ ...row, password: 'passwords.admin' }));
  mkdirSync(dirname(ACCOUNTS_FILE), { recursive: true });
  writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2) + '\n');
  say('sellers ' + accounts.sellers.length + ', team ' + accounts.team.length + ', admins ' + accounts.admins.length + ', stores ' + accounts.stores.length + ', blocked phone on A1');
  say('accounts written to verify/sprint-16/ACCOUNTS.json (git-ignored; passwords not printed)');
  await settle(1500);
  await mongoose.disconnect();
}

main().then(
  () => process.exit(0),
  (err) => {
    realClock();
    console.error('seed-sprint16 failed:', err?.stack ?? err?.message ?? err);
    process.exit(1);
  },
);
