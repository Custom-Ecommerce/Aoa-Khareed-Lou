// Sprint 16 T11: seeded random clicking ("monkey test") for every app of the platform. Test data only: it saves, orders and deletes what it finds.
// How to run it: scripts/test/README.md. Paste this file in the browser console of the app, then:
//   await monkey({ seed: 1, actions: 300 })              one run; the same seed repeats the same choices
//   await monkey.many([1, 2, 3], { start: '/products' }) one run after another, at three widths
//   await monkey({ seed: 1, start: '/products/x', only: /^\/(products\/x|cart|checkout|orders?)/ })   stays on these pages
//   fit: 0.9 types mostly sensible values (default 0.4), so more orders and saves go through; storage: { key: text } is put in localStorage
//   at every start, for example a filled cart; avoid: a pattern of buttons it must not press
//   monkey.stop()                                        ends the run after the current action
// It uses no library and no network of its own. The app runs in a frame, so a full page load does not end the run. An app that refuses frames
// (the admin console) needs { inPage: true }: then a full page load ends the run and the file must be pasted again.
(() => {
  const PAYLOADS = [
    '', '   ', 'a', 'Test 123', 'x'.repeat(10000), '😀🎉👩‍👩‍👧', 'ٹیسٹ پروڈکٹ', 'Red لال قمیض 2 کا سیٹ', '中文字符', 'zero\u200Bwidth\u200D\uFEFF', '<script>window.__xss=1</script>',
    '"><img src=x onerror="window.__xss=1">', `O'Neil "quoted" \\ back`, '{ "$ne": null }', "' OR 1=1 --", '-1', '0', '0.5', '1e9', '99999999999', 'abc', '100',
    '1500', '0300 123-4567', '03001234567', '+92 300 1234567', '0300abc4567', 'monkey@example.test', 'not an email', '2020-01-01', '2030-12-31', 'https://example.test/x',
  ];
  const DATES = ['2020-01-01', '2026-12-24', '2030-12-31', '0001-01-01', '9999-12-31', ''];
  const AVOID = /sign ?out|log ?out|end (all )?sessions?|sign out (everywhere|all)|delete (my )?account|change password|new password|change email/i;
  const BROKEN = /Application error|Internal Server Error|This page could not load|Unhandled|TypeError|ReferenceError|Cannot read propert|\[object Object\]|\bNaN\b|Invalid Date|\bundefined\b|CastError|ValidationError|E11000|MongoError/;
  const LOADING = '[aria-busy="true"], .animate-spin, .animate-pulse, [role="progressbar"]:not([aria-valuenow])';
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  let stopped = false;

  /** mulberry32: small, seeded, the same row of numbers for the same seed. */
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Listens in one window (again after every page load) for everything that must not happen. */
  function watch(win, report) {
    if (win.__monkey) return;
    win.__monkey = true;
    win.addEventListener('error', (e) => report('error', e.message || `resource ${e.target?.src || e.target?.href || ''}`), false);
    win.addEventListener('unhandledrejection', (e) => report('rejection', String(e.reason?.message ?? e.reason)));
    const real = win.console.error;
    win.console.error = (...args) => {
      report('console', args.map((a) => (a instanceof win.Error ? a.message : String(a))).join(' ').slice(0, 300));
      real.apply(win.console, args);
    };
    const realFetch = win.fetch;
    win.fetch = async (...args) => {
      const answer = await realFetch.apply(win, args);
      if (answer.status >= 500) report('server', `${answer.status} ${args[1]?.method ?? 'GET'} ${String(args[0]?.url ?? args[0]).slice(0, 160)}`);
      return answer;
    };
    // No dialog, print window or new tab may stop the run.
    win.alert = (text) => report('alert', String(text));
    win.confirm = () => true;
    win.prompt = () => 'monkey';
    win.print = () => {};
    win.open = () => null;
  }

  function name(el) {
    const text = el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.name || el.id || '';
    return `${el.tagName.toLowerCase()} "${text.trim().replace(/\s+/g, ' ').slice(0, 50)}"`;
  }

  const seen = (el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('[inert], [aria-hidden="true"]');

  /** Everything a person could use now: visible, on, and on top (a dialog hides what is behind it). */
  function targets(win, avoid, only) {
    const doc = win.document;
    // A dialog that blocks the page either says so or hides the rest from screen readers. A popover (notifications) leaves the page usable.
    const blocking = [...doc.querySelectorAll('[aria-modal="true"], dialog[open]')].filter((d) => seen(d));
    const scope = blocking.at(-1) ?? doc;
    return [...scope.querySelectorAll('a[href], button, input, select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"], [role="switch"], [role="option"], [contenteditable="true"]')].filter((el) => {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true' || el.type === 'file' || el.type === 'hidden') return false;
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || !seen(el)) return false;
      if (avoid.test(name(el))) return false;
      if (el.tagName === 'A') {
        const url = new URL(el.href, win.location.href);
        if (url.origin !== win.location.origin || el.hasAttribute('download') || /\/api\//.test(url.pathname) || avoid.test(url.pathname)) return false;
        if (only && !only.test(url.pathname)) return false;
        if (el.target === '_blank') el.removeAttribute('target');
      }
      return true;
    });
  }

  /** Types the way React expects it: through the real setter, with the events of a person. */
  function setValue(win, el, value) {
    if (el.isContentEditable) {
      el.textContent = value;
    } else {
      const kind = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement : el.tagName === 'SELECT' ? win.HTMLSelectElement : win.HTMLInputElement;
      Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(el, value);
    }
    el.dispatchEvent(new win.Event('input', { bubbles: true }));
    el.dispatchEvent(new win.Event('change', { bubbles: true }));
  }

  /** A value a normal person would type here, so that the monkey also gets through forms to a real order or save. */
  function fitting(el) {
    const hint = `${el.type} ${el.name} ${el.id} ${el.autocomplete} ${el.placeholder} ${el.getAttribute('aria-label') ?? ''} ${el.labels?.[0]?.innerText ?? ''}`.toLowerCase();
    if (/mail/.test(hint)) return 'monkey@example.test';
    if (/phone|mobile|tel\b|whatsapp/.test(hint)) return '03001234567';
    if (/date/.test(hint)) return '2026-12-30';
    if (/price|amount|cash|stock|quantity|qty|percent|value|charge|number/.test(hint)) return '100';
    if (/city/.test(hint)) return 'Lahore';
    if (/address|street/.test(hint)) return 'House 1, Street 2, Block A';
    if (/url|link|website/.test(hint)) return 'https://example.test/x';
    if (/slug|handle|code|sku/.test(hint)) return 'monkey-1';
    return 'Monkey Test';
  }

  function act(win, el, pick, chance, fit) {
    const doc = win.document;
    if (el.tagName === 'SELECT') {
      const option = pick([...el.options].filter((o) => !o.disabled));
      if (option) setValue(win, el, option.value);
      return `select ${name(el)} = ${option?.value.slice(0, 40)}`;
    }
    const typed = el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !/checkbox|radio|button|submit|range|color/.test(el.type));
    if (typed) {
      const value = chance() < fit ? fitting(el) : /date|month|time/.test(el.type) ? pick(DATES) : pick(PAYLOADS);
      el.focus();
      setValue(win, el, value);
      if (chance() < 0.2) {
        for (const type of ['keydown', 'keyup']) el.dispatchEvent(new win.KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
        const button = el.form?.querySelector('button:not([type]), button[type="submit"], input[type="submit"]');
        if (chance() < 0.5 && !button?.disabled) el.form?.requestSubmit?.(); // Enter does nothing in a browser while the button is off
      }
      return `type ${name(el)} = ${JSON.stringify(value.slice(0, 40))}`;
    }
    if (el.tagName === 'INPUT' && /range|color/.test(el.type)) {
      setValue(win, el, el.type === 'color' ? pick(['#000000', '#ffffff', '#ff00aa']) : String(Math.round(chance() * 100)));
      return `slide ${name(el)}`;
    }
    const what = name(el);
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    const top = doc.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (top && !el.contains(top) && !top.contains(el) && !top.closest('label')) return `covered ${what}`; // a person could not press it either
    el.focus({ preventScroll: true });
    const times = chance() < 0.15 ? 3 : 1; // an impatient person
    for (let i = 0; i < times && el.isConnected; i++) {
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
        const Kind = type.startsWith('pointer') ? win.PointerEvent : win.MouseEvent;
        el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, view: win, button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' }));
      }
      el.click();
    }
    if (doc.activeElement === doc.body) el.focus?.({ preventScroll: true });
    return `click${times > 1 ? ' x3' : ''} ${what}`;
  }

  /** Only the frame's own history: window.history.back() in a frame can take the whole tab away. */
  function travel(win, way) {
    const nav = win.navigation;
    if (way === 'back' ? nav?.canGoBack : nav?.canGoForward) {
      const { committed, finished } = nav[way]();
      committed.catch(() => {}); // the next action may come first
      finished.catch(() => {});
      return way;
    }
    return `${way} (nowhere to go)`;
  }

  async function monkey(options = {}) {
    const o = { seed: Date.now() % 100000, actions: 300, start: window.location.pathname, width: 1280, height: 800, pause: 90, avoid: AVOID, home: 0.02, fit: 0.4, stuckMs: 10000, inPage: false, ...options };
    stopped = false;
    const chance = random(o.seed);
    const pick = (list) => list[Math.floor(chance() * list.length)];
    const log = [];
    const findings = [];
    const pages = new Set();
    let frame;
    let win = window;
    const where = () => { try { return win.location.pathname + win.location.search; } catch { return '(outside)'; } };
    const report = (kind, text) => {
      const same = findings.find((f) => f.kind === kind && f.text === text);
      if (same) same.times += 1;
      else findings.push({ kind, text, times: 1, at: log.length, url: where(), before: log.slice(-3) });
    };
    const fill = () => { for (const [key, value] of Object.entries(o.storage ?? {})) localStorage.setItem(key, value); };
    fill();
    if (!o.inPage) {
      frame = document.createElement('iframe');
      frame.style.cssText = `position:fixed;left:0;top:0;width:${o.width}px;height:${o.height}px;z-index:2147483647;background:#fff;border:0`;
      frame.src = o.start;
      document.body.append(frame);
      win = frame.contentWindow;
    }
    const attach = () => { try { if (win.location.href !== 'about:blank') watch(win, report); } catch { /* left this origin */ } };
    const watcher = setInterval(attach, 15);
    const ready = async () => {
      for (let i = 0; i < 200; i++) {
        try { if (win.location.href !== 'about:blank' && win.document.readyState !== 'loading' && win.document.body) return true; } catch { return false; }
        await sleep(50);
      }
      return false;
    };
    const restart = () => { fill(); if (frame) frame.src = o.start; };
    const blank = () => { const b = win.document.body; return !b || (b.innerText.trim().length < 15 && !b.querySelector('input, img, canvas, video')); };
    const loading = () => [...win.document.querySelectorAll(LOADING)].filter((el) => el.getClientRects().length).map((el) => el.className?.toString().slice(0, 40)).join('|');

    const run = { seed: o.seed, start: o.start, done: 0, findings, pages, log, finished: false };
    monkey.runs.push(run);
    await ready();
    await sleep(1200);
    let idle = 0;
    let blankSince = 0;
    let busySince = 0;
    let busyWas = '';
    for (let n = 0; n < o.actions && !stopped; n++) {
      if (!(await ready())) { report('lost', 'the page left this site or did not load'); restart(); await sleep(1500); continue; }
      if (o.only && !o.only.test(win.location.pathname)) { restart(); await sleep(1000); }
      attach();
      let line = '';
      const r = chance();
      try {
        const list = targets(win, o.avoid, o.only);
        // Fields and buttons of the page itself are rarer than menu links: half of the time leave the links out.
        const inside = list.filter((el) => el.tagName !== 'A');
        if (r < o.home) { restart(); line = 'open the start page'; await sleep(800); }
        else if (r < o.home + 0.02) { line = travel(win, 'back'); }
        else if (r < o.home + 0.03) { line = travel(win, 'forward'); }
        else if (r < o.home + 0.04) { win.location.reload(); line = 'reload'; await sleep(500); }
        else if (r < o.home + 0.09) { win.scrollTo(0, chance() * win.document.documentElement.scrollHeight); line = 'scroll'; }
        else if (r < o.home + 0.12) { (win.document.activeElement ?? win.document.body).dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })); line = 'Escape'; }
        else if (list.length) line = act(win, pick(inside.length && chance() < 0.6 ? inside : list), pick, chance, o.fit);
        else line = 'nothing to use';
        idle = line === 'nothing to use' ? idle + 1 : 0;
        if (idle === 25) { report('nothing to use', 'no button, link or field for 25 actions'); idle = 0; restart(); await sleep(1000); }
      } catch (e) { line = `(monkey: ${e.message})`; }
      log.push(`${n} ${where()} ${line}`);
      run.done = n + 1;
      pages.add(where().replace(/[0-9a-f]{24}/g, ':id').split('?')[0]);
      await sleep(o.pause);
      if (!(await ready())) continue;
      try {
        if (win.__xss) { report('script ran', 'a typed script was executed'); win.__xss = 0; }
        if (blank()) blankSince ||= Date.now(); else blankSince = 0;
        const busy = loading();
        if (busy && busy === busyWas) busySince ||= Date.now(); else busySince = 0;
        busyWas = busy;
        if (blankSince && Date.now() - blankSince > o.stuckMs) { report('blank', 'nothing on the page'); blankSince = 0; restart(); await sleep(1000); }
        if (busySince && Date.now() - busySince > o.stuckMs) { report('stuck', busy.slice(0, 120)); busySince = 0; restart(); await sleep(1000); }
        // What the monkey typed itself is not a broken text, so only text outside of fields is read.
        const bad = win.document.body.innerText.match(BROKEN);
        if (bad) report('broken text', win.document.body.innerText.slice(Math.max(0, bad.index - 60), bad.index + 80).replace(/\s+/g, ' '));
      } catch { /* a page load in between */ }
    }
    clearInterval(watcher);
    run.finished = true;
    if (!o.keep) frame?.remove();
    return summary(run);
  }

  const summary = (run) => ({ seed: run.seed, start: run.start, done: run.done, finished: run.finished, pages: [...run.pages], findings: run.findings });
  monkey.runs = [];
  monkey.stop = () => { stopped = true; };
  monkey.summary = () => monkey.runs.map(summary);
  monkey.many = async (seeds, options = {}) => {
    const widths = [1280, 375, 768];
    const all = [];
    for (const [i, seed] of seeds.entries()) all.push(await monkey({ width: widths[i % 3], ...options, seed }));
    return all;
  };
  window.monkey = monkey;
  return 'monkey ready';
})();
