// SM3 proof capture. Run after `npm run build`: node scripts/capture_shared_credit.mjs <out-dir>
// Normal entry (PLAY) at a fresh origin per viewport. The fixture is the generated field/party state used by
// scripts/party_browser.cjs with a level-3 hero. Lio is asked and the road rival is begun with the page's own
// controls, then the braced contest runs and the Reports line is read when it settles.
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {launchChrome, serve, ROOT} from './perf/lib.mjs';
import {checkPersistence} from './capture_persistence.mjs';
import {joinField, fieldCommand, wood} from './field_fixtures.mjs';

const out = process.argv[2] ?? 'docs/representations/evidence/sm2-sm3-rewards-2026-11-29/sm3';
mkdirSync(out, {recursive: true});
const runs = [], browser = await launchChrome();
for (const [width, height] of [[1366, 768], [1920, 1080]]) {
    const server = await serve(ROOT);
    const context = await browser.newContext({viewport: {width, height}}), page = await context.newPage();
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(server.url, {waitUntil: 'load'});
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForFunction(() => typeof window.saveProgress === 'function' && !!localStorage.getItem('save data'), null, {polling: 250});
    const joined = joinField(), met = fieldCommand(joined, 'party.meet');
    await page.evaluate(({expansion, money, wood}) => {
        const s = JSON.parse(localStorage.getItem('save data'));
        s.expansion = expansion; s.character.money = money;
        s.inventories.person.main_character[wood] = {count: 20};
        s.levels.person.main_character.total_xp = 100; s.character.xp.total_xp = 100;
        localStorage.setItem('save data', JSON.stringify(s));
    }, {expansion: met.state, money: met.external.money, wood});
    await page.reload({waitUntil: 'load'});
    await page.getByText('PLAY', {exact: true}).click({noWaitAfter: true});
    await page.waitForTimeout(2500);
    const level = await page.evaluate(() => document.body.innerText.match(/Lv (\d+)/)?.[1]);
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('save data')));
    const panel = async id => {
        if (!await page.locator("#" + id).isVisible()) {
            await page.getByText("Notebook", {exact: true}).filter({visible: true}).first().click();
            await page.locator("[data-notebook-view=\"people\"]").first().click();
        }
        await page.locator('#' + id).evaluate(n => { n.open = true; });
    };
    const click = async (id, kind = 'party') => {
        await panel(kind === 'party' ? 'party_panel' : 'frontier_campaign_panel');
        const b = page.locator(`[data-${kind}="${id}"]`);
        await b.evaluate(n => { for (let p = n.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; });
        await b.click();
    };
    await page.screenshot({path: '.local/l2/sm3-start.png'});
    await click('ask');
    await click('rival.begin', 'campaign');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('save data')).expansion.simulation.pursuits['frontier.road_rival'].status === 'waiting', null, {polling: 500});
    const before = await save();
    await click('start');
    await page.waitForFunction(() => !JSON.parse(localStorage.getItem('save data')).expansion.simulation.sessions.player, null, {timeout: 180000, polling: 500});
    await page.mouse.move(700, 700);
    await page.waitForTimeout(800);
    const after = await save();
    const result = after.expansion.actors.player.facts['party.lastResult'];
    const line = await page.locator('text=/^Shared credit for Mara/').first().innerText();
    await page.screenshot({path: join(out, `shared-credit-${width}.png`)});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const persistence = await checkPersistence(page, s => ({lio: s.expansion.actors.partyPartner?.facts['party.xp'] ?? null, xp: Math.round(s.levels.person.main_character.total_xp * 100) / 100}));
    runs.push({viewport: {width, height}, level, result, persistence, line, lioXp: after.expansion.actors.partyPartner?.facts['party.xp'] ?? null,
        xpBefore: before.levels.person.main_character.total_xp, xpAfter: after.levels.person.main_character.total_xp, overflow, errors});
    await context.close();
    await server.close();
}
await Promise.race([browser.close(), new Promise(r => setTimeout(r, 3000))]);
const bundleSha256 = createHash('sha256').update(readFileSync(join(ROOT, 'dist/bundle.js'))).digest('hex');
writeFileSync(join(out, 'proof.json'), JSON.stringify({item: 'sm3', life: 'Village', entry: '/', bundleSha256, runs}, null, 2));
console.log(JSON.stringify(runs, null, 1));
process.exit(0);
