import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:47321/kakeibo/';
const shots = resolve('/tmp/kakeibo-plan-shots');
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
  const clear = await page.$('[data-testid="clear-amount"]');
  if (clear) await clear.click();
  for (const char of amount) await click(char === '.' ? 'key-dot' : `key-${char}`);
}

async function setCap(id, amount) {
  const field = page.locator(`[data-testid="category-cap-${id}"]`);
  await field.fill(amount);
  await page.keyboard.press('Tab');
}

try {
  await page.goto(base, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('[data-testid="app-root"]');
  await click('nav-more');
  await click('open-categories');
  await setCap('cat-groceries', '200');
  await setCap('cat-dining', '80');

  await click('nav-more');
  await click('open-setup');
  await click('income-kind-cash');
  await page.locator('[data-testid="income-input"]').fill('800');
  await page.locator('[data-testid="savings-input"]').fill('100');
  await click('add-fixed');
  await page.locator('[data-testid="fixed-name-0"]').fill('Phone');
  await page.locator('[data-testid="fixed-amount-0"]').fill('35');
  await page.waitForFunction(() => {
    const planned = document.querySelector('[data-testid="planned-variable"]')?.textContent ?? '';
    const left = document.querySelector('[data-testid="left-after-plan"]')?.textContent ?? '';
    const fit = document.querySelector('[data-testid="plan-fit"]')?.textContent ?? '';
    return planned.includes('$280.00') && left.includes('$385.00') && fit.includes('Goal fits');
  });
  await page.evaluate(() => document.querySelector('[data-testid="plan-summary"]')?.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: resolve(shots, 'screenshot_month_plan.png') });
  await click('save-month');

  await click('nav-entry');
  await click('category-cat-groceries');
  await typeAmount('50');
  await page.locator('[data-testid="note-input"]').fill('Market');
  await click('pillar-survival');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Noted'));

  await click('category-cat-dining');
  await typeAmount('100');
  await page.locator('[data-testid="note-input"]').fill('Dinner');
  await click('pillar-optional');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Optional'));

  await click('category-uncategorized');
  await typeAmount('20');
  await page.locator('[data-testid="note-input"]').fill('Odds');
  await click('pillar-extra');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Extra'));

  await click('nav-month');
  await page.waitForFunction(() => {
    const text = document.querySelector('[data-testid="tracking-section"]')?.textContent ?? '';
    return text.includes('$170.00') && text.includes('$445.00') && text.includes('On track');
  });
  await page.evaluate(() => document.querySelector('[data-testid="tracking-section"]')?.scrollIntoView({ block: 'start' }));
  await page.screenshot({ path: resolve(shots, 'screenshot_month_tracking.png') });
  console.log('plan shots', shots);
} finally {
  await browser.close();
}
