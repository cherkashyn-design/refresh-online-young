import { createRequire } from 'node:module';
const require = createRequire('C:/Website generator/website-toolkit/package.json');
const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto('http://localhost:4478/', { waitUntil: 'networkidle' });
await page.evaluate(() => scrollTo(0, 420)); await page.waitForTimeout(1500);
await page.screenshot({ path: 'screens/water-before.png' });
console.log('canvases', await page.evaluate(() => document.querySelectorAll('.water__canvas').length));
for (let i = 0; i < 40; i++) { await page.mouse.move(300 + i * 20, 500 + Math.sin(i / 3) * 60); await page.waitForTimeout(16); }
await page.waitForTimeout(60);
await page.click('[data-gp-toggle]'); await page.waitForTimeout(300);
await page.screenshot({ path: 'screens/water-hero.png' });
console.log(JSON.stringify(errs));
await b.close();

