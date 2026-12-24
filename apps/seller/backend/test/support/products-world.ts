// S13-B3: the shared world of the products tests (split from test/products.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { ArchivedReview, Category, Media, Product, Review, StockMovement, Store, assertCan, signSession } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { publishProblem } from '@/lib/product-lifecycle';
import { setPlanLoader, type EffectivePlan } from '@/lib/plan';
import { purgeExpiredProducts, retentionCutoff, toArchivedReview, trashDaysLeft, type PurgeableProduct } from '@/lib/trash';

export const SECRET = 'x'.repeat(40);

export const SELLER_A = '65a000000000000000000001';
export const SELLER_B = '65a000000000000000000002';
export const ADMIN = '65a000000000000000000003';
export const STORE_A = '65a000000000000000000011';
export const STORE_B = '65a000000000000000000012';
export const CAT_A = '65a0000000000000000000c1';
export const CAT_B = '65a0000000000000000000c2';
export const MEDIA_A = '65a0000000000000000000e1';
export const MEDIA_B = '65a0000000000000000000e2';
export const PRODUCT_A = '65a0000000000000000000b1';
export const PRODUCT_B = '65a0000000000000000000b2';
export const DEMO_A = '65a0000000000000000000b3';
export const SIZED_A = '65a0000000000000000000b4';
export const VARIANT_A = '65a0000000000000000000d1';
export const VARIANT_B = '65a0000000000000000000d2';
export const VARIANT_DEMO = '65a0000000000000000000d3';
export const VARIANT_S = '65a0000000000000000000d4';
export const VARIANT_M = '65a0000000000000000000d5';
export const NOW = '2026-10-01T00:00:00.000Z';

export type Doc = Record<string, unknown>;

export interface VariantRow extends Doc {
  _id: unknown;
  title: string;
  sku: string | null;
  price: number;
  compareAtPrice: number | null;
  trackQuantity: boolean;
  stockQuantity: number;
  lowStockThreshold: number | null;
  optionValues: string[];
  position: number;
}

export interface ProductRow extends Doc {
  _id: string;
  store: string;
  title: string;
  slug: string;
  isPublished: boolean;
  isDemo: boolean;
  categories: string[];
  media: string[];
  videos?: string[];
  options: Array<{ name: string; values: string[] }>;
  variants: VariantRow[];
  minPrice: number;
}

export interface UpdateStage {
  $set?: Doc;
  $inc?: Record<string, number>;
}

export interface StubQuery {
  select: () => StubQuery;
  sort: () => StubQuery;
  skip: () => StubQuery;
  limit: () => StubQuery;
  populate: () => StubQuery;
  lean: () => Promise<unknown>;
}

export const mongooseStub = mongoose as unknown as { connect: () => Promise<unknown> };
export const ProductStub = Product as unknown as {
  find: (filter: Doc) => StubQuery;
  findOne: (filter: Doc) => StubQuery;
  findOneAndUpdate: (filter: Doc, update: UpdateStage[] | UpdateStage) => StubQuery;
  countDocuments: (filter: Doc) => Promise<number>;
  exists: (filter: Doc) => Promise<unknown>;
  create: (doc: Doc) => Promise<Doc>;
  deleteOne: (filter: Doc) => Promise<unknown>;
};
export const CategoryStub = Category as unknown as {
  countDocuments: (filter: { store: string; _id: { $in: string[] } }) => Promise<number>;
  findOne: (filter: Doc) => StubQuery;
};
export const MediaStub = Media as unknown as {
  countDocuments: (filter: { store: string; _id: { $in: string[] }; resourceType?: unknown }) => Promise<number>;
};
export const StoreStub = Store as unknown as {
  exists: (filter: Doc) => Promise<unknown>;
  findOne: (filter: Doc) => StubQuery;
  findById: (id: string) => StubQuery;
};

export type RouteContext = { params: Promise<{ id: string }> };
export type CollectionHandler = (request: NextRequest) => Promise<Response>;
export type ItemHandler = (request: NextRequest, context: RouteContext) => Promise<Response>;
export type LiveListHandler = (request: NextRequest, context: RouteContext) => Promise<Response>;

export let listGET: CollectionHandler;
export let createPOST: CollectionHandler;
export let itemGET: ItemHandler;
export let itemPATCH: ItemHandler;
export let itemDELETE: ItemHandler;
export let liveListGET: LiveListHandler;

export let tokenA = '';
export let tokenB = '';
export let adminToken = '';

export let products: ProductRow[];
export let writes: number;
/** Runs after the route's read and before its write: the moment a shopper's order can land. */
export let betweenReadAndWrite: () => void;
export const setBetweenReadAndWrite = (value: typeof betweenReadAndWrite): typeof betweenReadAndWrite => (betweenReadAndWrite = value);
export let restore: () => void;
export let reviews: Doc[];
export const setReviews = (value: typeof reviews): typeof reviews => (reviews = value);
export let archived: Doc[];
export let publishPOST: ItemHandler;
export let unpublishPOST: ItemHandler;
export let restorePOST: ItemHandler;
export let retentionPOST: CollectionHandler;
export let adjustPOST: CollectionHandler;
export let inventoryGET: CollectionHandler;
export let historyGET: CollectionHandler;
export let movements: Doc[];
export const setMovements = (value: typeof movements): typeof movements => (movements = value);

export const MovementStub = StockMovement as unknown as {
  create: (doc: Doc) => Promise<unknown>;
  find: (filter: Doc) => unknown;
  countDocuments: (filter: Doc) => Promise<number>;
};
export const ReviewStub = Review as unknown as { find: (filter: Doc) => unknown; deleteMany: (filter: Doc) => Promise<unknown> };
export const ArchiveStub = ArchivedReview as unknown as {
  bulkWrite: (ops: Array<{ updateOne: { filter: { _id: unknown }; update: { $setOnInsert: Doc } } }>) => Promise<unknown>;
};

before(async () => {
  process.env.SELLER_AUTH_SECRET = SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  tokenA = await signSession({ sub: SELLER_A, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  tokenB = await signSession({ sub: SELLER_B, role: 'seller' }, SECRET, SELLER_AUDIENCE);
  adminToken = await signSession({ sub: ADMIN, role: 'admin' }, SECRET, SELLER_AUDIENCE);
  const collection = await import('../../src/app/api/products/route');
  const item = await import('../../src/app/api/products/[id]/route');
  const live = await import('../../src/app/api/storefront/v1/stores/[id]/products/route');
  listGET = collection.GET;
  createPOST = collection.POST;
  itemGET = item.GET;
  itemPATCH = item.PATCH;
  itemDELETE = item.DELETE;
  liveListGET = live.GET;
  publishPOST = (await import('../../src/app/api/products/[id]/publish/route')).POST;
  unpublishPOST = (await import('../../src/app/api/products/[id]/unpublish/route')).POST;
  restorePOST = (await import('../../src/app/api/products/[id]/restore/route')).POST;
  retentionPOST = (await import('../../src/app/api/internal/retention/route')).POST;
  adjustPOST = (await import('../../src/app/api/inventory/adjust/route')).POST;
  inventoryGET = (await import('../../src/app/api/inventory/route')).GET;
  historyGET = (await import('../../src/app/api/inventory/history/route')).GET;
});

export function variantMatches(candidate: Doc, clause: Doc): boolean {
  return Object.entries(clause).every(([key, value]) => {
    if (key === '$or') return (value as Doc[]).some((inner) => variantMatches(candidate, inner));
    if (typeof value === 'object' && value !== null) {
      const bound = value as { $gt?: number; $gte?: number; $lte?: number };
      const number = Number(candidate[key]);
      if (bound.$gt !== undefined) return number > bound.$gt;
      if (bound.$gte !== undefined) return number >= bound.$gte;
      if (bound.$lte !== undefined) return number <= bound.$lte;
    }
    return String(candidate[key]) === String(value);
  });
}

export function matches(row: ProductRow, filter: Doc): boolean {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return (value as Doc[]).some((clause) => matches(row, clause));
    if (key === 'variants') return row.variants.some((candidate) => variantMatches(candidate, (value as { $elemMatch: Doc }).$elemMatch));
    if (value === null) return (row[key] ?? null) === null;
    if (key === 'deletedBy.role') return (row.deletedBy as { role?: string } | null)?.role !== (value as { $ne: string }).$ne;
    if (typeof value === 'object' && value !== null && '$type' in value && !('$lt' in value) && !('$in' in value)) return !!row[key];
    if (typeof value === 'object' && value !== null && '$regex' in value) {
      const { $regex, $options } = value as { $regex: string; $options?: string };
      return new RegExp($regex, $options).test(String(row[key]));
    }
    if (typeof value === 'object' && value !== null && '$lt' in value) {
      return !!row[key] && new Date(row[key] as string) < (value as { $lt: Date }).$lt;
    }
    if (key !== '_id' && typeof value === 'object' && value !== null && '$ne' in value) {
      return (row[key] ?? null) !== (value as { $ne: unknown }).$ne;
    }
    if (key === 'variants._id') {
      return (value as { $all: unknown[] }).$all.every((id) => row.variants.some((variant) => String(variant._id) === String(id)));
    }
    if (key === 'variants.sku') {
      return row.variants.some((variant) => variant.sku !== null && (value as { $in: string[] }).$in.includes(variant.sku));
    }
    if (key === '_id' && typeof value === 'object' && value !== null) return row._id !== String((value as { $ne: unknown }).$ne);
    return String(row[key]) === String(value);
  });
}

/** What .populate().lean() gives: a copy, with the relations as documents. */
export const leaned = (row: ProductRow): Doc => ({
  ...structuredClone(row),
  categories: row.categories.map((id) => ({ _id: id, name: 'Lawn', slug: 'lawn' })),
  media: row.media.map((id) => ({ _id: id, url: 'https://cdn.test/' + id + '.jpg', alt: null })),
  videos: (row.videos ?? []).map((id) => ({ _id: id, url: 'https://cdn.test/' + id + '.mp4', posterUrl: 'https://cdn.test/' + id + '.jpg', duration: 30 })),
});

export function query(rows: ProductRow[], single: boolean): StubQuery {
  const q: StubQuery = {
    select: () => q,
    sort: () => q,
    skip: () => q,
    limit: () => q,
    populate: () => q,
    lean: async () => (single ? (rows[0] ? leaned(rows[0]) : null) : rows.map(leaned)),
  };
  return q;
}

/** The expressions a product PATCH uses, evaluated as the database would, against the stored document. */
export function evaluate(expression: unknown, doc: Doc, vars: Doc = {}): unknown {
  if (typeof expression === 'string') {
    if (expression.startsWith('$$')) {
      const [name, ...path] = expression.slice(2).split('.');
      return path.reduce<unknown>((value, key) => (value as Doc | undefined)?.[key], vars[name]);
    }
    return expression.startsWith('$') ? doc[expression.slice(1)] : expression;
  }
  if (Array.isArray(expression)) return expression.map((entry) => evaluate(entry, doc, vars));
  if (typeof expression !== 'object' || expression === null || expression instanceof Date) return expression;

  const op = expression as Doc;
  if ('$literal' in op) return op.$literal;
  if ('$mergeObjects' in op) return Object.assign({}, ...(evaluate(op.$mergeObjects, doc, vars) as Doc[]));
  if ('$arrayElemAt' in op) {
    const [list, index] = evaluate(op.$arrayElemAt, doc, vars) as [unknown[], number];
    return list[index];
  }
  if ('$eq' in op) {
    const [left, right] = evaluate(op.$eq, doc, vars) as [unknown, unknown];
    return String(left) === String(right);
  }
  if ('$filter' in op) {
    const { input, as, cond } = op.$filter as { input: unknown; as: string; cond: unknown };
    return (evaluate(input, doc, vars) as unknown[]).filter((entry) => evaluate(cond, doc, { ...vars, [as]: entry }));
  }
  if ('$let' in op) {
    const spec = op.$let as { vars: Doc; in: unknown };
    const bound = Object.fromEntries(Object.entries(spec.vars).map(([name, value]) => [name, evaluate(value, doc, vars)]));
    return evaluate(spec.in, doc, { ...vars, ...bound });
  }
  return Object.fromEntries(Object.entries(op).map(([key, value]) => [key, evaluate(value, doc, vars)]));
}

export const variant = (id: string, overrides: Partial<VariantRow> = {}): VariantRow => ({
  _id: id,
  title: 'Default',
  sku: null,
  barcode: null,
  price: 1000,
  compareAtPrice: null,
  trackQuantity: true,
  stockQuantity: 7,
  lowStockThreshold: null,
  optionValues: [],
  imageId: null,
  position: 0,
  ...overrides,
});

export const product = (id: string, store: string, variants: VariantRow[], overrides: Partial<ProductRow> = {}): ProductRow => ({
  _id: id,
  store,
  title: 'Kurta ' + id.slice(-2),
  slug: 'kurta-' + id.slice(-2),
  isPublished: false,
  isDemo: false,
  isFeatured: false,
  hideWhenOutOfStock: false,
  deletedAt: null,
  deletedBy: null,
  categories: [store === STORE_A ? CAT_A : CAT_B],
  media: [],
  options: [],
  variants,
  minPrice: Math.min(...variants.map((v) => v.price)),
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

export const ownedCount = (ids: string[], store: string, owner: Record<string, string>): number =>
  ids.filter((id) => owner[id] === store).length;

beforeEach(() => {
  products = [
    product(PRODUCT_A, STORE_A, [variant(VARIANT_A)]),
    product(PRODUCT_B, STORE_B, [variant(VARIANT_B)]),
    product(DEMO_A, STORE_A, [variant(VARIANT_DEMO)], { isDemo: true }),
    product(
      SIZED_A,
      STORE_A,
      [
        variant(VARIANT_S, { title: 'S', optionValues: ['S'], price: 900, stockQuantity: 3 }),
        variant(VARIANT_M, { title: 'M', optionValues: ['M'], price: 1100, stockQuantity: 0, position: 1 }),
      ],
      { options: [{ name: 'Size', values: ['S', 'M', 'L'] }] },
    ),
  ];
  writes = 0;
  betweenReadAndWrite = () => {};
  reviews = [];
  archived = [];

  const saved = {
    connect: mongooseStub.connect,
    find: ProductStub.find,
    findOne: ProductStub.findOne,
    update: ProductStub.findOneAndUpdate,
    count: ProductStub.countDocuments,
    exists: ProductStub.exists,
    create: ProductStub.create,
    remove: ProductStub.deleteOne,
    categoryCount: CategoryStub.countDocuments,
    categoryFindOne: CategoryStub.findOne,
    mediaCount: MediaStub.countDocuments,
    storeExists: StoreStub.exists,
    storeFindOne: StoreStub.findOne,
    storeFindById: StoreStub.findById,
    reviewFind: ReviewStub.find,
    reviewDelete: ReviewStub.deleteMany,
    archive: ArchiveStub.bulkWrite,
    movement: MovementStub.create,
    movementFind: MovementStub.find,
    movementCount: MovementStub.countDocuments,
  };

  movements = [];
  const movementsOf = (filter: Doc): Doc[] =>
    movements.filter((movement) => Object.entries(filter).every(([key, value]) => String(movement[key]) === String(value)));
  MovementStub.create = async (doc) => doc;
  MovementStub.find = (filter) => {
    const q = { sort: () => q, skip: () => q, limit: () => q, lean: async () => movementsOf(filter) };
    return q;
  };
  MovementStub.countDocuments = async (filter) => movementsOf(filter).length;
  ReviewStub.find = (filter) => {
    const q = {
      select: () => q,
      lean: async () => reviews.filter((review) => String(review.product) === String(filter.product) && String(review.store) === String(filter.store)),
    };
    return q;
  };
  ReviewStub.deleteMany = async (filter) => {
    reviews = reviews.filter((review) => String(review.product) !== String(filter.product));
    return {};
  };
  ArchiveStub.bulkWrite = async (ops) => {
    for (const op of ops) {
      if (!archived.some((row) => row._id === op.updateOne.filter._id)) {
        archived.push({ _id: op.updateOne.filter._id, ...op.updateOne.update.$setOnInsert });
      }
    }
    return {};
  };
  mongooseStub.connect = async () => mongoose;
  ProductStub.find = (filter) => query(products.filter((row) => matches(row, filter)), false);
  ProductStub.findOne = (filter) => query(products.filter((row) => matches(row, filter)), true);
  ProductStub.countDocuments = async (filter) => products.filter((row) => matches(row, filter)).length;
  ProductStub.exists = async (filter) => (products.some((row) => matches(row, filter)) ? { _id: 'x' } : null);
  ProductStub.create = async (doc) => {
    if (products.some((row) => row.store === doc.store && row.slug === doc.slug)) {
      throw Object.assign(new Error('E11000 duplicate key error'), { code: 11000 });
    }
    const variants = (doc.variants as VariantRow[]).map((row, index) => ({ ...row, _id: '65a0000000000000000000f' + index }));
    const row = { ...doc, _id: '65a0000000000000000000a1', variants, createdAt: NOW, updatedAt: NOW } as unknown as ProductRow;
    products.push(row);
    return row;
  };
  ProductStub.findOneAndUpdate = (filter, update) => {
    betweenReadAndWrite();
    writes += 1;
    const row = products.find((candidate) => matches(candidate, filter));
    if (row) {
      const stored = { ...row };
      for (const stage of Array.isArray(update) ? update : [update]) {
        for (const [field, value] of Object.entries(stage.$set ?? {})) (row as Doc)[field] = evaluate(value, stored);
        const delta = stage.$inc?.['variants.$.stockQuantity'];
        if (delta !== undefined) {
          const wanted = String((filter.variants as { $elemMatch: { _id: unknown } }).$elemMatch._id);
          const target = row.variants.find((candidate) => String(candidate._id) === wanted);
          if (target) target.stockQuantity += delta;
        }
      }
    }
    return query(row ? [row] : [], true);
  };
  ProductStub.deleteOne = async (filter) => {
    const before = products.length;
    products = products.filter((row) => !matches(row, filter));
    return { deletedCount: before - products.length };
  };
  CategoryStub.countDocuments = async (filter) =>
    ownedCount(filter._id.$in, filter.store, { [CAT_A]: STORE_A, [CAT_B]: STORE_B });
  CategoryStub.findOne = () => ({ select: () => CategoryStub.findOne({}), lean: async () => null }) as unknown as StubQuery;
  MediaStub.countDocuments = async (filter) =>
    ownedCount(filter._id.$in, filter.store, { [MEDIA_A]: STORE_A, [MEDIA_B]: STORE_B });
  StoreStub.exists = async (filter) => {
    const owners: Record<string, string> = { [STORE_A]: SELLER_A, [STORE_B]: SELLER_B };
    return owners[String(filter._id)] === String(filter.owner) ? { _id: filter._id } : null;
  };
  StoreStub.findOne = (filter) => {
    const id = String(filter.owner) === SELLER_B ? STORE_B : STORE_A;
    const q = { select: () => q, sort: () => q, lean: async () => ({ _id: id }) };
    return q as unknown as StubQuery;
  };
  StoreStub.findById = () => {
    const q = { select: () => q, lean: async () => ({ status: 'active' }) };
    return q as unknown as StubQuery;
  };

  restore = () => {
    mongooseStub.connect = saved.connect;
    ProductStub.find = saved.find;
    ProductStub.findOne = saved.findOne;
    ProductStub.findOneAndUpdate = saved.update;
    ProductStub.countDocuments = saved.count;
    ProductStub.exists = saved.exists;
    ProductStub.create = saved.create;
    ProductStub.deleteOne = saved.remove;
    CategoryStub.countDocuments = saved.categoryCount;
    CategoryStub.findOne = saved.categoryFindOne;
    MediaStub.countDocuments = saved.mediaCount;
    StoreStub.exists = saved.storeExists;
    StoreStub.findOne = saved.storeFindOne;
    StoreStub.findById = saved.storeFindById;
    ReviewStub.find = saved.reviewFind;
    ReviewStub.deleteMany = saved.reviewDelete;
    ArchiveStub.bulkWrite = saved.archive;
    MovementStub.create = saved.movement;
    MovementStub.find = saved.movementFind;
    MovementStub.countDocuments = saved.movementCount;
  };
});

afterEach(() => restore());

export interface Call {
  token?: string;
  storeHeader?: string;
  body?: unknown;
  query?: string;
}

export function request(method: string, path: string, call: Call = {}): NextRequest {
  const headers: Record<string, string> = {
    authorization: 'Bearer ' + (call.token ?? tokenA),
    'x-store-id': call.storeHeader ?? STORE_A,
  };
  if (call.body !== undefined) headers['content-type'] = 'application/json';
  return new NextRequest('http://seller.test' + path + (call.query ?? ''), {
    method,
    headers,
    body: call.body === undefined ? undefined : JSON.stringify(call.body),
  });
}

export const ctx = (id: string): RouteContext => ({ params: Promise.resolve({ id }) });
export const row = (id: string): ProductRow => {
  const found = products.find((candidate) => candidate._id === id);
  assert.ok(found);
  return found;
};
export const errorCode = async (res: Response): Promise<unknown> => ((await res.json()) as { errors: Array<{ code?: unknown }> }).errors[0].code;
export const patch = (id: string, body: unknown, call: Call = {}): Promise<Response> =>
  itemPATCH(request('PATCH', '/api/products/' + id, { ...call, body }), ctx(id));
export const create = (body: unknown, call: Call = {}): Promise<Response> => createPOST(request('POST', '/api/products', { ...call, body }));

export const validCreate = { title: 'Blue Lawn Suit', categories: [CAT_A], price: 2500.4, stockQuantity: 5 };

// Helpers used by more than one of the split files (they stood between the tests before S13-B3).

export const publish = (id: string, call: Call = {}): Promise<Response> => publishPOST(request('POST', '/api/products/' + id + '/publish', call), ctx(id));
export const unpublish = (id: string, call: Call = {}): Promise<Response> => unpublishPOST(request('POST', '/api/products/' + id + '/unpublish', call), ctx(id));
export const liveIds = async (): Promise<string[]> => {
  const res = await liveListGET(new NextRequest('http://seller.test/api/storefront/v1/stores/' + STORE_A + '/products'), ctx(STORE_A));
  return ((await res.json()) as { data: Array<{ id: string }> }).data.map((item) => item.id);
};

/* ------------------------------------------------- trash ------------------------------------------------- */

export const trash = (id: string, call: Call = {}): Promise<Response> => itemDELETE(request('DELETE', '/api/products/' + id, call), ctx(id));

export const movement = (id: string, store: string, product: string, variantId: string, overrides: Doc = {}): Doc => ({
  _id: id,
  store,
  product,
  variantId,
  previousQuantity: 7,
  delta: -1,
  quantity: 6,
  reason: 'Order ORD-1',
  actor: null,
  changedAt: new Date(NOW),
  ...overrides,
});
export const trashed = (id: string, store: string, overrides: Partial<ProductRow> = {}): ProductRow =>
  product(id, store, [variant('65a0000000000000000000d9')], { deletedAt: new Date('2026-10-02T00:00:00.000Z'), deletedBy: { role: 'seller' } as never, ...overrides });
