import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/orv-stories-1203/game');
const output = resolve(process.argv[3] || '.local/orv-stories-1203/proof');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = hash(await readFile(join(build, 'dist/bundle.js')));
const main = await serve(build), clean = await serve(build);
const sessions = [], served = [];
const snap = page => page.evaluate(() => window.simulationTestHooks.snapshot());
const world = async page => (await snap(page)).capabilityRuns?.runs.orv_chungmuro.world;
const knowledge = holder => holder.state['n.knowledge'].records;
const mainLife = save => ({world: save.expansion.actors.player.worldId, where: save['current location'],
    inventory: save.inventories.person.main_character, sources: save.expansion.actors.player.sources});
const panel = page => page.locator('#capability_runs_view');
const press = (page, id) => panel(page).locator('[data-capability-action="' + id + '"]').click();
const card = page => panel(page).locator('.action-legibility').innerText();

async function start(server) {
    const session = new Session({url: server.url + '?test_hooks=1', wall: new Date(2026, 11, 3, 9).getTime(), seed: 43,
        opTimeout: 30000, hooks: {beforeOpen: context => context.on('response', response => {
            if (new URL(response.url()).pathname === '/dist/bundle.js') served.push(response.body().then(hash));
        })}});
    sessions.push(session);
    await session.start();
    await session.open();
    session.page.on('dialog', dialog => dialog.accept());
    return session.page;
}
async function openRun(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks && (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility === 'hidden'), null, {polling: 100});
    await page.evaluate(() => window.simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
    if (!await panel(page).isVisible()) {
        await openPanel(page, 'capability-runs');
        if (!await panel(page).isVisible()) await page.locator('#capability_runs_open').click();
    }
    await panel(page).locator('[data-capability-run="orv_chungmuro"]').click();
}
async function saveReload(page, state) {
    await page.locator('#save_button').click();
    await page.reload({waitUntil: 'domcontentloaded'});
    await openRun(page);
    assert.deepEqual(await world(page), state);
}
async function copySave(from, to, state) {
    const download = from.waitForEvent('download');
    await from.locator('#save_to_file_button').click();
    const buffer = await readFile(await (await download).path());
    assert.match(buffer.toString(), /^YAIR-UTF8-1:/);
    const loaded = to.waitForEvent('domcontentloaded');
    await to.locator('#saved_file_input').setInputFiles({name: 'chungmuro.txt', mimeType: 'text/plain', buffer});
    await loaded;
    await openRun(to);
    assert.deepEqual(await world(to), state);
}
async function layout(page, textSize) {
    await page.setViewportSize({width: 1536, height: 864});
    await page.locator('[data-text-size-preset="' + textSize + '"]').evaluate(preset => preset.click());
    const metrics = await panel(page).locator('.action-legibility').evaluate(node => ({
        font: Number.parseFloat(getComputedStyle(node).fontSize), horizontalOverflow: node.scrollWidth > node.clientWidth + 1,
    }));
    assert.deepEqual(metrics, {font: textSize, horizontalOverflow: false});
    return {width: 1536, height: 864, ...metrics};
}
try {
    const first = await start(main), original = mainLife(await snap(first));
    assert.equal(original.world, 'base.frontier');
    await openRun(first);
    assert.equal(await world(first), undefined);
    await press(first, 'begin');
    assert.match(await card(first), /21,000.*only you and Yoo Joonghyuk/s);
    assert.doesNotMatch(await card(first), /prophets|Heewon.*future/i);
    await press(first, 'upgrade');
    assert.match(await card(first), /16,000/);
    await press(first, 'buy');
    assert.match(await card(first), /Coins\s+1,000[\s\S]*Recovery potions you carry\s+10/);
    assert.doesNotMatch(await card(first), /Commands left today/);
    const purchased = await world(first);
    assert.equal(purchased.holders.bihyung.quantities['stock:orv-coin'], 20000);
    assert.equal(purchased.holders.bihyung.quantities['stock:orv-potion'], 0);
    assert.equal(purchased.holders.contract.properties.orv_contract_owner, 'dokja');
    assert.equal(purchased.holders.contract.properties.orv_signed, false);
    await saveReload(first, purchased);
    const other = await start(clean);
    await copySave(first, other, purchased);
    await press(other, 'sign');
    assert.match(await card(other), /Commands left today\s+10 of 10/);
    const agreement = (await world(other)).holders.contract.properties;
    assert.equal(agreement.orv_contract_counterparty, 'defense-master');
    assert.equal(agreement.orv_contract_subject, 'pildu');
    await press(other, 'send-aid');
    assert.match(await card(other), /Gong Pildu’s magic\s+Recovered/);
    await press(other, 'order');
    assert.match(await card(other), /Commands left today\s+9 of 10[\s\S]*Your party\s+Clear of Gong Pildu’s turrets/);
    await other.screenshot({path: join(output, 'paid-intervention.png')});
    await press(other, 'approach');
    assert.doesNotMatch(await card(other), /prophets/);
    await press(other, 'listen');
    assert.match(await card(other), /only you and Yoo Joonghyuk[\s\S]*the prophets sold them the location/);
    const lobby = await world(other);
    assert.equal(lobby.holders.theatre.properties.orv_only_two, false);
    assert.equal(knowledge(lobby.holders.dokja)['orv:remembered-theatre'].believed.value, true);
    assert.equal(knowledge(lobby.holders.dokja)['orv:paid-theatre-tip'].source.by, 'prophet-customer');
    assert.equal(knowledge(lobby.holders['prophet-customer'])['orv:paid-theatre-tip'].source.by, 'prophets');
    assert.deepEqual(knowledge(lobby.holders.heewon), {});
    await press(other, 'later');
    const decision = await world(other);
    await copySave(other, first, decision);
    await press(first, 'stay-quiet');
    assert.match(await card(first), /Heewon leaves with her question still open/);
    assert.deepEqual(knowledge((await world(first)).holders.heewon), {});
    await saveReload(first, await world(first));
    const layouts = [await layout(other, 14), await layout(other, 21)];
    await press(other, 'tell-heewon');
    assert.match(await card(other), /What you told Heewon\s+You know part of the future/);
    await panel(other).locator('.action-legibility__notice').scrollIntoViewIfNeeded();
    await other.screenshot({path: join(output, 'heewon-1536-21.png')});
    const told = await world(other), listener = knowledge(told.holders.heewon);
    assert.deepEqual(Object.keys(listener).sort(), ['orv:heewon-absent', 'orv:partial-foresight']);
    assert.deepEqual(Object.values(listener).map(record => record.source.by), ['dokja', 'dokja']);
    const wallet = told.holders.dokja.quantities;
    assert.equal(wallet['stock:orv-coin'], 1000);
    assert.equal(wallet['stock:orv-potion'], 9);
    assert.equal(wallet['stock:orv-command'], 9);
    assert.equal(told.holders.pildu.properties.orv_party_clear, true);
    assert.equal(told.holders.pildu.properties.orv_magic_restored, true);
    await saveReload(other, told);
    await copySave(other, first, told);
    assert.match(await card(first), /What you told Heewon[\s\S]*account of hers/);
    assert.deepEqual(mainLife(await snap(first)), original);
    assert.doesNotMatch(await first.locator('#message_box_div').textContent(), /Gong Pildu|the prophets|Heewon/);
    assert.deepEqual([...new Set(await Promise.all(served))], [bundle]);
    const pageErrors = sessions.flatMap(session => session.errors.filter(error => error.kind === 'pageerror'));
    assert.deepEqual(pageErrors, []);
    const proof = {bundle, entry: 'Fresh Village → Capability runs → Omniscient Reader · Familiar tracks',
        intervention: {paid: 20000, wallet, agreement, gongPilduRecovered: true, partyClear: true},
        remembered: {expectedTwoReaders: true, contemporaneousOutsiders: true, overheardFrom: 'prophet-customer'},
        recipient: {told: listener, stayedQuiet: {heewonRecords: 0}}, layouts, mainLifeUnchanged: true,
        persisted: 'Save, reload, Export and literal file Import at purchase and after disclosure, with alternate silence reloaded', pageErrors};
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('Paid intervention, divergent theatre account, both recipient choices, and literal save round-trips passed.');
} catch (error) {
    for (const [index, session] of sessions.entries()) {
        await session.page.screenshot({path: join(output, 'failure-' + index + '.png')}).catch(() => undefined);
        const boot = await session.page.evaluate(() => ({
            hooks: !!window.simulationTestHooks,
            loading: document.getElementById('loading_screen')?.style.visibility,
            loadingText: document.getElementById('loading_screen')?.innerText,
            play: document.getElementById('loading_screen_play_button')?.checkVisibility(),
        })).catch(() => undefined);
        console.error({index, boot, errors: session.errors});
    }
    throw error;
} finally {
    for (const session of sessions) await session.close();
    await main.close();
    await clean.close();
}
