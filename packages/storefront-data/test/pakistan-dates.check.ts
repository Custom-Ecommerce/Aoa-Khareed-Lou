/*
 * BUG-S16-048: order, tracking, review and article dates were UTC days (or the device's), so anything made between midnight and 5 am in Pakistan showed the day
 * before. They are Pakistan days now, the same on the server and in every browser. Run: npx tsx test/pakistan-dates.check.ts
 */
import assert from "node:assert/strict";
import { formatPublishedDate } from "../src/domain/content";

assert.equal(formatPublishedDate("2026-12-23T19:30:00.000Z"), "24 Dec 2026", "00:30 on 24 December in Pakistan");
assert.equal(formatPublishedDate("2026-12-23T18:59:59.000Z"), "23 Dec 2026", "one second before midnight in Pakistan");
assert.equal(formatPublishedDate("2026-12-31T20:00:00.000Z"), "1 Jan 2027", "the year follows");
assert.equal(formatPublishedDate("2026-12-24T01:49:27.000Z"), "24 Dec 2026");
assert.equal(formatPublishedDate(null), null);
console.log("pakistan-dates checks passed");
