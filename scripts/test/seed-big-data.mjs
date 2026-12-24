// Sprint 16 T10: big data for the performance tests. THROWAWAY DATABASE ONLY (the same guard as seed-sprint16.mjs, no override).
//
//   node scripts/test/throwaway.mjs run apps/seller/backend node ../../../scripts/test/seed-big-data.mjs
//
// Needs the Sprint 16 seed (seed-sprint16.mjs): it copies the shape of store A1, its products, categories and pictures.
// Creates one seller (seller-big@example.test, Growth, the password of the other test sellers) with two stores:
//   s16-big-products  1,000 published products        s16-big-orders  32 products and 5,000 orders of 1,500 shoppers over 180 days
// Every id is made from a fixed text, and only missing records are written, so a second run changes nothing.
// The records go straight into the database: through the API 5,000 orders would take hours and send 10,000 emails.
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

import { seedTarget } from './lib/sprint16-seed-plan.mjs';

const uri = (process.env.SELLER_MONGODB_URI ?? '').trim();
const target = seedTarget(uri);
if (!target.ok) {
  console.error('seed-big-data: refused (' + target.reason + '). It only runs against a local database whose name contains "throwaway". Nothing was written.');
  process.exit(1);
}

const mongoose = createRequire(new URL('../../apps/seller/backend/package.json', import.meta.url))('mongoose');
await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
const db = mongoose.connection.db;

const PRODUCTS = 1000;
const ORDERS = 5000;
const SHOPPERS = 1500;
const DAYS = 180;
const DAY = 86_400_000;
const NOW = Date.now();

const idOf = (text) => new mongoose.Types.ObjectId(createHash('sha1').update('s16-big/' + text).digest('hex').slice(0, 24));
const pad = (n, width = 5) => String(n).padStart(width, '0');

/** Inserts what is not there yet, 500 at a time. */
async function insertMissing(name, docs) {
  const collection = db.collection(name);
  const have = new Set((await collection.find({ _id: { $in: docs.map((d) => d._id) } }).project({ _id: 1 }).toArray()).map((d) => String(d._id)));
  const missing = docs.filter((d) => !have.has(String(d._id)));
  for (let i = 0; i < missing.length; i += 500) await collection.insertMany(missing.slice(i, i + 500), { ordered: true });
  console.log(name + ': ' + missing.length + ' added, ' + have.size + ' already there');
}

const source = await db.collection('stores').findOne({ slug: 's16-a1-basics' });
const owner = await db.collection('users').findOne({ email: 'seller-a@example.test' });
if (!source || !owner) {
  console.error('seed-big-data: run seed-sprint16.mjs first. Nothing was written.');
  await mongoose.disconnect();
  process.exit(3);
}
const plan = await db.collection('subscriptions').findOne({ seller: owner._id });
const [products, categories, media] = await Promise.all([
  db.collection('products').find({ store: source._id, deletedAt: null, isPublished: true, moderation: null, 'media.0': { $exists: true } }).sort({ _id: 1 }).limit(30).toArray(),
  db.collection('categories').find({ store: source._id }).toArray(),
  db.collection('media').find({ store: source._id }).toArray(),
]);

const seller = { ...owner, _id: idOf('seller'), name: 'Big Data Seller', email: 'seller-big@example.test', createdAt: new Date(NOW - DAYS * DAY) };
delete seller.referralCode;
await insertMissing('users', [seller]);
if (plan) await insertMissing('subscriptions', [{ ...plan, _id: idOf('plan'), seller: seller._id }]);

for (const [slug, name, count] of [['s16-big-products', 'S16 Big Products', PRODUCTS], ['s16-big-orders', 'S16 Big Orders', 32]]) {
  const storeId = idOf(slug);
  const own = (id) => (id ? idOf(slug + '/' + String(id)) : id);
  const front = source.storefront ?? {};
  await insertMissing('media', media.map((m) => ({ ...m, _id: own(m._id), store: storeId, cloudinaryPublicId: slug + '/' + String(m._id) })));
  await insertMissing('categories', categories.map((c) => ({ ...c, _id: own(c._id), store: storeId, banner: own(c.banner) })));
  await insertMissing('stores', [
    {
      ...source,
      _id: storeId,
      name,
      slug,
      owner: seller._id,
      createdAt: new Date(NOW - DAYS * DAY),
      storefront: {
        ...front,
        logo: own(front.logo),
        themeConfig: { ...front.themeConfig, heroImage: own(front.themeConfig?.heroImage) },
        content: { ...front.content, favicon: own(front.content?.favicon), aboutImage: own(front.content?.aboutImage) },
      },
    },
  ]);
  await insertMissing(
    'products',
    Array.from({ length: count }, (_, i) => {
      const from = products[i % products.length];
      const n = i + 1;
      const variants = from.variants.map((v, k) => ({ ...v, _id: idOf(slug + '/v/' + n + '/' + k), sku: 'BIG-' + pad(n, 4) + '-' + k, barcode: null, imageId: null, stockQuantity: 5 + ((n * 7 + k) % 60), price: v.price + (n % 40) * 10 }));
      return {
        ...from,
        _id: idOf(slug + '/p/' + n),
        store: storeId,
        title: from.title + ' No. ' + n,
        slug: from.slug + '-' + n,
        categories: from.categories.map(own),
        media: from.media.map(own),
        variants,
        skus: variants.map((v) => v.sku),
        minPrice: Math.min(...variants.map((v) => v.price)),
        isFeatured: n <= 8,
        createdAt: new Date(NOW - DAYS * DAY + n * 60_000),
        updatedAt: new Date(NOW - DAYS * DAY + n * 60_000),
      };
    }),
  );
}

// Orders: mostly delivered, some in every other state; the newest ones are the open ones, as in a real shop.
const FIRST = ['Ayesha', 'Bilal', 'Fatima', 'Hamza', 'Sana', 'Usman', 'Zainab', 'Ali', 'Hira', 'Omar'];
const LAST = ['Khan', 'Ahmed', 'Malik', 'Raza', 'Sheikh', 'Butt', 'Qureshi', 'Siddiqui', 'Hussain', 'Iqbal'];
const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Multan', 'Quetta', 'Peshawar', 'Faisalabad'];
const FLOW = ['pending', 'confirmed', 'processing', 'dispatched', 'delivered'];
const ordersStore = idOf('s16-big-orders');
const shelf = await db.collection('products').find({ store: ordersStore }).sort({ _id: 1 }).toArray();
const statusOf = (n) => (n > ORDERS - 200 ? FLOW[n % 4] : n % 12 === 0 ? 'cancelled' : 'delivered');

const orders = Array.from({ length: ORDERS }, (_, i) => {
  const n = i + 1;
  const shopper = (n * 7919) % SHOPPERS;
  const phone = '+92301' + pad(shopper, 7);
  const at = NOW - DAYS * DAY + Math.floor((n / ORDERS) * DAYS * DAY) - 60_000;
  const status = statusOf(n);
  const items = Array.from({ length: 1 + (n % 3) }, (_unused, k) => {
    const product = shelf[(n * 3 + k * 5) % shelf.length];
    const variant = product.variants[(n + k) % product.variants.length];
    return { _id: idOf('line/' + n + '/' + k), productId: product._id, variantId: variant._id, productTitle: product.title, variantTitle: variant.title, sku: variant.sku, unitPrice: variant.price, quantity: 1 + ((n + k) % 2), stockDeducted: true };
  });
  const subtotal = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const deliveryCharges = subtotal >= 3000 ? 0 : 200;
  const total = subtotal + deliveryCharges;
  const path = status === 'cancelled' ? ['pending', 'cancelled'] : FLOW.slice(0, FLOW.indexOf(status) + 1);
  const statusHistory = path.slice(1).map((to, k) => ({ from: path[k], to, by: seller._id, at: new Date(at + (k + 1) * 60_000), note: null }));
  const paid = status === 'delivered';
  const closed = new Date(at + path.length * 60_000);
  return {
    _id: idOf('order/' + n),
    store: ordersStore,
    orderId: 'ORD-BIG' + pad(n),
    orderGroupId: 's16-big-' + n,
    idempotencyKey: 's16-big-' + n,
    requestFingerprint: createHash('sha256').update('s16-big-' + n).digest('hex'),
    status,
    paymentMethod: 'cod',
    customerName: FIRST[shopper % 10] + ' ' + LAST[Math.floor(shopper / 10) % 10] + ' ' + shopper,
    phone,
    phoneKey: phone,
    address: 'House ' + (shopper + 1) + ', Street ' + (1 + (shopper % 30)),
    city: CITIES[shopper % CITIES.length],
    customerEmail: 'big-shopper-' + shopper + '@example.test',
    customerNote: null,
    customerWhatsapp: null,
    confirmationStatus: 'not_required',
    riskFlags: [],
    items,
    subtotal,
    deliveryCharges,
    total,
    discountCode: null,
    discountAmount: 0,
    discountSnapshot: null,
    courier: null,
    trackingNumber: null,
    trackingUrl: null,
    paymentStatus: paid ? 'paid' : 'unpaid',
    collectedAt: paid ? closed : null,
    collectedAmount: paid ? total : null,
    paidAt: paid ? closed : null,
    stripeSessionId: null,
    stripeSessionExpiresAt: null,
    cancelledAt: status === 'cancelled' ? closed : null,
    cancelReason: status === 'cancelled' ? 'Test' : null,
    statusHistory,
    notes: [],
    createdAt: new Date(at),
    updatedAt: closed,
    __v: 0,
  };
});
await insertMissing('orders', orders);
await insertMissing(
  'commissionentries',
  orders
    .filter((o) => o.status === 'delivered')
    .map((o) => ({ _id: idOf('commission/' + o.orderId), store: ordersStore, order: o._id, type: 'cod_commission', balanceEffect: 0, baseAmount: o.subtotal, rate: 0, reversesType: null, returnId: null, settledAt: null, payoutId: null, createdAt: o.collectedAt, __v: 0 })),
);

await mongoose.disconnect();
