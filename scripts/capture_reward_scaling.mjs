// SM2 proof capture. Run after `npm run build`: node scripts/capture_reward_scaling.mjs <out-dir>
// Normal entry (PLAY) at a fresh origin per viewport. The fixture raises the hero to level 5 and opens the Infested field,
// then the field fight runs by itself and the capture waits for the reward line in Reports.
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launchChrome, serve, ROOT} from './perf/lib.mjs';
import {checkPersistence} from './capture_persistence.mjs';

const out = process.argv[2] ?? 'docs/representations/evidence/sm2-sm3-rewards-2026-11-29/sm2';
mkdirSync(out, {recursive: true});
const runs = [], browser = await launchChrome();
for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    const server = await serve(ROOT);
    const context = await browser.newContext({viewport: {width, height}}), page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(server.url, {waitUntil: 'load'});
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForFunction(() => typeof window.saveProgress === 'function' && !!localStorage.getItem('save data'), null, {polling: 250});
    await page.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('save data'));
        s.levels.person.main_character.total_xp = 200; s.character.xp.total_xp = 200;
        s.locations['Infested field'] = {is_unlocked: true};
        localStorage.setItem('save data', JSON.stringify(s));
    });
    await page.reload({waitUntil: 'load'});
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForTimeout(2500);
    const level = await page.evaluate(() => document.body.innerText.match(/Lv (\d+)/)?.[1]);
    await page.getByText('Enter', {exact: true}).first().click();
    await page.mouse.move(700, 600);
    await page.waitForTimeout(1500);
    const lines = () => page.evaluate(() => [...document.body.innerText.matchAll(/[A-Z][\w ]*: [\d.]+ XP instead of [\d.]+ \(\d+%\) because [^.]*\./g)].map(m => m[0]));
    let found = [];
    for (let i = 0; i < 100 && !found.length; i++) { await page.waitForTimeout(500); found = await lines(); }
    await page.screenshot({path: join(out, `reward-line-${width}.png`)});
    for (let i = 0; i < 60 && found.length < 3; i++) { await page.waitForTimeout(500); found = await lines(); }
    await page.screenshot({path: join(out, `reward-repeat-${width}.png`)});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await page.getByText('Withdraw to Village', {exact: false}).first().click();
    await page.waitForTimeout(1500);
    const persistence = await checkPersistence(page, s => s.reward_familiarity ?? null);
    runs.push({viewport: {width, height}, level, lines: [...new Set(found)], overflow, persistence, errors});
    await context.close();
    await server.close();
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 3000))]);
const bundleSha256 = createHash('sha256').update(readFileSync(join(ROOT, 'dist/bundle.js'))).digest('hex');
writeFileSync(join(out, 'proof.json'), JSON.stringify({item: 'sm2', life: 'Village', entry: '/', bundleSha256, runs}, null, 2));
console.log(JSON.stringify(runs, null, 1));
process.exit(0);
