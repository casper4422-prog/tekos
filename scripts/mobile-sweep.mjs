// Mobile layout sweep: loads every page (and clicks through its tabs) at 412px and 360px and
// reports elements cut off at the screen edge, text clipped inside boxes/buttons, and
// overlapping text. Needs the mock-DB dev server from CLAUDE.md ("Mobile layout check")
// running on :5199. Results: /tmp/impfiles/sweep.json, screenshots /tmp/impfiles/sw_*.png.
// Known by-design hits: names cut with "…", the sideways-scrolling Settings menu,
// long typed text in inputs, the faded species-name watermark on Dex/tame cards.
import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import { SignJWT } from '/home/claude/tekos/node_modules/jose/dist/node/esm/index.js';
import fs from 'node:fs';
const tok = await new SignJWT({ id: 1, userId: 1, email: 'c', jti: 'z' }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode('local-mobile-check-secret-0123456789abcdef'));
const pages = ['/', '/account', '/badges', '/dex', '/dex/Rex', '/dossier', '/feed', '/marketplace', '/messages', '/messages/2', '/network', '/notifications', '/overseer', '/overseer/1', '/settings', '/specimens', '/specimens/18', '/specimens/18/edit', '/specimens/add', '/specimens/import', '/specimens/planner', '/survivors/2', '/tribe', '/tribe/specimens', '/login'];
const SCAN = (w) => {
  const vis = e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05; };
  const fixedAnc = e => { for (let x = e; x; x = x.parentElement) { const p = getComputedStyle(x).position; if (p === 'fixed') return true; } return false; };
  const name = e => (e.tagName.toLowerCase() + '.' + String(e.className?.baseVal ?? e.className).split(' ').filter(c => c && !c.startsWith('s-') && !c.startsWith('svelte-'))[0] + ' "' + (e.innerText || e.placeholder || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 22) + '"');
  const out = { offscreen: [], clipped: [], overlap: [] };
  const all = [...document.querySelectorAll('main *, .stage *, body > div *')].filter(e => vis(e) && !fixedAnc(e));
  for (const e of all) {
    const r = e.getBoundingClientRect();
    if (r.right > w + 2 && r.left < w && !/svg|path|canvas/i.test(e.tagName)) {
      // only report the outermost offender
      if (!(e.parentElement && e.parentElement.getBoundingClientRect().right > w + 2)) out.offscreen.push(name(e) + ` right=${Math.round(r.right)}`);
    }
  }
  const textEls = all.filter(e => /^(BUTTON|A|LABEL|INPUT|SELECT|H1|H2|H3|H4|SPAN|DIV|TD|TH|P)$/.test(e.tagName) && (e.tagName === 'INPUT' || e.tagName === 'SELECT' || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())));
  for (const e of textEls) {
    const s = getComputedStyle(e);
    if (e.tagName === 'INPUT' && ['checkbox', 'radio', 'range', 'file', 'color'].includes(e.type)) continue;
    const clipsX = s.overflowX !== 'visible' || e.tagName === 'INPUT' || e.tagName === 'SELECT';
    if (clipsX && e.scrollWidth > e.clientWidth + 2 && s.textOverflow !== 'ellipsis') out.clipped.push(name(e) + ` ${e.scrollWidth}>${e.clientWidth}`);
    if (e.tagName === 'INPUT' && e.placeholder && !e.value) {
      const c = document.createElement('canvas').getContext('2d'); c.font = s.font; const tw = c.measureText(e.placeholder).width + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
      if (tw > e.clientWidth + 4) out.clipped.push(name(e) + ` placeholder ${Math.round(tw)}>${e.clientWidth}`);
    }
  }
  const leaves = textEls.filter(e => !['INPUT', 'SELECT'].includes(e.tagName)).map(e => {
    const rg = document.createRange(); rg.selectNodeContents(e); const rr = [...rg.getClientRects()].filter(x => x.width > 2 && x.height > 2);
    return { e, rr };
  }).filter(x => x.rr.length);
  for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
    const a = leaves[i], b = leaves[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    for (const p of a.rr) for (const q of b.rr) {
      const ix = Math.min(p.right, q.right) - Math.max(p.left, q.left), iy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (ix > 4 && iy > 4 && ix * iy > 0.25 * Math.min(p.width * p.height, q.width * q.height)) { out.overlap.push(name(a.e) + ' ✕ ' + name(b.e)); break; }
    }
  }
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])].slice(0, 8);
  return out;
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const report = {};
for (const width of [412, 360]) {
  const ctx = await b.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addCookies([{ name: 'tek_session', value: tok, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage();
  for (const path of pages) {
    try { await p.goto('http://localhost:5199' + path, { timeout: 30000 }); } catch { report[`${width} ${path}`] = { error: 'load' }; continue; }
    await p.waitForTimeout(1200);
    const views = [['', await p.evaluate(SCAN, width)]];
    // click through tab-like buttons
    const tabs = await p.$$eval('button[role=tab], .tab, .tabs button, .mode-tab, .settings-nav button, .tab-btn, nav.tabs a', els => els.map((e, i) => i));
    for (const i of tabs.slice(0, 10)) {
      try {
        const loc = p.locator('button[role=tab], .tab, .tabs button, .mode-tab, .settings-nav button, .tab-btn, nav.tabs a').nth(i);
        const label = (await loc.innerText()).trim().replace(/\s+/g, ' ').slice(0, 18);
        if (await loc.evaluate(e => e.tagName === 'A' && e.href && !e.href.includes('#') && !e.href.includes('?'))) continue;
        await loc.click({ timeout: 2000 }); await p.waitForTimeout(500);
        if (p.url().split('?')[0] !== 'http://localhost:5199' + path) { await p.goto('http://localhost:5199' + path); await p.waitForTimeout(800); continue; }
        views.push(['tab:' + label, await p.evaluate(SCAN, width)]);
      } catch {}
    }
    for (const [v, r] of views) {
      const n = r.offscreen.length + r.clipped.length + r.overlap.length;
      if (n) report[`${width} ${path} ${v}`] = r;
    }
    if (width === 412) await p.screenshot({ path: `/tmp/impfiles/sw${path.replace(/\//g, '_') || '_root'}.png`, fullPage: true });
  }
  await ctx.close();
}
fs.mkdirSync('/tmp/impfiles', { recursive: true }); fs.writeFileSync('/tmp/impfiles/sweep.json', JSON.stringify(report, null, 1));
console.log(Object.keys(report).length, 'views with findings');
await b.close();
