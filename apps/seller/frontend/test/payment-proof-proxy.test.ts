import { afterEach, before, test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

// Sprint 17 B4 (D-144, decision 15): the portal's own routes for the payment screenshot. The backend is stubbed.

const ID = "65a0000000000000000e0001";
const realFetch = globalThis.fetch;
type Call = { url: string; init: RequestInit };
let calls: Call[] = [];
let claimPOST: (req: NextRequest) => Promise<Response>;

before(async () => {
  claimPOST = (await import("../app/api/dashboard/subscription/payments/claim/route")).POST;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stub(answer: () => Response): void {
  calls = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return answer();
  }) as typeof fetch;
}
const headers = { cookie: "markaz-session=tok" };

test("the form with the picture is passed on as a form, and a refusal keeps its words and its field", async () => {
  stub(() => Response.json({ errors: [{ message: "A picture can be at most 5 MB." }], code: "PROOF_TOO_LARGE", field: "proof" }, { status: 413 }));
  const body = new FormData();
  body.set("paymentId", ID);
  body.set("proof", new File([new Uint8Array([1, 2, 3])], "slip.png", { type: "image/png" }));
  const res = await claimPOST(new NextRequest("http://portal.test/api/dashboard/subscription/payments/claim", { method: "POST", headers, body }));
  assert.equal(((calls[0]!.init.body as FormData).get("proof") as File).size, 3);
  const answer = (await res.json()) as Record<string, unknown>;
  assert.deepEqual([res.status, answer.error, answer.field], [413, "A picture can be at most 5 MB.", "proof"]);
});

test("the picture comes through the portal with the seller's session, as a picture that is never cached", async () => {
  const { GET } = await import("../app/api/dashboard/subscription/payments/[id]/proof/route");
  const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
  const get = (cookie: boolean) => new NextRequest("http://portal.test/api/dashboard/subscription/payments/" + ID + "/proof", { headers: cookie ? headers : {} });
  stub(() => new Response(new Uint8Array([9, 9]), { headers: { "content-type": "image/png" } }));
  const res = await GET(get(true), ctx(ID));
  assert.deepEqual([res.status, res.headers.get("content-type"), res.headers.get("cache-control"), res.headers.get("x-content-type-options")], [200, "image/png", "private, no-store", "nosniff"]);
  assert.match(calls[0]!.url, new RegExp("/api/subscription/payments/" + ID + "/proof$"));
  assert.equal((await GET(get(false), ctx(ID))).status, 401);
  assert.equal((await GET(get(true), ctx("../x"))).status, 404);
  assert.equal(calls.length, 1);
  stub(() => Response.json({ errors: [{ message: "Payment not found" }] }, { status: 404 }));
  assert.equal((await GET(get(true), ctx(ID))).status, 404);
});
