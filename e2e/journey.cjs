/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run with `node` */
const { chromium, devices } = require('playwright');
const { execSync } = require('child_process');
// Run from this folder with the stack up (see README). Screenshots go to e2e/shots.
const path = require('path');
const SP = path.join(__dirname, 'shots'), BE = process.env.SAMPLES ?? path.join(__dirname, '../../geoteckshap-prototype-backend/docs/samples');
require('fs').mkdirSync(SP, { recursive: true });
const DB = process.env.DATABASE_URL ?? 'postgres://geoteckshap:geoteckshap@localhost:5432/geoteckshap?sslmode=disable';
const sql = (q) => execSync(`psql "${DB}" -Atc "${q}"`).toString().trim();
const email = `amina.${Date.now()}@savannah-geo.example`;
const log = (...a) => console.log('•', ...a);

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => m.type() === 'error' && !/401|Failed to load resource/.test(m.text()) && errors.push(m.text()));

  // Register → verify → workspace
  await p.goto('http://localhost:3000/');
  await p.waitForURL(/\/login/);
  await p.click('text=Start a free trial');
  await p.fill('#name', 'Amina Yusuf'); await p.fill('#email', email); await p.fill('#password', 'Laterite2026x');
  await p.click('button:has-text("Create account")');
  await p.waitForURL(/\/verify/);
  const code = sql(`select substring(payload->>'body' from 'code is ([0-9]{6})') from jobs where kind='email' and payload->>'to'='${email}' order by id desc limit 1`);
  await p.fill('#code', code); await p.click('button:has-text("Continue")');
  await p.waitForURL(/\/workspace/);
  await p.fill('#name', 'Savannah Geotechnical'); await p.click('button:has-text("Continue")');
  await p.waitForSelector('h1:has-text("Your projects")');
  log('signed up and created the workspace');

  // New project: a road
  await p.click('a:has-text("New project")');
  await p.click('label.structure:has-text("Road")');
  await p.fill('#projectName', 'Zaria–Kano road sub-grade'); await p.fill('#projectId', 'SGC-26-021');
  await p.fill('#client', 'Federal Ministry of Works'); await p.fill('#siteName', 'Km 12 to Km 18');
  await p.selectOption('#region', 'Kano');
  await p.screenshot({ path: `${SP}/02-new-project.png` });
  await p.click('button:has-text("Create project")');
  await p.waitForSelector('h2:has-text("What the report needs")');
  const projectUrl = p.url();
  log('project created', projectUrl);

  // Desktop upload, 4 steps
  await p.click('a:has-text("Upload results")');
  await p.setInputFiles('input[type=file]', [`${BE}/atterberg-limits.csv`, `${BE}/moisture-content.csv`, `${BE}/road-subgrade.ags`]);
  await p.waitForSelector('text=3 files selected');
  await p.screenshot({ path: `${SP}/03-upload-choose.png` });
  await p.click('button:has-text("Upload and check 3 files")');
  await p.waitForSelector('h1:has-text("We sorted your files")', { timeout: 30000 });
  await p.screenshot({ path: `${SP}/04-upload-sorted.png` });
  await p.click('button:has-text("Looks right")');
  await p.waitForSelector('text=What the report needs');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${SP}/05-upload-confirm.png` });
  const heading = await p.textContent('h1');
  log('upload step 4:', heading);

  // Confirm the doubtful values
  await p.click('a:has-text("Confirm the values")');
  await p.waitForSelector('.value-row.open');
  await p.screenshot({ path: `${SP}/06-document-review.png`, fullPage: true });
  const open = await p.$$eval('.value-row.open', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ')));
  log('to confirm:', open);
  // Correct the first, confirm the rest
  const first = p.locator('.value-row.open').first();
  await first.locator('button[aria-label^="Correct"]').click();
  await first.locator('input').fill('18');
  await first.locator('button:has-text("Save")').click();
  await p.waitForTimeout(500);
  while (await p.locator('.value-row.open button:has-text("It’s right")').count()) {
    await p.locator('.value-row.open button:has-text("It’s right")').first().click();
    await p.waitForTimeout(400);
  }
  log('values left to confirm in this document:', await p.locator('.value-row.open').count());

  // Any other document with open values
  await p.goto(projectUrl);
  await p.waitForSelector('h2:has-text("Documents")');
  for (let i = 0; i < 3; i++) {
    const warn = p.locator('.doc-row:has(.chip.warn)');
    if (!(await warn.count())) break;
    await warn.first().click();
    await p.waitForSelector('.value-row');
    while (await p.locator('.value-row.open button:has-text("It’s right")').count()) {
      await p.locator('.value-row.open button:has-text("It’s right")').first().click();
      await p.waitForTimeout(400);
    }
    await p.goto(projectUrl);
    await p.waitForSelector('h2:has-text("Documents")');
  }
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${SP}/07-project.png`, fullPage: true });
  log('checklist:', (await p.textContent('.project-grid section'))?.replace(/\s+/g, ' ').slice(0, 260));

  // Results / report
  await p.click('a:has-text("Results and report")');
  await p.waitForSelector('table.results');
  await p.screenshot({ path: `${SP}/08-results.png`, fullPage: true });
  await p.pdf({ path: `${SP}/report.pdf`, format: 'A4', printBackground: true }).catch(() => {});
  log('results heading:', await p.textContent('h1'));

  // Soil namer from the floating button
  await p.click('button.fab');
  await p.fill('#soil-notes', 'TP1 · 1.20 m');
  await p.setInputFiles('.sheet input[type=file]', `${path.join(__dirname, 'sheet.jpg')}`);
  await p.waitForSelector('text=Looks like', { timeout: 20000 });
  await p.screenshot({ path: `${SP}/09-soil.png` });
  log('soil name:', await p.textContent('#soil-title ~ * h2, .sheet h2 + * , .sheet [role=status] h2').catch(() => ''));
  await p.click('button[aria-label=Close]');

  // Account: two-step set-up shows a QR code
  await p.click('nav.nav a:has-text("Account")');
  await p.click('button:has-text("Turn on two-step sign-in")');
  await p.waitForSelector('img[alt^="QR code"]');
  await p.screenshot({ path: `${SP}/10-account-two-step.png`, fullPage: true });
  log('two-step QR shown');

  // Phone: snap with the compulsory 15-second guide
  const phone = await b.newContext({ ...devices['iPhone 13'] });
  await phone.addCookies(await ctx.cookies());
  const m = await phone.newPage();
  m.on('pageerror', (e) => errors.push('phone: ' + e.message));
  await m.goto(projectUrl + '/snap');
  await m.waitForSelector('text=Before your first snap');
  await m.screenshot({ path: `${SP}/11-phone-guide.png` });
  const disabled = await m.isDisabled('button:has-text("Read this first")');
  const t0 = Date.now();
  for (let i = 0; i < 3; i++) {
    await m.waitForSelector('button:not([disabled]):has-text("Next"), button:not([disabled]):has-text("Start snapping")', { timeout: 8000 });
    await m.click('button:not([disabled]):has-text("Next"), button:not([disabled]):has-text("Start snapping")');
  }
  log(`guide: button disabled at first = ${disabled}; took ${Math.round((Date.now() - t0) / 1000)} s`);
  await m.waitForSelector('button.snap-btn');
  await m.setInputFiles('input[capture]', `${path.join(__dirname, 'sheet.jpg')}`);
  await m.waitForSelector('text=values read', { timeout: 30000 });
  await m.screenshot({ path: `${SP}/12-phone-snap-read.png` });
  log('phone snap:', (await m.textContent('.shot')).replace(/\s+/g, ' '));
  await m.goto('http://localhost:3000/');
  await m.waitForSelector('.project-row');
  await m.screenshot({ path: `${SP}/13-phone-home.png` });
  // The guide is not shown twice
  await m.goto(projectUrl + '/snap');
  await m.waitForSelector('button.snap-btn');
  log('guide shown once: ok');

  await p.goto('http://localhost:3000/');
  await p.waitForSelector('.project-row');
  await p.screenshot({ path: `${SP}/01-dashboard.png` });
  console.log('page errors:', errors.length ? errors : 'none');
  console.log('EMAIL=' + email);
  await b.close();
})().catch((e) => { console.error('FAILED', e.message); process.exit(1); });
