import { test } from "node:test";
import assert from "node:assert/strict";

// Sprint 17 (decision 20): the console's date and time is Pakistan time, whatever the computer is set to. The time zone is changed BEFORE the module is loaded, so
// this test also fails on a computer in Pakistan when the zone is not named.
test("formatDateTime is Pakistan time on a computer set to UTC", async () => {
  const saved = process.env.TZ;
  process.env.TZ = "UTC";
  try {
    const { formatDateTime } = await import("../lib/format");
    assert.match(formatDateTime("2026-12-23T18:59:00.000Z"), /^23 Dec 2026, 23:59$/);
    assert.match(formatDateTime("2026-12-23T19:00:00.000Z"), /^24 Dec 2026, 00:00$/);
    assert.match(formatDateTime("2026-12-23T21:00:00.000Z"), /^24 Dec 2026, 02:00$/);
    assert.match(formatDateTime("2026-12-31T19:00:00.000Z"), /^1 Jan 2027, 00:00$/);
    assert.match(formatDateTime("2028-02-28T19:00:00.000Z"), /^29 Feb 2028, 00:00$/);
    assert.equal(formatDateTime(null), "-");
    assert.equal(formatDateTime("nonsense"), "-");
  } finally {
    if (saved === undefined) delete process.env.TZ;
    else process.env.TZ = saved;
  }
});
