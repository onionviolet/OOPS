// Rebuilt desktop proof using the earned Klein checkpoint and the restored cast.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {Game_Time} from '../src/game_time.js';
import {encodeSaveFile} from '../src/save_files.js';
import {wageStartEffects, wageView, WAGE_PAID_FACT, WAGE_START_NOTE, WAGE_WEEK} from '../src/book_world_lotm_wage.js';
import {LOTM_RENT_ID} from '../src/book_world_lotm_duties.js';
import {LOTM_RENT_RECEIPT} from '../src/lotm_office_day.js';

const build = resolve(process.argv[2] || '.local/klein-away-2026-12-03/game');
const output = resolve(process.argv[3] || '.local/klein-away-2026-12-03/replay');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const input = await readFile('scripts/save_gate_fixtures/klein-ch129.save.txt');
const inputSha256 = hash(input);
assert.equal(inputSha256, 'ebd217413f215f9413845932c942a15ba9140ec1d5f93a191f0b97fc34e4d3c0');
const bundleSha256 = hash(await readFile(join(build, 'dist/bundle.js')));
const officeId = 'lotm.place.cast-0785d86b800a41be64ed';
const lessonId = 'lotm.be.lesson.chart';
const lessonNote = `divination.${lessonId}`;
const hour = 60 * 60000;
const wall = new Date(2026, 11, 3, 8).getTime();

// Keep the earned contract, advance, home, purse and story receipts. The setup
// places Klein at Blackthorn four hours before the next existing rent boundary
// and aligns the new weekly wage with that boundary. Preserve each running
// world check's remaining delay when composing the later start minute.
const fixture = JSON.parse(input);
const st = fixture.expansion;
const payday = (Math.floor(st.clock / WAGE_WEEK) + 1) * WAGE_WEEK;
const setupMinutes = payday - 240 - st.clock;
const nativeClock = new Game_Time(fixture['current time']);
nativeClock.goUp(setupMinutes);
fixture['current time'] = JSON.parse(JSON.stringify(nativeClock));
st.clock += setupMinutes;
for (const checks of [st.simulation.checks, st.simulation.controllers]) {
    for (const check of Object.values(checks)) check.due += setupMinutes;
}
fixture['current location'] = st.simulation.people.player.location = officeId;
const [wageStart] = wageStartEffects(st);
st.simulation.knowledge.player[WAGE_START_NOTE] = {
    stage: wageStart.stage, value: wageStart.value, at: payday - WAGE_WEEK, cause: 'book.lotm.wage',
    basis: wageStart.basis
};
fixture.returnDigest = {schema: 1, seenAt: st.clock};
delete fixture.awayBank;

const server = await serve(build);
const cleanServer = await serve(build);
const sessions = [];
const servedHashes = [];
async function start(clock, url = server.url, storageState) {
    const session = new Session({url: url + '?test_hooks=1', seed: 31, wall: clock, opTimeout: 45000,
        hooks: {beforeOpen: context => context.on('response', response => {
            if (new URL(response.url()).pathname === '/dist/bundle.js') servedHashes.push(response.body().then(hash));
        })}});
    sessions.push(session);
    await session.start();
    await session.open(null, {storageState});
    return session;
}
async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks &&
        (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
            document.getElementById('loading_screen')?.style.visibility === 'hidden'), null, {timeout: 60000});
    await page.evaluate(() => window.simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
    await page.waitForFunction(() => document.getElementById('loading_screen')?.style.visibility === 'hidden');
}
async function importFile(page, bytes) {
    const loaded = page.waitForEvent('domcontentloaded', {timeout: 90000});
    await page.locator('#saved_file_input').setInputFiles({name: 'klein.txt', mimeType: 'text/plain', buffer: Buffer.from(bytes)});
    try {await loaded;}
    catch (error) {
        const reports = await page.locator('#message_box_div').textContent();
        throw new Error(reports?.match(/Import rejected[^\n]*/)?.[0].slice(0, 400) || 'Import did not reload the game.', {cause:error});
    }
    await ready(page);
}
async function observe(page) {
    const save = await page.evaluate(() => window.simulationTestHooks.snapshot());
    const state = save.expansion;
    const player = state.actors.player;
    const notes = state.simulation.knowledge.player;
    return {
        clock: state.clock, at: save['current location'], banked: save.awayBank?.bankedMinutes ?? 0,
        running: state.simulation.jobs.some(job => job.actorId === 'player' && job.commandId === lessonId),
        lessonAt: notes[lessonNote]?.at ?? null,
        lesson: notes[lessonNote]?.value ?? null,
        chart: notes['book.lotm.div.method.chart']?.stage ?? null,
        wageOwed: wageView(state)?.net ?? 0,
        wagePaid: player.facts[WAGE_PAID_FACT] ?? 0,
        payReceipt: notes['book.lotm.wage.week1']?.value ?? null,
        rent: notes[LOTM_RENT_RECEIPT]?.value ?? null,
        rentClosed: save.duties.closed[LOTM_RENT_ID],
        purse: save.character.money
    };
}
async function showOffice(page) {
    await openPanel(page, 'lotm');
    await page.getByRole('tab', {name: 'Work & merit', exact: true}).click();
    const office = page.locator('[data-lotm-office-day]');
    await office.waitFor({state: 'visible'});
    return office;
}
async function showReports(page) {
    const digest = page.locator('#return_digest');
    const toggle = page.getByRole('button', {name: 'Reports', exact: true});
    if (!await digest.isVisible() && await toggle.isVisible()) await toggle.click();
    return digest;
}
async function spendHour(page, balance) {
    await page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
    await page.locator('#away_bank_spend').click();
    await page.waitForFunction(previous => {
        const bank = window.simulationTestHooks.project('awayBank');
        return !bank.busy && (bank.bankedMinutes < previous || bank.lastSpend.startsWith('Stopped'));
    }, balance, {timeout: 180000});
    const bank = await page.evaluate(() => window.simulationTestHooks.project('awayBank'));
    assert.equal(bank.bankedMinutes, balance - 60, bank.lastSpend);
}
async function exportFile(page) {
    const downloading = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const download = await downloading;
    const bytes = await readFile(await download.path());
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    return bytes;
}
async function reload(page) {
    await page.locator('#save_button').click();
    await page.reload({waitUntil: 'domcontentloaded'});
    await ready(page);
}
async function setTextSize(page, px) {
    const matches = () => page.locator('#return_digest').evaluate((node, size) => getComputedStyle(node).fontSize === size + 'px', px);
    if (await matches()) return;
    await page.locator(`[data-text-size-preset="${px}"]`).evaluate(preset => preset.click());
    await page.waitForFunction(size => getComputedStyle(document.getElementById('return_digest')).fontSize === size + 'px',
        px, {timeout: 15000});
}

try {
    const first = await start(wall);
    console.log('Opened the game on a fresh origin.');
    first.page.on('dialog', dialog => dialog.accept());
    await importFile(first.page, encodeSaveFile(JSON.stringify(fixture)));
    console.log('Imported the composed office checkpoint.');
    assert.equal(await first.page.evaluate(() => window.simulationTestHooks.clock()), payday - 240);
    const office = await showOffice(first.page);
    assert.match(await office.innerText(), /Next pay in 4 h/);
    assert.match(await office.innerText(), /Rent: 12 soli 3 pence a week · due in 4 h/);
    const practice = office.locator(`[data-lotm-office-practice-link="${lessonId}"]`);
    const quote = await practice.locator('..').innerText();
    assert.match(quote, /Learn chart divination from Old Neil/);
    assert.match(quote, /45 min/);
    await practice.click();
    await first.page.locator(`[data-lotm="${lessonId}"]`).click();
    const starting = await observe(first.page);
    assert.equal(starting.running, true);
    assert.equal(starting.lesson, null);
    assert.equal(starting.chart, null);
    assert.equal(starting.wageOwed, 0);
    await first.page.locator('#save_button').click();
    const profile = await first.context.storageState();
    const saved = profile.origins.flatMap(origin => origin.localStorage).find(item => item.name === 'save data');
    assert.ok(saved);
    await first.close();
    console.log('Saved the running 45-minute lesson at Blackthorn.');

    const returned = await start(wall + 8 * hour, server.url, profile);
    const page = returned.page;
    page.on('dialog', dialog => dialog.accept());
    const onOpen = await observe(page);
    assert.deepEqual(onOpen, {...starting, banked: 480}, 'Wall time only fills the bank');
    const digest = await showReports(page);
    await digest.waitFor({state: 'visible'});
    assert.match(await digest.innerText(), /You were away 8 h/);
    await page.screenshot({path: join(output, 'banked-return.png')});
    const bank = await page.evaluate(() => window.simulationTestHooks.project('awayBank'));
    assert.equal(bank.writable, true);
    assert.equal(await page.locator('#away_bank_spend').isEnabled(), true);
    console.log('Reports offers the full eight-hour balance before the first live tick.');

    for (let h = 0; h < 8; h++) {
        await spendHour(page, 480 - h * 60);
        console.log(`Played banked hour ${h + 1} of 8.`);
        if (h === 1) {
            const early = await observe(page);
            assert.equal(early.clock, starting.clock + 120);
            assert.equal(early.banked, 360);
            assert.equal(early.lessonAt, starting.clock + 45);
            assert.equal(early.chart, 'understood');
            assert.equal(early.wageOwed, 0);
            assert.equal(early.purse, starting.purse);
            await writeFile(join(output, 'early.json'), JSON.stringify(early, null, 2) + '\n');
        }
    }
    const full = await observe(page);
    assert.equal(full.clock, starting.clock + 480);
    assert.equal(full.banked, 0);
    assert.equal(full.running, false);
    assert.equal(full.lessonAt, starting.clock + 45);
    assert.equal(full.chart, 'understood');
    assert.equal(full.wageOwed, 360);
    assert.equal(full.wagePaid, 0);
    assert.equal(full.rentClosed, starting.rentClosed + 1);
    assert.equal(full.purse, starting.purse - 147);
    assert.match(full.rent, /Rent paid: 12 soli 3 pence/);
    assert.equal(await page.locator('#away_bank_spend').isVisible(), false);
    const fullReport = await digest.innerText();
    assert.match(fullReport, /Old Neil taught you event charts/);
    assert.match(fullReport, /Rent and dues paid: 12 soli 3 pence/);
    assert.match(fullReport, /1 pound 10 soli ready for you\. Collect your pay under Work & merit/);
    console.log('The full digest shows the learned chart, the settled rent and the wage due.');

    const captures = [];
    for (const [width, height, px] of [[1920, 1080, 14], [1536, 864, 14], [1536, 864, 21]]) {
        await page.setViewportSize({width, height});
        await setTextSize(page, px);
        await digest.scrollIntoViewIfNeeded();
        await digest.evaluate(node => {node.scrollTop = 0;});
        assert.equal((await returned.uiCheck()).pageOverflow, 0);
        assert.equal(await digest.evaluate(node => {
            const rent = node.querySelector('.return-digest-money');
            return rent.getBoundingClientRect().bottom <= node.getBoundingClientRect().bottom;
        }), true, 'Rent is visible before scrolling the return digest');
        const name = `return-${width}-${px}.png`;
        await page.screenshot({path: join(output, name)});
        captures.push({name, width, height, fontPx: px});
    }
    await page.setViewportSize({width: 1920, height: 1080});
    await setTextSize(page, 14);

    await reload(page);
    assert.deepEqual(await observe(page), full);
    const restoredReport = await showReports(page);
    assert.match(await restoredReport.innerText(), /Old Neil taught you event charts/);
    assert.match(await restoredReport.innerText(), /1 pound 10 soli ready for you/);
    const fresh = await start(wall + 8 * hour, cleanServer.url);
    fresh.page.on('dialog', dialog => dialog.accept());
    await importFile(fresh.page, await exportFile(page));
    assert.deepEqual(await observe(fresh.page), full);

    const action = (await showOffice(fresh.page)).getByRole('button', {name: /Collect your pay · 1 pound 10 soli/});
    await action.click();
    const collected = await observe(fresh.page);
    assert.equal(collected.purse, full.purse + 360);
    assert.equal(collected.wageOwed, 0);
    assert.equal(collected.wagePaid, 1);
    assert.equal(collected.rentClosed, full.rentClosed);
    assert.match(collected.payReceipt, /Mrs. Orianna paid you 1 pound 10 soli for week 1/);
    assert.equal(await action.count(), 0);
    await reload(fresh.page);
    assert.deepEqual(await observe(fresh.page), collected);
    await importFile(page, await exportFile(fresh.page));
    assert.deepEqual(await observe(page), collected);
    assert.equal(await (await showOffice(page)).getByRole('button', {name: /Collect your pay/}).count(), 0);
    await page.screenshot({path: join(output, 'collected-after-import.png')});
    const collectedReport = await showReports(page);
    assert.match(await collectedReport.innerText(), /Mrs. Orianna paid you 1 pound 10 soli for week 1/);
    assert.doesNotMatch(await collectedReport.innerText(), /ready for you/);

    const errors = sessions.flatMap(session => session.errors.filter(error => error.kind === 'pageerror'));
    assert.deepEqual(errors, []);
    assert.deepEqual([...new Set(await Promise.all(servedHashes))], [bundleSha256]);
    const early = JSON.parse(await readFile(join(output, 'early.json')));
    const ownResult = await collectedReport.locator('[data-digest-group="you"]').innerText();
    const proof = {bundleSha256, inputSha256, checkpointSha256: hash(saved.value), quote, setupMinutes, starting, onOpen, early, full,
        report: {lesson: full.lesson, rent: full.rent, collection: fullReport.split('\n').find(line => line.includes('ready for you')), ownResult},
        collected, captures, persistence: 'Save, reload, Export, import on sibling origin, then collect once and repeat persistence', pageErrors: errors};
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('Klein learned the chart method, paid one rent and collected one wage after persistence.');
} catch (error) {
    const latest = sessions.at(-1);
    console.error(latest?.errors.filter(entry => entry.kind === 'pageerror'));
    await latest?.page?.screenshot({path: join(output, 'failed.png'), timeout: 5000}).catch(() => {});
    throw error;
} finally {
    await Promise.allSettled(sessions.map(session => session.close()));
    await Promise.all([server.close(), cleanServer.close()]);
}
