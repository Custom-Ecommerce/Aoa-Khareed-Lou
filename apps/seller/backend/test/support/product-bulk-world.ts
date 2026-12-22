// S13-B3: the shared world of the product-bulk tests (split from test/product-bulk.test.ts): imports, stubs, hooks and helpers.
// Every *.test.ts that imports this file gets the same before/beforeEach/afterEach hooks the single file had.

import assert from 'node:assert/strict';
import { afterEach, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { SELLER_AUDIENCE } from '@/lib/accounts';
import { PRODUCT_CSV_COLUMNS, productCreateRequestSchema, productUpdateRequestSchema } from '@/lib/contracts';
import { neutraliseCell, parseCsv, restoreCell, serializeCsv } from '@/lib/product-csv';
import { copyTitle } from '@/lib/product-duplicate';
import { Category, Media, Product, Review, ArchivedReview, Store, signSession } from '@/lib/services';
import { setPlanLoader, type EffectivePlan } from '@/lib/plan';

export const AUTH_SECRET = 'x'.repeat(40);
export const SELLER = '65a000000000000000000001';
export const ADMIN = '65a000000000000000000003';
export const STORE = '65a000000000000000000011';
export const OTHER = '65a000000000000000000012';
export const CAT = '65a0000000000000000000c1';
export const OTHER_CAT = '65a0000000000000000000c2';
export const IMAGE = '65a0000000000000000000e1';
export const VIDEO = '65a0000000000000000000e2';
export const OTHER_IMAGE = '65a0000000000000000000e3';
export const SOURCE = '65a0000000000000000000b1';
export const TRASHED = '65a0000000000000000000b2';
export const DEMO = '65a0000000000000000000b3';
export const TAKEN = '65a0000000000000000000b4';
export const FOREIGN = '65a0000000000000000000b5';
export const V1 = '65a0000000000000000000d1';
export const V2 = '65a0000000000000000000d2';

export type Doc = Record<string, unknown>;

export interface VariantDoc extends Doc {
  _id: unknown;
  sku: string | null;
  price: number;
  stockQuantity: number;
  trackQuantity: boolean;
  optionValues: string[];
  imageId: unknown;
  position: number;
}

export interface Row extends Doc {
  _id: string;
  store: string;
  title: string;
  slug: string;
  isPublished: boolean;
  isDemo: boolean;
  deletedAt: Date | null;
  moderation: { reason: string } | null;
  categories: string[];
  media: string[];
  videos: string[];
  options: Array<{ name: string; values: string[] }>;
  variants: VariantDoc[];
}

export interface Chain {
  select: () => Chain;
  sort: () => Chain;
  skip: () => Chain;
  limit: () => Chain;
  populate: () => Chain;
  lean: () => Promise<unknown>;
}

export const stubs = {
  mongoose: mongoose as unknown as { connect: () => Promise<unknown> },
  product: Product as unknown as {
    find: (filter: Doc) => Chain;
    findOne: (filter: Doc) => Chain;
    findOneAndUpdate: (filter: Doc, update: unknown) => Chain;
    create: (doc: Doc) => Promise<{ _id: string }>;
    deleteOne: (filter: Doc) => Promise<{ deletedCount: number }>;
  },
  category: Category as unknown as { find: (filter: Doc) => Chain; countDocuments: (filter: Doc) => Promise<number> },
  media: Media as unknown as {
    find: (filter: Doc) => Chain;
    countDocuments: (filter: Doc) => Promise<number>;
    create: (doc: Doc) => Promise<unknown>;
  },
  store: Store as unknown as { exists: (filter: Doc) => Promise<{ _id: string } | null>; findById: (id: string) => Chain },
  review: Review as unknown as { find: () => Chain; deleteMany: () => Promise<unknown> },
  archive: ArchivedReview as unknown as { bulkWrite: () => Promise<unknown> },
};

export function matches(row: Row, filter: Doc): boolean {
  return Object.entries(filter).every(([key, value]) => {
    if (key === 'variants.sku') return row.variants.some((variant) => (value as { $in: string[] }).$in.includes(variant.sku ?? ''));
    if (key === 'variants._id') return (value as { $all: unknown[] }).$all.every((id) => row.variants.some((variant) => String(variant._id) === String(id)));
    if (value === null) return (row[key] ?? null) === null;
    if (typeof value === 'object' && value !== null) {
      if ('$in' in value) return (value as { $in: string[] }).$in.includes(String(row[key]));
      if ('$ne' in value) return String(row[key] ?? null) !== String((value as { $ne: unknown }).$ne);
    }
    return String(row[key]) === String(value);
  });
}

export let categories: Array<{ _id: string; store: string; name: string }>;
export let media: Array<{ _id: string; store: string; url: string; resourceType: string }>;
export let products: Row[];
export let writes: number;
export let mediaCreated: number;

export function view(row: Row, populated: boolean): Doc {
  if (!populated) return row;
  return {
    ...row,
    categories: row.categories.map((id) => categories.find((category) => category._id === String(id)) ?? null),
    media: row.media.map((id) => media.find((item) => item._id === String(id)) ?? null),
    videos: row.videos.map((id) => media.find((item) => item._id === String(id)) ?? null),
  };
}

export function chain(result: () => unknown, map: (value: unknown, populated: boolean) => unknown = (value) => value): Chain {
  let populated = false;
  const q: Chain = {
    select: () => q,
    sort: () => q,
    skip: () => q,
    limit: () => q,
    populate: () => {
      populated = true;
      return q;
    },
    lean: async () => map(result(), populated),
  };
  return q;
}

export function applyPipeline(row: Row, set: Doc): void {
  for (const [key, value] of Object.entries(set)) {
    if (key === 'variants') {
      row.variants = (value as Doc[]).map((entry) => {
        if ('$literal' in entry) return entry.$literal as VariantDoc;
        const merged = (entry.$mergeObjects as [{ $literal: VariantDoc }])[0].$literal;
        const stored = row.variants.find((variant) => String(variant._id) === String(merged._id));
        assert.ok(stored);
        return { ...merged, stockQuantity: stored.stockQuantity };
      });
    } else {
      row[key] = (value as { $literal: unknown }).$literal;
    }
  }
}

export const variant = (id: string, sku: string | null, optionValues: string[], stockQuantity = 7): VariantDoc => ({
  _id: id,
  title: optionValues.join(' / ') || 'Default',
  sku,
  barcode: null,
  price: 1000,
  compareAtPrice: 1500,
  trackQuantity: true,
  stockQuantity,
  lowStockThreshold: null,
  optionValues,
  imageId: optionValues.length > 0 ? IMAGE : null,
  position: 0,
});

export function product(id: string, slug: string, overrides: Partial<Row> = {}): Row {
  return {
    _id: id,
    store: STORE,
    title: slug,
    slug,
    minPrice: 1000,
    isPublished: false,
    isDemo: false,
    deletedAt: null,
    deletedBy: null,
    moderation: null,
    categories: [CAT],
    media: [IMAGE],
    videos: [VIDEO],
    tags: [],
    highlights: [],
    options: [],
    variants: [variant(id.slice(0, -2) + 'f1', null, [])],
    createdAt: new Date('2026-10-01T00:00:00.000Z'),
    updatedAt: new Date('2026-10-01T00:00:00.000Z'),
    ...overrides,
  };
}

export let importPOST: (request: NextRequest) => Promise<Response>;
export let exportGET: (request: NextRequest) => Promise<Response>;
export let duplicatePOST: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response>;
export let itemPATCH: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response>;
export let itemDELETE: (request: NextRequest, context: { params: Promise<{ id: string }> }) => Promise<Response>;
export let mediaRoute: Doc;
export let token: string;
export let adminToken: string;
export let restore: () => void;

before(async () => {
  process.env.SELLER_AUTH_SECRET = AUTH_SECRET;
  process.env.SELLER_MONGODB_URI = 'mongodb://stub.invalid/seller';
  token = await signSession({ sub: SELLER, role: 'seller' }, AUTH_SECRET, SELLER_AUDIENCE);
  adminToken = await signSession({ sub: ADMIN, role: 'admin' }, AUTH_SECRET, SELLER_AUDIENCE);
  importPOST = (await import('../../src/app/api/products/import/route')).POST;
  exportGET = (await import('../../src/app/api/products/export/route')).GET;
  duplicatePOST = (await import('../../src/app/api/products/[id]/duplicate/route')).POST;
  const item = await import('../../src/app/api/products/[id]/route');
  itemPATCH = item.PATCH;
  itemDELETE = item.DELETE;
  mediaRoute = (await import('../../src/app/api/media/route')) as unknown as Doc;
});

beforeEach(() => {
  categories = [
    { _id: CAT, store: STORE, name: 'Lawn' },
    { _id: OTHER_CAT, store: OTHER, name: 'Shoes' },
  ];
  media = [
    { _id: IMAGE, store: STORE, url: 'https://cdn.test/a.jpg', resourceType: 'image' },
    { _id: VIDEO, store: STORE, url: 'https://cdn.test/v.mp4', resourceType: 'video' },
    { _id: OTHER_IMAGE, store: OTHER, url: 'https://cdn.test/other.jpg', resourceType: 'image' },
  ];
  products = [
    product(SOURCE, 'blue-suit', {
      options: [{ name: 'Size', values: ['S', 'M'] }],
      variants: [variant(V1, 'BS-S', ['S']), variant(V2, 'BS-M', ['M'], 3)],
      seoTitle: 'Blue suit',
      avgRating: 4.5,
      reviewCount: 9,
      viewCount: 100,
    }),
    product(TRASHED, 'old-suit', {
      deletedAt: new Date('2026-10-02T00:00:00.000Z'),
      variants: [variant('65a0000000000000000000d3', 'BS-S-COPY', [])],
    }),
    product(DEMO, 'sample', { isDemo: true }),
    product(TAKEN, 'removed', { moderation: { reason: 'Counterfeit' } }),
    product(FOREIGN, 'foreign', { store: OTHER }),
  ];
  writes = 0;
  mediaCreated = 0;

  const saved = {
    connect: stubs.mongoose.connect,
    product: { ...stubs.product },
    category: { ...stubs.category },
    media: { ...stubs.media },
    store: { ...stubs.store },
    review: { ...stubs.review },
    bulk: stubs.archive.bulkWrite,
  };
  let nextId = 0x100;
  const newId = (): string => '65a00000000000000000' + (nextId++).toString(16).padStart(4, '0');

  stubs.mongoose.connect = async () => mongoose;
  stubs.product.find = (filter) => chain(() => products.filter((row) => matches(row, filter)), (rows, populated) => (rows as Row[]).map((row) => view(row, populated)));
  // Sprint 6 (S6-B3): the plan limit counts a store's live products (not in trash, not the sample); the in-memory rows answer it.
  stubs.product.countDocuments = async (filter) => products.filter((p) => p.store === String(filter.store) && !p.deletedAt && !p.isDemo).length;
  stubs.product.findOne = (filter) => chain(() => products.find((row) => matches(row, filter)) ?? null, (row, populated) => (row ? view(row as Row, populated) : null));
  stubs.product.findOneAndUpdate = (filter, update) => {
    const row = products.find((candidate) => matches(candidate, filter));
    if (row) {
      writes += 1;
      if (Array.isArray(update)) applyPipeline(row, (update[0] as { $set: Doc }).$set);
      else Object.assign(row, (update as { $set: Doc }).$set);
    }
    return chain(() => row ?? null);
  };
  stubs.product.create = async (doc) => {
    writes += 1;
    const created = {
      ...product(newId(), String(doc.slug)),
      videos: [],
      media: [],
      ...doc,
      _id: newId(),
      variants: (doc.variants as VariantDoc[]).map((entry) => ({ ...entry, _id: newId() })),
    } as Row;
    products.push(created);
    return { _id: created._id };
  };
  stubs.product.deleteOne = async (filter) => {
    const before = products.length;
    products = products.filter((row) => !(matches(row, { _id: filter._id, store: filter.store }) && row.deletedAt));
    return { deletedCount: before - products.length };
  };
  stubs.category.find = (filter) => chain(() => categories.filter((row) => row.store === filter.store));
  stubs.category.countDocuments = async (filter) =>
    categories.filter((row) => row.store === filter.store && (filter._id as { $in: string[] }).$in.includes(row._id)).length;
  stubs.media.find = (filter) => chain(() => media.filter((row) => row.store === filter.store && (filter.url as { $in: string[] }).$in.includes(row.url)));
  stubs.media.countDocuments = async (filter) =>
    media.filter((row) => {
      const wanted = filter.resourceType === 'video' ? row.resourceType === 'video' : row.resourceType !== 'video';
      return row.store === filter.store && (filter._id as { $in: string[] }).$in.includes(row._id) && wanted;
    }).length;
  stubs.media.create = async () => {
    mediaCreated += 1;
  };
  stubs.store.exists = async (filter) => (filter._id === STORE ? { _id: STORE } : null);
  stubs.review.find = () => chain(() => []);
  stubs.review.deleteMany = async () => undefined;

  restore = () => {
    stubs.mongoose.connect = saved.connect;
    Object.assign(stubs.product, saved.product);
    Object.assign(stubs.category, saved.category);
    Object.assign(stubs.media, saved.media);
    Object.assign(stubs.store, saved.store);
    Object.assign(stubs.review, saved.review);
    stubs.archive.bulkWrite = saved.bulk;
  };
});

afterEach(() => restore());

export type Cells = Partial<Record<(typeof PRODUCT_CSV_COLUMNS)[number], string>>;

export const csv = (...rows: Cells[]): string => serializeCsv([[...PRODUCT_CSV_COLUMNS], ...rows.map((row) => PRODUCT_CSV_COLUMNS.map((column) => row[column] ?? ''))]);

export const newRow = (overrides: Cells = {}): Cells => ({ Handle: 'new-suit', Title: 'New suit', Category: 'Lawn', 'Variant Price': '2000', 'Variant Inventory Qty': '5', ...overrides });

export interface Report {
  dryRun: boolean;
  created: number;
  updated: number;
  failed: number;
  rows: Array<{ row: number; handle: string; status: string; message: string | null; warnings: string[] }>;
  failedCsv: string | null;
}

export function upload(text: string | Blob, dryRun = false, sessionToken = token): Promise<Response> {
  const form = new FormData();
  form.append('file', typeof text === 'string' ? new Blob([text], { type: 'text/csv' }) : text, 'products.csv');
  form.append('dryRun', String(dryRun));
  return importPOST(new NextRequest('http://seller.test/api/products/import', { method: 'POST', headers: { authorization: 'Bearer ' + sessionToken, 'x-store-id': STORE }, body: form }));
}

export async function run(text: string | Blob, dryRun = false): Promise<Report> {
  const res = await upload(text, dryRun);
  assert.equal(res.status, 200);
  return (await res.json()) as Report;
}

export const row = (slug: string): Row => {
  const found = products.find((candidate) => candidate.slug === slug);
  assert.ok(found, slug);
  return found;
};

export const errorOf = async (res: Response): Promise<{ code?: string; message: string }> => {
  const body = (await res.json()) as { errors: Array<{ code?: string; message: string }> };
  assert.ok(body.errors[0]);
  return body.errors[0];
};

export const authed = (method: string, path: string, body?: unknown, sessionToken = token): NextRequest =>
  new NextRequest('http://seller.test' + path, {
    method,
    headers: { authorization: 'Bearer ' + sessionToken, 'x-store-id': STORE, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

export const ctx = (id: string): { params: Promise<{ id: string }> } => ({ params: Promise.resolve({ id }) });
export const patch = (id: string, body: unknown): Promise<Response> => itemPATCH(authed('PATCH', '/api/products/' + id, body), ctx(id));
export const duplicate = (id: string, sessionToken = token): Promise<Response> => duplicatePOST(authed('POST', '/api/products/' + id + '/duplicate', undefined, sessionToken), ctx(id));
