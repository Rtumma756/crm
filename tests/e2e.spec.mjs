/* CRM end-to-end regression — Playwright, headless Chromium, 390px viewport.
   Serves the app locally, drives the real flows, asserts the numbers move.
   Run: node tests/e2e.spec.mjs  (exit 0 = green; needs `npm i -D playwright`) */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8931;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const p = path.join(DIR, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(DIR) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

let failures = 0;
function check(name, ok, extra = '') {
  console.log((ok ? '  PASS ' : '  FAIL ') + name + (extra ? ' — ' + extra : ''));
  if (!ok) failures++;
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => { console.log('  PAGEERROR ' + e.message); failures++; });

try {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });

  // 1. Home 3-step tour renders, step 1 copy + animation present
  check('home step 1 shows', await page.locator('text=Add a contact').first().isVisible());
  check('step 1 sample card renders', await page.locator('.sample .s-title', { hasText: 'Priya Nair' }).isVisible());
  await page.locator('[data-action="step-next"]').click();
  check('step 2 shows', await page.locator('text=Track the deal').first().isVisible());
  await page.locator('[data-action="step-next"]').click();
  check('step 3 shows', await page.locator('text=Follow up on time').first().isVisible());
  await page.locator('.step-cta [data-action="open-crm"]').click();

  // 2. Dashboard seed numbers are exact
  check('pipeline value $298,500', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$298,500');
  check('open deals 6', (await page.locator('[data-testid="open-deals"]').textContent()) === '6');
  check('follow-ups due 3', (await page.locator('[data-testid="followups-due"]').textContent()) === '3');

  // 3. No horizontal overflow at 390px
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no horizontal overflow at 390px', sw <= 390, 'scrollWidth=' + sw);

  // 4. Swipe left on dashboard goes to Contacts
  await page.evaluate(() => {
    const t = (x, y) => new Touch({ identifier: 1, target: document.body, clientX: x, clientY: y });
    document.dispatchEvent(new TouchEvent('touchstart', { touches: [t(300, 400)] }));
    document.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t(180, 400)] }));
  });
  check('swipe dashboard -> contacts', await page.locator('text=Contacts').first().isVisible() && (await page.locator('[data-testid="contacts-count"]').textContent() || '').includes('8 people'));

  // 5. Create a contact -> count 9, detail shows
  await page.locator('[data-action="open-add-contact"]').click();
  await page.locator('[name="name"]').fill('Test Person');
  await page.locator('[name="company"]').fill('Test Co');
  await page.locator('[name="phone"]').fill('(416) 555-0000');
  await page.locator('button[type="submit"]').click();
  check('contact detail opens after add', await page.locator('h2', { hasText: 'Test Person' }).isVisible());
  await page.locator('.nav [data-action="goto"][data-view="contacts"]').click();
  check('contacts count 9', (await page.locator('[data-testid="contacts-count"]').textContent() || '').includes('9 people'));

  // 6. Search filters contacts
  await page.locator('[data-input="contact-q"]').fill('Priya');
  check('search Priya -> 1 result', (await page.locator('[data-testid="contacts-list"] .item').count()) === 1);
  await page.locator('[data-input="contact-q"]').fill('');

  // 7. Create a deal -> pipeline rises by exactly $10,000
  await page.locator('.nav [data-action="goto"][data-view="deals"]').click();
  await page.locator('[data-action="open-add-deal"]').click();
  await page.locator('[name="title"]').fill('Test Deal');
  await page.locator('[name="value"]').fill('10000');
  await page.locator('button[type="submit"]').click();
  check('deal detail opens after add', await page.locator('h2', { hasText: 'Test Deal' }).isVisible());
  await page.locator('.nav [data-action="goto"][data-view="dashboard"]').click();
  check('pipeline $308,500 after add', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$308,500');
  check('open deals 7 after add', (await page.locator('[data-testid="open-deals"]').textContent()) === '7');

  // 8. Move the deal New -> Proposal via tap; pipeline unchanged (still open)
  await page.locator('.nav [data-action="goto"][data-view="deals"]').click();
  await page.locator('[data-action="deal-stage"][data-stage="New"]').click();
  await page.locator('.deal-card', { hasText: 'Test Deal' }).click();
  await page.locator('[data-action="move-deal"][data-stage="Proposal"]').click();
  check('deal moved to Proposal', await page.locator('.stage-btns .chip.on', { hasText: 'Proposal' }).isVisible());
  await page.locator('.nav [data-action="goto"][data-view="dashboard"]').click();
  check('pipeline still $308,500 after open-stage move', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$308,500');

  // 9. Add a follow-up due today -> due count 4; complete it -> back to 3
  await page.locator('.nav [data-action="goto"][data-view="tasks"]').click();
  await page.locator('[data-action="open-add-task"]').click();
  await page.locator('[name="title"]').fill('Call Test Person');
  await page.locator('button[type="submit"]').click();
  check('follow-ups due 4 after add', (await page.locator('[data-testid="tasks-count"]').textContent() || '').includes('4 due'));
  await page.locator('.item', { hasText: 'Call Test Person' }).locator('.check').click();
  check('follow-ups due 3 after complete', (await page.locator('[data-testid="tasks-count"]').textContent() || '').includes('3 due'));

  // 10. Overdue highlighting: seeded overdue task shows red label
  await page.locator('[data-action="task-filter"][data-filter="overdue"]').click();
  const overdueCount = await page.locator('[data-testid="tasks-list"] .item').count();
  check('overdue filter shows 2 seeded tasks', overdueCount === 2, 'count=' + overdueCount);
  check('overdue label is red', await page.locator('.when.over').first().isVisible());

  // 11. Reset demo restores exact seed numbers
  await page.locator('.nav [data-action="goto"][data-view="dashboard"]').click();
  page.on('dialog', (d) => d.accept());
  await page.locator('[data-action="reset-demo"]').click();
  check('pipeline back to $298,500 after reset', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$298,500');
  check('follow-ups back to 3 after reset', (await page.locator('[data-testid="followups-due"]').textContent()) === '3');
} finally {
  await browser.close();
  server.close();
}

console.log(failures === 0 ? 'E2E GREEN' : `E2E RED (${failures} failures)`);
process.exit(failures === 0 ? 0 : 1);
