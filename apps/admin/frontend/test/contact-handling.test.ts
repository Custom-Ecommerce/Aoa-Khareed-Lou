import { before, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { CapabilitiesProvider } from "../components/dashboard/capabilities";
import { ContactHandledInfo, ContactStatusActions, conflictNotice } from "../components/support/contact-handling";
import { CONTACT_STATUSES, changeContactStatus, contactTabs, fetchContactMessages, parseSupportState, readSupportFailure, type ContactRow } from "../lib/support";
import { toneOf } from "../lib/status";

// Sprint 17 (D-144, decision 24): the platform's contact inbox: open or handled, the buttons, who handled a message, and the counts on the tabs.

// The test runner compiles JSX to React.createElement (the app itself uses the automatic runtime).
(globalThis as { React?: typeof React }).React = React;

const ID = "65a0000000000000000a0001";
const open: ContactRow = { id: ID, name: "Sana", email: "sana@example.test", message: "Hello", status: "open", revision: 2, createdAt: "2026-12-20T10:00:00.000Z", replies: [], handledAt: null, handledByName: null, internalNote: null };
const handled: ContactRow = { ...open, status: "handled", handledAt: "2026-12-25T20:30:00.000Z", handledByName: "Support Sara", internalNote: "Called <b>back</b>" };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stub(status: number, payload: unknown): Array<{ url: string; init: RequestInit | undefined }> {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

const buttons = (message: ContactRow, capabilities: string[], withNote = false): string =>
  renderToStaticMarkup(React.createElement(CapabilitiesProvider, { capabilities, children: React.createElement(ContactStatusActions, { message, withNote, onChanged: () => {}, onConflict: () => {} }) }));

test("an open message offers Mark as handled, a handled one Re-open; the name of the visitor is part of the button's name", () => {
  const forOpen = buttons(open, ["contact.read"]);
  assert.match(forOpen, /<button[^>]*>Mark as handled<span class="sr-only">: Sana<\/span><\/button>/);
  assert.doesNotMatch(forOpen, /Re-open/);
  const forHandled = buttons(handled, ["contact.read"]);
  assert.match(forHandled, /<button[^>]*>Re-open<span class="sr-only">: Sana<\/span><\/button>/);
  assert.doesNotMatch(forHandled, /Mark as handled/);
});

test("a level without the inbox capability sees no button", () => {
  for (const capabilities of [["stores.read", "orders.read"], []]) for (const message of [open, handled]) assert.equal(buttons(message, capabilities, true), "");
});

test("the message page has a labelled note of at most 1000 characters while open; the list has none", () => {
  const detail = buttons({ ...open, internalNote: "Asked again" }, ["contact.read"], true);
  assert.match(detail, /<label[^>]* for="[^"]+"[^>]*>Internal note \(optional\)<\/label>/);
  assert.match(detail, /<textarea[^>]*maxLength="1000"[^>]*>Asked again<\/textarea>/);
  assert.doesNotMatch(buttons(open, ["contact.read"]), /<textarea/);
  assert.doesNotMatch(buttons(handled, ["contact.read"], true), /<textarea/, "a handled message shows its note as text");
});

test("a handled message shows who, when (Pakistan time) and the note as plain text; an open one shows nothing", () => {
  const info = renderToStaticMarkup(React.createElement(ContactHandledInfo, { message: handled }));
  assert.match(info, /Handled by Support Sara/);
  assert.match(info, /26 Dec 2026/);
  assert.match(info, /Called &lt;b&gt;back&lt;\/b&gt;/);
  assert.match(renderToStaticMarkup(React.createElement(ContactHandledInfo, { message: { ...handled, handledByName: null } })), /Handled by a removed account/);
  assert.equal(renderToStaticMarkup(React.createElement(ContactHandledInfo, { message: open })), "");
});

test("the tabs are Open, Handled and All, each with its count; without counts the words stand alone", () => {
  assert.deepEqual(contactTabs({ open: 3, handled: 12, all: 15 }), [
    { value: "open", label: "Open (3)" },
    { value: "handled", label: "Handled (12)" },
    { value: "", label: "All (15)" },
  ]);
  assert.deepEqual(contactTabs(undefined).map((t) => t.label), ["Open", "Handled", "All"]);
  assert.deepEqual(parseSupportState(new URLSearchParams("status=handled&page=2"), CONTACT_STATUSES), { status: "handled", page: 2 });
  assert.deepEqual([toneOf("open"), toneOf("handled")], ["warning", "success"]);
});

test("the client sends the revision, the state and the note, and keeps the counts of the list", async () => {
  let calls = stub(200, { message: handled });
  const result = await changeContactStatus(ID, 2, "handled", "  Called  ");
  assert.equal(result.ok && result.value.status, "handled");
  assert.equal(calls[0]!.url, "/api/contact-messages/" + ID + "/status");
  assert.deepEqual(JSON.parse(String(calls[0]!.init!.body)), { revision: 2, status: "handled", note: "Called" });
  calls = stub(200, { message: open });
  await changeContactStatus(ID, 3, "open");
  assert.deepEqual(JSON.parse(String(calls[0]!.init!.body)), { revision: 3, status: "open" });
  stub(200, { docs: [], page: 1, totalDocs: 0, totalPages: 1, counts: { open: 0, handled: 4, all: 4 } });
  const list = await fetchContactMessages({ status: "open", page: 1 });
  assert.deepEqual(list.ok && list.value.counts, { open: 0, handled: 4, all: 4 });
  assert.equal(readSupportFailure(409, { error: "Changed", code: "CONTACT_REVISION_CONFLICT" }).revisionConflict, true);
});

let statusPOST: (r: NextRequest, c: { params: Promise<{ id: string }> }) => Promise<Response>;
before(async () => {
  process.env.ADMIN_BACKEND_API_URL = "http://admin.test";
  statusPOST = (await import("../app/api/contact-messages/[id]/status/route")).POST;
});
const post = (id: string, body: unknown, cookie = "markaz-admin-session=tok") =>
  statusPOST(new NextRequest("http://admin.local/api/contact-messages/" + id + "/status", { method: "POST", headers: { "content-type": "application/json", ...(cookie === "" ? {} : { cookie }) }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });

test("the console's own route forwards only the known keys, refuses a bad id or body before the backend, and needs the session", async () => {
  const calls = stub(200, { message: handled });
  assert.equal((await post(ID, { revision: 2, status: "handled", note: "Called", handledBy: "me" })).status, 200);
  assert.equal(calls[0]!.url, "http://admin.test/api/admin/contact-messages/" + ID + "/status");
  assert.deepEqual(JSON.parse(String(calls[0]!.init!.body)), { revision: 2, status: "handled", note: "Called" });
  assert.equal((await post("x", { revision: 2, status: "handled" })).status, 404);
  for (const bad of [{ status: "handled" }, { revision: 2, status: "closed" }, { revision: 2, status: "handled", note: 5 }, { revision: 2, status: "handled", note: "x".repeat(1001) }]) assert.equal((await post(ID, bad)).status, 400);
  assert.equal((await post(ID, { revision: 2, status: "handled" }, "")).status, 401);
  assert.equal(calls.length, 1);
});

test("a message someone else changed first: the list says so in a toast, because the card itself can leave the tab; the open message says it in place", () => {
  assert.deepEqual(conflictNotice(false), { toast: "Someone changed this message. The list was loaded again.", inline: null });
  assert.deepEqual(conflictNotice(true), { toast: null, inline: "Someone changed this message. It was loaded again." });
});
