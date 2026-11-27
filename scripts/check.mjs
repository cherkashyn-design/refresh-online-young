// Young variant check: full-page shots at 375/768/1440, console errors, horizontal overflow, text < 16px,
// header dropdown (1440), viewport shots of hero. Run: node scripts/check.mjs [url]  (dev server on 4478)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('C:/Website generator/website-toolkit/package.json');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:4478/';
const tag = url.includes('/en') ? '-en' : '';
fs.mkdirSync('screens', { recursive: true });
const b = await chromium.launch();
for (const [w, h] of [[375, 812], [768, 1024], [1440, 900]]) {
  const page = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && errors.push('FAILED ' + r.url() + ' ' + r.failure()?.errorText));
  page.on('response', (r) => r.status() >= 400 && errors.push(r.status() + ' ' + r.url()));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `screens/home${tag}-${w}-top.png` });
  if (w === 1440) {
    await page.hover('[data-menu-trigger]');
    await page.waitForTimeout(600);
    await page.hover('[data-menu-item] >> nth=2');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `screens/home${tag}-${w}-menu.png` });
    await page.mouse.move(700, 800);
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')));
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
  await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.classList.add('is-in')));
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1200);
  const overflow = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const bad = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > W + 1 && !e.closest('.rail, .stars__row, .hdr__menu') && getComputedStyle(e).position !== 'fixed'; });
    return { scrollW: document.documentElement.scrollWidth, W, bad: bad.slice(0, 5).map((e) => e.className || e.tagName) };
  });
  const small = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.offsetParent !== null && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.textContent.trim().slice(0, 30) + ' ' + getComputedStyle(e).fontSize).slice(0, 8));
  await page.screenshot({ path: `screens/home${tag}-${w}.png`, fullPage: true });
  console.log(w, JSON.stringify({ errors, overflow, small }));
}
await b.close();
