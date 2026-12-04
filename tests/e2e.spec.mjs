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

/* Real touch swipe via CDP — generates genuine touch -> pointer events,
   unlike a synthetic TouchEvent which never reaches pointer handlers. */
async function touchSwipe(pg, x0, y0, x1, y1) {
  const cdp = await pg.context().newCDPSession(pg);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, id: 1 }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function mouseSwipe(pg, x0, y0, x1, y1) {
  await pg.mouse.move(x0, y0);
  await pg.mouse.down();
  await pg.mouse.move(x1, y1, { steps: 10 });
  await pg.mouse.up();
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => { console.log('  PAGEERROR ' + e.message); failures++; });

try {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle' });

  // 1. Home 3-step tour renders; swipe works with pointer (mouse) AND touch
  check('home step 1 shows', await page.locator('text=Add a contact').first().isVisible());
  check('step 1 sample card renders', await page.locator('.sample .s-title', { hasText: 'Priya Nair' }).isVisible());
  await mouseSwipe(page, 300, 400, 180, 400);
  check('pointer swipe tour 1 -> 2', await page.locator('text=Track the deal').first().isVisible());
  await touchSwipe(page, 300, 400, 180, 400);
  check('touch swipe tour 2 -> 3', await page.locator('text=Follow up on time').first().isVisible());
  await mouseSwipe(page, 180, 400, 300, 400);
  check('pointer swipe tour 3 -> 2', await page.locator('text=Track the deal').first().isVisible());
  await page.locator('[data-action="step-next"]').click();
  check('step 3 shows', await page.locator('text=Follow up on time').first().isVisible());
  await page.locator('.step-cta [data-action="open-crm"]').click();

  // 1b. Tour-seen persists: a reload lands on the dashboard, not the tour
  await page.reload({ waitUntil: 'networkidle' });
  check('reload after tour lands on dashboard', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$298,500');
  check('tour does not reappear after reload', !(await page.locator('text=Add a contact').first().isVisible()));

  // 2. Dashboard seed numbers are exact
  check('pipeline value $298,500', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$298,500');
  check('open deals 6', (await page.locator('[data-testid="open-deals"]').textContent()) === '6');
  check('follow-ups due 3', (await page.locator('[data-testid="followups-due"]').textContent()) === '3');

  // 3. No horizontal overflow at 390px
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  check('no horizontal overflow at 390px', sw <= 390, 'scrollWidth=' + sw);

  // 4. Swipe left on dashboard goes to Contacts — pointer (mouse) drag and touch
  await mouseSwipe(page, 300, 400, 180, 400);
  check('pointer swipe dashboard -> contacts', await page.locator('text=Contacts').first().isVisible() && (await page.locator('[data-testid="contacts-count"]').textContent() || '').includes('8 people'));
  await touchSwipe(page, 300, 400, 180, 400);
  check('touch swipe contacts -> deals', await page.locator('h2', { hasText: 'Deals' }).isVisible());
  await page.locator('.nav [data-action="goto"][data-view="contacts"]').click();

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

  // 9b. Toggle buttons name their task, and reopening logs to the timeline
  check('toggle has accessible name', (await page.locator('.check[aria-label="Mark done: Call Priya — proposal walkthrough"]').count()) === 1);
  await page.locator('.item', { hasText: 'Call Test Person' }).locator('.check').click(); // reopen
  check('follow-ups due 4 after reopen', (await page.locator('[data-testid="tasks-count"]').textContent() || '').includes('4 due'));
  await page.locator('.nav [data-action="goto"][data-view="dashboard"]').click();
  check('timeline logs the reopen', await page.locator('.act', { hasText: 'Task reopened — Call Test Person' }).first().isVisible());
  await page.locator('.nav [data-action="goto"][data-view="tasks"]').click();

  // 10. Overdue highlighting: seeded overdue task shows red label
  await page.locator('[data-action="task-filter"][data-filter="overdue"]').click();
  const overdueCount = await page.locator('[data-testid="tasks-list"] .item').count();
  check('overdue filter shows 2 seeded tasks', overdueCount === 2, 'count=' + overdueCount);
  check('overdue label is red', await page.locator('.when.over').first().isVisible());

  // 11. Reset demo (two-tap inline confirm — no native dialog) restores the exact seed
  await page.locator('.nav [data-action="goto"][data-view="dashboard"]').click();
  const resetBtn = page.locator('[data-action="reset-demo"]');
  await resetBtn.click(); // first tap arms it — no data change yet
  check('first tap arms reset, no data change yet', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$308,500');
  check('arm prompt shows', (await resetBtn.textContent()) === 'Tap again to confirm reset');
  await resetBtn.click(); // second tap executes
  check('reset toast shows', await page.locator('.toast', { hasText: 'Demo reset' }).isVisible());
  check('pipeline back to $298,500 after reset', (await page.locator('[data-testid="pipeline-value"]').textContent()) === '$298,500');
  check('follow-ups back to 3 after reset', (await page.locator('[data-testid="followups-due"]').textContent()) === '3');
  await page.locator('.nav [data-action="goto"][data-view="tasks"]').click();
  await page.locator('[data-action="task-filter"][data-filter="done"]').click();
  check('Done list after reset is only the seeded task', (await page.locator('[data-testid="tasks-list"] .item').count()) === 1 && (await page.locator('[data-testid="tasks-list"] .item', { hasText: 'Prep QBR deck for Vertex' }).count()) === 1);
  await page.locator('.nav [data-action="goto"][data-view="contacts"]').click();
  check('contacts back to 8 after reset', (await page.locator('[data-testid="contacts-count"]').textContent() || '').includes('8 people'));
  // reset also clears the tour flag: a reload shows the tour again
  await page.reload({ waitUntil: 'networkidle' });
  check('tour shows again after reset + reload', await page.locator('text=Add a contact').first().isVisible());
} finally {
  await browser.close();
  server.close();
}

console.log(failures === 0 ? 'E2E GREEN' : `E2E RED (${failures} failures)`);
process.exit(failures === 0 ? 0 : 1);
