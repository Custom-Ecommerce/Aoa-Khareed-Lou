import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { planLimitText, planPriceText, signupPlanNote, signupPlansFrom } from "../lib/signup-plans";

/** Sprint 15 phase 9 part B: the sign-in, sign-up and first-run screens. Source checks plus the pure plan helpers. */
const root = process.cwd();
const read = (file: string): string => readFileSync(join(root, ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("signupPlansFrom keeps well-formed plans, cheapest first, and drops anything else", () => {
  const body = {
    data: {
      plans: [
        { key: "growth", name: "Growth", priceRs: 2500, limits: { products: 500, stores: 3 } },
        { key: "free", name: "Free", priceRs: 0, limits: { products: 10, stores: 1 } },
        { key: "broken", name: "Broken", priceRs: -1, limits: { products: 1, stores: 1 } },
        { key: "nolimits", name: "No limits", priceRs: 100 },
        { key: "pro", name: "Pro", priceRs: 6000, limits: { products: null, stores: null } },
      ],
    },
  };
  const plans = signupPlansFrom(body);
  assert.deepEqual(plans.map((p) => p.key), ["free", "growth", "pro"], "a null limit is unlimited, not malformed");
  assert.deepEqual(signupPlansFrom(null), []);
  assert.deepEqual(signupPlansFrom({ data: { plans: "x" } }), []);
});

test("plan texts are plain and in rupees", () => {
  const free = { key: "free", name: "Free", priceRs: 0, products: 10, stores: 1 };
  const growth = { key: "growth", name: "Growth", priceRs: 2500, products: 1000, stores: 3 };
  assert.equal(planPriceText(free), "Rs. 0 a month");
  assert.equal(planPriceText(growth), "Rs. 2,500 a month");
  assert.equal(planLimitText(free), "Up to 10 products and 1 store.");
  assert.equal(planLimitText(growth), "Up to 1,000 products and 3 stores.");
  assert.equal(planLimitText({ ...growth, products: null }), "Unlimited products and up to 3 stores.");
  assert.equal(planLimitText({ ...growth, products: null, stores: null }), "Unlimited products and unlimited stores.");
  assert.match(signupPlanNote([]), /starts on the Free plan/);
  assert.match(signupPlanNote([{ ...free, name: "Starter" }]), /starts on the Starter plan/);
});

test("the sign-up layout reads the public plans endpoint on the server and fails quietly", () => {
  const layout = read("app/signup/layout.tsx");
  assert.match(layout, /\/api\/storefront\/v1\/plans/);
  assert.match(layout, /catch \{\s*return \[\];/);
  const page = read("app/signup/page.tsx");
  assert.match(page, /invite === null \? <SignupPlans \/> : null/, "an invited staff member is not shown plans");
});

test("the old moving auth background and side panel are gone", () => {
  assert.equal(existsSync(join(root, "components/auth/AuthBackground.tsx")), false);
  assert.equal(existsSync(join(root, "components/auth/AuthProofPanel.tsx")), false);
  assert.doesNotMatch(read("app/globals.css"), /@keyframes (cellFade|glowBreathe|lightBeam)/);
});

test("the auth shell: logo mark on top, name only in the footer, scrolls on a phone", () => {
  const shell = read("components/auth/AuthShell.tsx");
  assert.match(shell, /<AuthLogo \/>/);
  assert.match(shell, /<AuthFooter \/>/);
  assert.match(shell, /min-h-dvh/);
  const chrome = read("components/auth/AuthChrome.tsx");
  assert.match(chrome, /aria-label=\{`\$\{name\} home`\}/);
  assert.match(chrome, /\{name\} seller portal/);
});

test("no all-caps eyebrow on any auth page", () => {
  for (const file of [
    "app/login/page.tsx",
    "app/signup/page.tsx",
    "components/auth/AccountCard.tsx",
    "app/unsubscribe/page.tsx",
  ]) {
    const source = read(file);
    assert.doesNotMatch(source, /uppercase tracking-widest/, file);
    assert.doesNotMatch(source, /eyebrow=/, file);
  }
});

test("the password field is a labelled input with a 44 px keyboard show/hide button and the right autocomplete", () => {
  const field = read("components/auth/PasswordField.tsx");
  assert.match(field, /<Label htmlFor=\{id\}/);
  assert.match(field, /aria-pressed=\{shown\}/);
  assert.match(field, /aria-controls=\{id\}/);
  assert.match(field, /type="button"/);
  assert.match(field, /size-11/);
  assert.match(read("app/login/page.tsx"), /autoComplete="current-password"/);
  assert.match(read("app/signup/page.tsx"), /autoComplete="new-password"/);
  assert.match(read("app/reset-password/page.tsx"), /autoComplete="new-password"/);
  assert.match(read("app/login/page.tsx"), /autoComplete="username"/);
});

test("sign-in keeps one error text for a wrong email or password and links the error to the fields", () => {
  const login = read("app/login/page.tsx");
  assert.match(login, /data\?\.error \?\? "Invalid email or password\."/);
  assert.match(login, /id="login-error"/);
  assert.match(login, /aria-describedby=\{errorMessage \? "login-error" : undefined\}/);
  assert.match(login, /<Suspense fallback=\{null\}>\s*<SessionExpiredNotice \/>/, "the form is in the first HTML; only the notice waits for the address");
});

test("auth pages have one filled action: no clay buttons, every button 44 px", () => {
  const cardPages = ["app/forgot-password/page.tsx", "app/reset-password/page.tsx", "app/verify-email/page.tsx", "app/accept-invite/page.tsx", "app/unsubscribe/page.tsx"];
  const ownPages = ["app/login/page.tsx", "app/signup/page.tsx", "app/(dashboard)/stores/new/CreateStoreForm.tsx"];
  for (const file of [...cardPages, ...ownPages]) assert.doesNotMatch(read(file), /<Button[^>]*variant="clay"/, file);
  // The pages in AccountCard get the height from the card (their buttons keep className="w-full", which the invite test pins).
  assert.match(read("components/auth/AccountCard.tsx"), /\[&_\[data-slot=button\]\]:min-h-11/);
  for (const file of ownPages) {
    for (const match of read(file).matchAll(/<Button[^>]*className="([^"]*)"/g)) {
      assert.match(match[1], /\bh-11\b|min-h-11/, `${file}: ${match[0].slice(0, 80)}`);
    }
  }
});

test("the stores page: plain copy, and a note when the store limit is reached", () => {
  const page = read("app/(dashboard)/stores/page.tsx");
  assert.doesNotMatch(page, /No Stores Provisioned/);
  assert.match(page, /title="Create your first store"/);
  assert.match(page, /!limits\.canCreate \?/);
  assert.match(page, /memberRoleLabel\(store\.role\)/);
});

test("the create-store form has a hint tied to its field and names the error", () => {
  const form = read("app/(dashboard)/stores/new/CreateStoreForm.tsx");
  assert.match(form, /id="name-hint"/);
  assert.match(form, /aria-describedby=\{error !== null \? "name-hint create-store-error" : "name-hint"\}/);
  assert.match(read("app/(dashboard)/stores/new/page.tsx"), /<BackLink href="\/stores">/);
});

test("the setup checklist: an ordered list, the next step is the one filled button, done steps are not struck through", () => {
  const card = read("components/dashboard/OnboardingChecklist.tsx");
  assert.match(card, /<ol className=/);
  assert.match(card, /variant=\{item\.key === nextKey \? "default" : "outline"\}/);
  assert.doesNotMatch(card, /line-through/);
  assert.match(card, /<span className="sr-only">: \{item\.label\}<\/span>/);
  assert.match(card, /aria-label=\{`\$\{done\} of \$\{required\.length\} steps done`\}/);
});

test("the store switcher marks the store that is open for screen readers", () => {
  const switcher = read("components/dashboard/StoreSwitcher.tsx");
  assert.match(switcher, /\(open now\)/);
  assert.match(switcher, /min-h-11 gap-3 md:min-h-9/);
});
