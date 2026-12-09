import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:47321/kakeibo/';
const shots = resolve('/tmp/kakeibo-category-shots');
await mkdir(shots, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('pageerror', (error) => console.error('PAGE', error.message));

async function click(id) {
  const handle = page.locator(`[data-testid="${id}"]`);
  await handle.wait();
  await handle.click();
}

async function typeAmount(amount) {
  for (const char of amount) await click(char === '.' ? 'key-dot' : `key-${char}`);
}

try {
  await page.goto(base, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('[data-testid="app-root"]');
  await click('nav-more');
  await page.waitForSelector('[data-testid="open-categories"]');
  const settingsText = await page.$eval('[data-testid="open-settings"]', (node) => node.textContent ?? '');
  if (settingsText.toLowerCase().includes('categor')) throw new Error('Categories are still listed under Backup and display');
  await page.screenshot({ path: resolve(shots, 'screenshot_more_categories.png') });
  await click('open-categories');
  await page.waitForSelector('[data-testid="category-row-cat-groceries"]');
  await page.screenshot({ path: resolve(shots, 'screenshot_categories_screen.png') });

  const cap = page.locator('[data-testid="category-cap-cat-groceries"]');
  await cap.fill('20');
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => {
    const field = document.querySelector('[data-testid="category-cap-cat-groceries"]');
    return field instanceof HTMLInputElement && field.value.startsWith('20');
  });

  await click('nav-entry');
  await click('category-cat-groceries');
  await typeAmount('60');
  const note = page.locator('[data-testid="note-input"]');
  await note.fill('Market');
  await page.evaluate(() => document.querySelector('[data-testid="category-picker"]')?.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: resolve(shots, 'screenshot_entry_category.png') });
  await click('pillar-survival');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Groceries'));

  await click('nav-month');
  await page.waitForFunction(() => document.querySelector('[data-testid="month-category-cat-groceries"]')?.textContent?.includes('Over by'));
  await page.evaluate(() => document.querySelector('[data-testid="category-lines"]')?.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: resolve(shots, 'screenshot_month_categories.png') });
  console.log('category shots', shots);
} finally {
  await browser.close();
}
