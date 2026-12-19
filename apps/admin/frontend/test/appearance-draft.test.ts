import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appearanceDiff, draftOf, lastChangedText, summarizeRows } from "../lib/appearance-draft";
import type { AdminPlatformAppearance } from "../lib/api/client";

// Sprint 15 phase 7B follow-up: the Appearance page keeps ONE draft; what differs from the saved values is what the one button sends and the summary names.

const setting = <T,>(value: T, isDefault = true) => ({ value, isDefault, updatedAt: null, updatedBy: null });
const SAVED: AdminPlatformAppearance = {
  canEdit: true,
  websiteTheme: setting("dusk" as const),
  accent: setting("claude" as const),
  font: setting("playfair" as const),
  platformName: { ...setting("AoaKhareedLou"), defaultName: "AoaKhareedLou" },
  previews: null,
};

test("a draft equal to the saved values has nothing to save", () => {
  const diff = appearanceDiff(SAVED, draftOf(SAVED));
  assert.deepEqual([diff.changes, diff.rows, diff.nameError], [{}, [], null]);
});

test("only the fields that differ are sent and named, in page order (name, website theme, accent, font as the page shows them)", () => {
  const diff = appearanceDiff(SAVED, { websiteTheme: "editorial", accent: "caffeine", font: "lora", platformName: "  Bazaar   Online " });
  assert.deepEqual(diff.changes, { websiteTheme: "editorial", accent: "caffeine", font: "lora", platformName: "Bazaar Online" });
  assert.deepEqual(diff.rows.map((r) => r.field), ["websiteTheme", "accent", "font", "platformName"]);
  assert.equal(summarizeRows(diff.rows), "Website theme: Dusk to Editorial; Accent: Claude to Caffeine; Font pairing: Playfair Display to Lora; Platform name: AoaKhareedLou to Bazaar Online");
  const one = appearanceDiff(SAVED, { ...draftOf(SAVED), accent: "candyland" });
  assert.deepEqual(one.changes, { accent: "candyland" });
});

test("a name that is only spaced differently is not a change; an invalid name blocks saving and says why; an unchanged saved name is never an error", () => {
  assert.deepEqual(appearanceDiff(SAVED, { ...draftOf(SAVED), platformName: "  AoaKhareedLou " }).rows, []);
  for (const text of ["", "A", "x".repeat(41), "<b>Hi</b>", "Shop {{x}}"]) {
    const diff = appearanceDiff(SAVED, { ...draftOf(SAVED), platformName: text });
    assert.equal(typeof diff.nameError, "string", JSON.stringify(text));
    assert.deepEqual(diff.changes, {});
  }
});

test("last-changed text: the default line when never saved, else the date and the editor", () => {
  assert.equal(lastChangedText({ isDefault: true, updatedAt: null, updatedBy: null }, "Nothing saved."), "Nothing saved.");
  assert.match(lastChangedText({ isDefault: false, updatedAt: "2026-12-15T13:10:00.000Z", updatedBy: "Olive" }, "x"), /^Last changed .* by Olive\.$/);
  assert.equal(lastChangedText({ isDefault: false, updatedAt: null, updatedBy: null }, "x"), "");
});

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("the page is ONE form with ONE save button; the cards hold no save of their own and call no API", () => {
  const view = read("components/appearance/appearance-view.tsx");
  assert.equal((view.match(/<form/g) ?? []).length, 1);
  assert.equal((view.match(/updatePlatformAppearance\(/g) ?? []).length, 1);
  assert.equal((view.match(/getPlatformAppearance\(/g) ?? []).length, 1);
  assert.equal((view.match(/<Skeleton/g) ?? []).length > 0, true);
  assert.equal((view.match(/onClick=\{refetch\}/g) ?? []).length, 1, "one error card with one Try again for the whole page");
  const bar = read("components/appearance/save-bar.tsx");
  assert.match(bar, /Save appearance/);
  assert.match(bar, /Discard changes/);
  assert.match(bar, /role="status" aria-live="polite"/);
  assert.equal((bar.match(/type="submit"/g) ?? []).length, 1);
  for (const file of ["website-theme-section", "accent-section", "platform-font-section", "platform-name-section"]) {
    const card = read(`components/appearance/${file}.tsx`);
    assert.equal(/type="submit"|<form|@\/lib\/api\/client|useRouter|toast/.test(card), false, file + " has no save of its own");
  }
});

test("the draft is never applied to the console: the page does not touch the account's own accent or font choice", () => {
  for (const file of ["appearance-view", "accent-section", "platform-font-section", "website-theme-section", "save-bar", "platform-name-section"]) {
    const source = read(`components/appearance/${file}.tsx`);
    assert.equal(/design-tokens\/client|chooseTheme|chooseFont|setTheme|useTheme|setAttribute\(/.test(source), false, file);
  }
});

test("the old per-card routes and client calls are gone", () => {
  const client = read("lib/api/client.ts");
  for (const name of ["getPlatformTheme", "updatePlatformTheme", "getPlatformFont", "updatePlatformFont", "getPlatformWebsiteTheme", "updatePlatformWebsiteTheme", "getPlatformName", "updatePlatformName"]) {
    assert.equal(client.includes(name), false, name);
  }
});
