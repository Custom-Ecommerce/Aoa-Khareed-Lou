import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as webQuery from './index';

test('BUG-S16-092: every sign-in page says so when the browser keeps no cookies, before anything is sent', () => {
  const { cookiesBlocked, COOKIES_BLOCKED_MESSAGE } = webQuery;
  assert.equal(cookiesBlocked({ cookieEnabled: false }), true);
  assert.equal(cookiesBlocked({ cookieEnabled: true }), false);
  assert.equal(cookiesBlocked({}), false, 'a browser that does not say is not accused');
  assert.match(COOKIES_BLOCKED_MESSAGE, /Allow cookies/);
  for (const file of ['seller/frontend/app/login/page.tsx', 'seller/frontend/app/signup/page.tsx', 'admin/frontend/components/auth/login-form.tsx']) {
    const page = readFileSync(new URL('../../../apps/' + file, import.meta.url), 'utf8');
    assert.ok(page.indexOf('if (cookiesBlocked())') > 0 && page.indexOf('if (cookiesBlocked())') < page.search(/fetch\("\/api\/(auth\/login|auth\/signup|session)"/), file);
  }
});
