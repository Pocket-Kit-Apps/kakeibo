import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const base = 'http://127.0.0.1:47321/kakeibo/';
const shots = resolve('/tmp/kakeibo-shots');
await mkdir(shots, { recursive: true });

const requests = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.on('request', (request) => requests.push(request.url()));
page.on('pageerror', (error) => console.error('PAGE', error.message));
page.on('console', (message) => {
  if (message.type() === 'error') console.error('CONSOLE', message.text());
});

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function click(id) {
  const handle = page.locator(`[data-testid="${id}"]`);
  await handle.wait();
  await handle.click();
}

async function typeAmount(amount) {
  const clear = await page.$('[data-testid="clear-amount"]');
  if (clear) await clear.click();
  for (const char of amount) {
    await click(char === '.' ? 'key-dot' : `key-${char}`);
  }
}

async function note(text) {
  const field = page.locator('[data-testid="note-input"]');
  await field.click({ clickCount: 3 });
  await field.fill(text);
}

try {
  await page.goto(base, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('[data-testid="app-root"]');
  await page.waitForFunction(() => navigator.serviceWorker?.controller, { timeout: 15000 }).catch(async () => {
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForFunction(() => navigator.serviceWorker?.controller, { timeout: 15000 });
  });

  const identity = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const href = link?.getAttribute('href') ?? '';
    const response = await fetch(href);
    const manifest = await response.json();
    const registration = await navigator.serviceWorker.ready;
    return {
      href,
      manifest,
      scope: registration.scope,
      controlled: Boolean(navigator.serviceWorker.controller),
      title: document.title,
    };
  });

  assert(identity.title === 'Kakeibo', `title was ${identity.title}`);
  assert(identity.href === '/kakeibo/manifest.webmanifest', `manifest href ${identity.href}`);
  assert(identity.manifest.start_url === '/kakeibo/', `start_url ${identity.manifest.start_url}`);
  assert(identity.manifest.scope === '/kakeibo/', `manifest scope ${identity.manifest.scope}`);
  assert(identity.scope.endsWith('/kakeibo/'), `sw scope ${identity.scope}`);
  assert(identity.controlled, 'service worker is not controlling the page');
  console.log('online identity ok', identity.scope);

  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('[data-testid="app-root"]');
  await page.waitForSelector('[data-testid="offline-flag"]');
  console.log('offline reload ok');

  await typeAmount('12.40');
  await note('Groceries');
  await page.screenshot({ path: resolve(shots, 'screenshot_quick_entry.png') });
  await click('pillar-survival');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Noted'));

  await typeAmount('6');
  await note('Coffee');
  await click('pillar-optional');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Optional'));

  await typeAmount('18');
  await note('Book');
  await click('pillar-culture');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Culture'));

  await typeAmount('23.50');
  await note('Pharmacy');
  await click('pillar-extra');
  await page.waitForFunction(() => document.querySelector('[data-testid="entry-status"]')?.textContent?.includes('Extra'));

  await click('nav-more');
  await click('open-setup');
  await click('income-kind-cash');
  await page.locator('[data-testid="income-input"]').fill('800');
  await page.locator('[data-testid="savings-input"]').fill('100');
  await click('add-fixed');
  await page.locator('[data-testid="fixed-name-0"]').fill('Phone');
  await page.locator('[data-testid="fixed-amount-0"]').fill('35');
  await page.waitForFunction(() => document.querySelector('[data-testid="spendable-preview"]')?.textContent?.includes('$665.00'));
  await click('save-month');
  await page.waitForSelector('[data-testid="save-month-status"]');
  console.log('month plan saved');

  await click('nav-wallet');
  await click('add-withdrawal');
  await typeAmount('200');
  await page.locator('[data-testid="cash-note"]').fill('ATM');
  await click('save-cash');
  await page.waitForFunction(() => document.querySelector('[data-testid="cash-on-hand"]')?.textContent?.includes('$140.10'));
  console.log('cash on hand $140.10');

  await click('nav-week');
  await page.waitForFunction(() => document.querySelector('[data-testid="week-remaining"]')?.textContent?.includes('$106.35'));
  await page.screenshot({ path: resolve(shots, 'screenshot_week_view.png') });

  await click('nav-month');
  await page.waitForFunction(() => document.querySelector('[data-testid="month-remaining"]')?.textContent?.includes('$605.10'));
  await page.screenshot({ path: resolve(shots, 'screenshot_month_view.png') });

  await click('month-open-reflect');
  await page.waitForSelector('[data-testid="reflect-have"]');
  const reflection = await page.evaluate(() => ({
    have: document.querySelector('[data-testid="reflect-have"]')?.textContent ?? '',
    save: document.querySelector('[data-testid="reflect-save"]')?.textContent ?? '',
    spend: document.querySelector('[data-testid="reflect-spend"]')?.textContent ?? '',
    improve: document.querySelector('[data-testid="reflect-improve"]')?.textContent ?? '',
  }));
  assert(reflection.have.includes('How much money do you have?'), 'missing have question');
  assert(reflection.have.includes('$140.10'), `have figure ${reflection.have}`);
  assert(reflection.save.includes('How much would you like to save?'), 'missing save question');
  assert(reflection.save.includes('$100.00'), `save figure ${reflection.save}`);
  assert(reflection.spend.includes('How much are you spending?'), 'missing spend question');
  assert(reflection.spend.includes('$59.90'), `spend figure ${reflection.spend}`);
  assert(reflection.improve.includes('How can you improve?'), 'missing improve question');
  await page.locator('[data-testid="reflect-improve-note"]').fill('Buy groceries once.');
  await click('save-reflection');
  await page.waitForFunction(() => document.body.textContent?.includes('Kept just now'));
  const reflectionHeight = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="app-root"]');
    const main = document.getElementById('journal');
    if (root instanceof HTMLElement) {
      root.style.height = 'auto';
      root.style.maxHeight = 'none';
    }
    if (main instanceof HTMLElement) {
      main.style.overflow = 'visible';
      main.style.flex = 'none';
      main.style.height = 'auto';
    }
    document.documentElement.style.height = 'auto';
    document.body.style.height = 'auto';
    return Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  });
  console.log('reflection height', reflectionHeight);
  await page.setViewport({ width: 390, height: reflectionHeight, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.screenshot({ path: resolve(shots, 'screenshot_reflection.png') });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  console.log('reflection saved');

  await click('nav-wallet');
  await click('open-reconcile');
  await typeAmount('138.10');
  await page.waitForFunction(() => document.querySelector('[data-testid="reconcile-status"]')?.textContent?.includes('short'));
  await click('save-reconcile');
  await page.waitForFunction(() => document.querySelector('[data-testid="cash-on-hand"]')?.textContent?.includes('$138.10'));
  console.log('reconcile ok');

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForSelector('[data-testid="offline-flag"]');
  await click('nav-more');
  await click('open-history');
  await page.locator('[data-testid="search-input"]').fill('Groceries');
  await page.waitForFunction(() => document.body.textContent?.includes('Groceries') && document.body.textContent?.includes('$12.40'));
  console.log('offline history persisted');

  const foreign = [...new Set(requests.filter((url) => !url.startsWith('http://127.0.0.1:47321/') && !url.startsWith('data:')))];
  assert(foreign.length === 0, `unexpected network: ${foreign.join(', ')}`);
  console.log('no third-party requests');
  console.log('shots', shots);
} finally {
  await browser.close();
}

const manifest = JSON.parse(await readFile(resolve('site/manifest.webmanifest'), 'utf8'));
assert(manifest.start_url === '/kakeibo/' && manifest.scope === '/kakeibo/', 'built manifest drifted');
console.log('verify ok');
