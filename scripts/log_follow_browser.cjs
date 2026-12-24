// Reports log following through box-size changes, on a fresh localhost origin at 1920x1080.
// Run after npm run build with the repo served on YAIRPG_PROOF_URL. Exits 1 on any failure.
const fs = require('node:fs');
const path = require('node:path');
const {launchChrome, withTestHooks} = require('./ui_helpers.cjs');
const output = process.env.YAIRPG_PROOF_DIR || '/tmp/yairpg-log-follow-proof';
const url = withTestHooks(process.env.YAIRPG_PROOF_URL || 'http://127.0.0.1:18777/');
const full = {width: 1920, height: 1080}, small = {width: 1600, height: 820};
fs.mkdirSync(output, {recursive: true});
(async () => {
 const browser = await launchChrome(), errors = [];
 let failed = 0;
 const line = (name, ok, extra = '') => {if(!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`);};
 try {
  const open = async fixture => {
   const context = await browser.newContext({viewport: full});
   if(fixture) await context.addInitScript(d => {if(!localStorage.getItem('save data')) localStorage.setItem('save data', d);}, fixture);
   const page = await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror', e => errors.push(e.stack));
   await page.goto(url);await page.waitForTimeout(300);
   await page.getByText('PLAY', {exact: true}).click();await page.waitForTimeout(1500);
   return {page, context};
  };
  const log = page => page.evaluate(() => {const m = document.getElementById('message_box_div');
   return {gap: Math.round(m.scrollHeight - m.scrollTop - m.clientHeight), top: Math.round(m.scrollTop), box: m.clientHeight, chip: m.querySelector('.log-unread-anchor:not([hidden])')?.textContent || ''};});
  const show = s => JSON.stringify(s);
  // The line being read: mark the first one whole inside the box, then ask where it sits now.
  const mark = page => page.evaluate(() => {const m = document.getElementById('message_box_div'), top = m.getBoundingClientRect().top;
   const row = [...m.children].find(c => c.getBoundingClientRect().top >= top);row.dataset.reading = '';return Math.round(row.getBoundingClientRect().top - top);});
  const marked = page => page.evaluate(() => {const m = document.getElementById('message_box_div'), row = m.querySelector('[data-reading]');
   return row ? Math.round(row.getBoundingClientRect().top - m.getBoundingClientRect().top) : null;});
  const press = async (page, text) => {await page.getByText(text, {exact: false}).filter({visible: true}).first().click();await page.waitForTimeout(700);};
  const talk = async (page, weapon) => {
   await page.locator('[data-nearby-verb="talk:villageElder"]').filter({visible: true}).first().click();await page.waitForTimeout(700);
   for(const text of ['Hello?', 'My head hurts', 'Great... Thank you', 'But I want to leave', 'About the spare weapon', weapon, 'Back to Village']) await press(page, text);
  };
  const enter = async page => {await page.getByRole('button', {name: 'Enter'}).filter({visible: true}).first().click();await page.waitForTimeout(1500);};
  // Fight until the log is several boxes long, so there is somewhere to scroll up to.
  const fill = async page => page.waitForFunction(() => {const m = document.getElementById('message_box_div');return m.scrollHeight > m.clientHeight * 1.8;}, null, {timeout: 90000});
  const scrollUp = async page => {await page.locator('#message_box_div').hover();await page.mouse.wheel(0, -500);await page.waitForTimeout(600);};
  const resizes = async (page, label, check) => {
   await page.setViewportSize(small);await page.waitForTimeout(600);await check(`${label}: window shrunk`);
   await page.setViewportSize(full);await page.waitForTimeout(600);await check(`${label}: window restored`);
  };

  // 1. Following through Withdraw and window resizes.
  let {page, context} = await open();
  await talk(page, 'I would like a sword');
  await press(page, 'Cheap iron sword');await press(page, 'Equip · weapon');
  await enter(page);await fill(page);
  let before = await log(page);
  line('following during the fight', before.gap < 24, show(before));
  await press(page, 'Withdraw to Village');await page.waitForTimeout(2500);
  let after = await log(page);
  line('following after Withdraw', after.gap < 24 && after.box !== before.box, show(after));
  await page.screenshot({path: path.join(output, '1-withdraw.png')});
  await resizes(page, 'following', async name => {const s = await log(page);line(name, s.gap < 24, show(s));});

  // 2. Scrolled up: the same size changes leave the reader where they were.
  await scrollUp(page);
  const held = await log(page), at = await mark(page);
  line('scrolled up to read', held.gap > 100, show(held));
  const stayed = async (name, chip) => {const s = await log(page), now = await marked(page);
   line(name, now !== null && Math.abs(now - at) <= 4 && s.gap >= 24 && (!chip || /new/.test(s.chip)), `line at ${at} -> ${now} ${show(s)}`);};
  await resizes(page, 'reading', name => stayed(name));
  await enter(page);
  await stayed('reading: entering the fight', true);
  await press(page, 'Withdraw to Village');await page.waitForTimeout(2500);
  await stayed('reading: Withdraw keeps the place and the chip', true);
  let s;
  await page.screenshot({path: path.join(output, '2-reading.png')});
  await page.locator('.log-unread-anchor button').click();await page.waitForTimeout(500);
  s = await log(page);
  line('the N new chip still jumps to the newest line', s.gap < 24 && !s.chip, show(s));

  // 3. Reload.
  await page.evaluate(() => window.saveProgress());
  await page.reload();await page.waitForTimeout(300);await page.getByText('PLAY', {exact: true}).click();await page.waitForTimeout(3000);
  s = await log(page);
  line('reload opens on the newest line', s.gap < 24, show(s));
  await page.screenshot({path: path.join(output, '3-reload.png')});

  // 4. Batched updates: a mid-fight save, nine hours away, one hour of banked time played.
  await enter(page);await page.waitForTimeout(4000);
  await page.evaluate(() => window.saveProgress());
  const stored = await page.evaluate(() => localStorage.getItem('save data'));
  await context.close();
  const away = JSON.parse(stored), z = n => String(n).padStart(2, '0'), d = new Date(Date.now() - 9 * 3600000);
  away.saved_at = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}_${z(d.getMinutes())}_${z(d.getSeconds())}`;
  ({page, context} = await open(JSON.stringify(away)));
  s = await log(page);
  line('return opens on the newest line', s.gap < 24, show(s));
  await page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
  await page.locator('#away_bank_spend').click();await page.waitForTimeout(8000);
  s = await log(page);
  line('following after a batched hour of banked time', s.gap < 24, show(s));
  await page.screenshot({path: path.join(output, '4-batched.png')});
  await scrollUp(page);
  const reading = await log(page);
  await page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
  await page.locator('#away_bank_spend').click();await page.waitForTimeout(8000);
  s = await log(page);
  // Old lines of a full category are dropped as new ones land, so the offset may move; the reader must not be pulled down.
  line('reading: a batched hour does not pull the reader down', reading.gap >= 24 && s.gap >= 24, `${show(reading)} -> ${show(s)}`);
  await context.close();

  // 5. Knockout: an unarmed fight run to the end.
  ({page, context} = await open());
  await talk(page, 'I think I prefer fighting with no weapon');
  await enter(page);
  await page.waitForFunction(() => document.getElementById('message_box_div').textContent.includes('lost consciousness'), null, {timeout: 300000});
  await page.waitForTimeout(3000);
  s = await log(page);
  line('following after a knockout', s.gap < 24, show(s));
  await page.screenshot({path: path.join(output, '5-knockout.png')});
  await context.close();
  line('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
 } finally {await browser.close();}
 process.exitCode = failed ? 1 : 0;
})();
