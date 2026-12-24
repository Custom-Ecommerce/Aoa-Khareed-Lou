import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { importMessage } from "../lib/product-actions";
import { isPastLastPage } from "../lib/page-range";

// Sprint 16 T4: small defects of the seller portal that were found by hand in the browser.

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("BUG-S16-014: the product form checks a picture before it is sent, with the media library's own words", () => {
  const form = read("components/dashboard/ProductForm.tsx");
  const upload = form.slice(form.indexOf("async function handleImageUpload"), form.indexOf("function removeImage"));
  assert.ok(upload.indexOf("uploadProblem(file)") > 0);
  assert.ok(upload.indexOf("uploadProblem(file)") < upload.indexOf("storeFetch("), "before the upload");
});

test("BUG-S16-015: a page number past the end is not an empty store", () => {
  assert.equal(isPastLastPage(99, 3), true);
  assert.equal(isPastLastPage(3, 3), false);
  assert.equal(isPastLastPage(2, 0), false, "nothing at all: the usual empty text");
  for (const file of ["components/dashboard/ProductsList.tsx", "components/dashboard/orders/OrdersList.tsx"]) {
    const source = read(file);
    assert.match(source, /isPastLastPage\(filters\.page, list\.totalPages/, file);
    assert.match(source, /<PastLastPage /, file);
  }
});

test("BUG-S16-018: an import row over the plan limit does not show the code", () => {
  assert.equal(
    importMessage("PLAN_LIMIT_REACHED: your Free plan allows 10 products and you have 10. Upgrade to Basic."),
    "Your Free plan allows 10 products and you have 10. Upgrade to Basic.",
  );
  assert.equal(importMessage("This row has no Handle."), "This row has no Handle.");
  const page = read("app/(dashboard)/s/[storeId]/products/import/page.tsx");
  assert.match(page, /\{importMessage\(row\.message\)\}/);
  assert.match(page, /importMessage\(report\.failedCsv\)/, "the file of failed rows too");
});

test("BUG-S16-020: the phone menu closes when a link in it is followed", () => {
  const sidebar = read("components/dashboard/DashboardSidebar.tsx");
  assert.match(sidebar, /useEffect\(\(\) => setOpenMobile\(false\), \[pathname, setOpenMobile\]\)/);
  assert.match(sidebar, /<SidebarContent onClick=\{closeOnLink\}>/, "also the link of the page already open");
});

test("BUG-S16-021: Try again loads the page that failed, not the store list", () => {
  const notice = read("components/dashboard/WorkspaceNotice.tsx");
  const offline = notice.slice(notice.indexOf('case "BACKEND_OFFLINE"'));
  assert.match(offline, /<ReloadButton>Try again<\/ReloadButton>/);
  assert.doesNotMatch(offline, /href: "\/"/);
  assert.match(read("components/dashboard/shared/ReloadButton.tsx"), /window\.location\.reload\(\)/);
});
