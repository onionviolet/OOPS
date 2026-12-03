import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/lotm-concepts-1203/game');
const output = resolve(process.argv[3] || '.local/lotm-concepts-1203/proof');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = hash(await readFile(join(build, 'dist/bundle.js')));
const home = await serve(build), clean = await serve(build);
const sessions = [], served = [];
const snapshot = page => page.evaluate(() => window.simulationTestHooks.snapshot());
const state = async page => (await snapshot(page)).capabilityRuns?.runs.lotm_utopia.world;
const life = save => ({world: save.expansion.actors.player.worldId, place: save['current location'],
    inventory: save.inventories.person.main_character, sources: save.expansion.actors.player.sources});
const panel = page => page.locator('#capability_runs_view');
const press = (page, id) => panel(page).locator('[data-capability-action="' + id + '"]').click();
const card = page => panel(page).locator('.action-legibility').innerText();

async function start(origin) {
    const session = new Session({url: origin.url + '?test_hooks=1', wall: new Date(2026, 11, 3, 9).getTime(),
        seed: 43, opTimeout: 45000, hooks: {beforeOpen: context => context.on('response', response => {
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
    await panel(page).locator('[data-capability-run="lotm_utopia"]').click();
}
async function roundTrip(from, to, expected) {
    await from.locator('#save_button').click();
    await from.reload({waitUntil: 'domcontentloaded'});
    await openRun(from);
    assert.deepEqual(await state(from), expected);
    const downloading = from.waitForEvent('download');
    await from.locator('#save_to_file_button').click();
    const buffer = await readFile(await (await downloading).path());
    assert.match(buffer.toString(), /^YAIR-UTF8-1:/);
    const loaded = to.waitForEvent('domcontentloaded');
    await to.locator('#saved_file_input').setInputFiles({name: 'utopia.txt', mimeType: 'text/plain', buffer});
    await loaded;
    await openRun(to);
    assert.deepEqual(await state(to), expected);
}
async function layout(page, font) {
    await page.setViewportSize({width: 1536, height: 864});
    await page.locator('[data-text-size-preset="' + font + '"]').evaluate(preset => preset.click());
    const metrics = await panel(page).locator('.action-legibility').evaluate(node => ({
        font: Number.parseFloat(getComputedStyle(node).fontSize), horizontalOverflow: node.scrollWidth > node.clientWidth + 1,
    }));
    assert.deepEqual(metrics, {font, horizontalOverflow: false});
    return {width: 1536, height: 864, ...metrics};
}

try {
    const first = await start(home);
    const original = life(await snapshot(first));
    assert.equal(original.world, 'base.frontier');
    await openRun(first);
    assert.equal(await state(first), undefined);
    await press(first, 'begin');
    assert.match(await card(first), /door leads\s+MI9 quarters/);
    assert.doesNotMatch(await card(first), /stopped|thread falls silent|arrival receipt/i);
    await press(first, 'agree');
    await press(first, 'graft');
    assert.match(await card(first), /door leads\s+Utopia lobby[\s\S]*At the MI9 washroom/);
    const grafted = await state(first);
    assert.equal(grafted.links[0].to, 'utopia-lobby');
    assert.equal(grafted.holders.wendel.place, 'mi9-washroom');
    await first.screenshot({path: join(output, 'grafted.png')});
    await press(first, 'cross');
    await press(first, 'register');
    const working = await state(first);
    assert.equal(working.holders.wendel.place, 'utopia-lobby');
    assert.equal(working.holders.subpoena.place, 'utopia-lobby');
    assert.equal(working.holders['arrival-receipt'].properties.utopia_paper_holder, 'wendel');
    const knowledge = working.holders.wendel.state['n.knowledge'].records;
    assert.equal(knowledge['utopia:arrival-receipt'].source.by, 'biles');
    const other = await start(clean);
    await roundTrip(first, other, working);
    await press(other, 'interruption');
    assert.match(await card(other), /the desk has stopped/);
    assert.match(await card(other), /door leads\s+Utopia lobby/);
    const layouts = [await layout(other, 14), await layout(other, 21)];
    await press(other, 'ask-again');
    assert.match(await card(other), /gets no countersignature/);
    await press(other, 'inspect-receipt');
    assert.match(await card(other), /Countersignature\s+Still missing/);
    await panel(other).locator('.action-legibility__notice').scrollIntoViewIfNeeded();
    await other.screenshot({path: join(output, 'retained-1536-21.png')});
    await press(other, 'lift');
    assert.match(await card(other), /door leads\s+MI9 quarters[\s\S]*In Utopia with his summons/);
    await press(other, 'check-door');
    assert.match(await card(other), /courier\s+Reached the quarters/);
    const finished = await state(other);
    assert.equal(finished.links[0].id, grafted.links[0].id);
    assert.equal(finished.links[0].to, 'mi9-quarters');
    assert.equal(finished.holders.courier.place, 'mi9-quarters');
    assert.equal(finished.holders.wendel.place, working.holders.wendel.place);
    assert.equal(finished.holders.biles.place, working.holders.biles.place);
    assert.equal(finished.holders.klein.place, working.holders.klein.place);
    assert.deepEqual(finished.holders['arrival-receipt'], working.holders['arrival-receipt']);
    assert.deepEqual(finished.holders.wendel.state['n.knowledge'].records, knowledge);
    assert.deepEqual(finished.laws.map(law => law.id), ['castle-reach']);
    await roundTrip(other, first, finished);
    assert.match(await card(first), /the desk has stopped[\s\S]*Still missing/);
    assert.deepEqual(life(await snapshot(first)), original);
    assert.doesNotMatch(await first.locator('#message_box_div').textContent(), /Wendel|Utopia|Biles/);
    assert.deepEqual([...new Set(await Promise.all(served))], [bundle]);
    const pageErrors = sessions.flatMap(session => session.errors.filter(error => error.kind === 'pageerror'));
    assert.deepEqual(pageErrors, []);
    const proof = {bundle, entry: 'Fresh Village → Capability runs → Lord of the Mysteries · A door to Utopia',
        controlledEntrance: {id: finished.links[0].id, graftedTo: grafted.links[0].to, restoredTo: finished.links[0].to,
            witnessStayedIn: finished.holders.wendel.place, courierArrivedIn: finished.holders.courier.place},
        lossOfSupport: {survivingSuppliers: finished.laws.map(law => law.params.supplier),
            bilesStillPresent: true, counterSignature: finished.holders['arrival-receipt'].properties.utopia_countersigned,
            receiptRetainedBy: 'wendel', learnedFrom: knowledge['utopia:arrival-receipt'].source.by},
        persisted: 'Save, reload, Export and literal file Import with the graft and intake working and after loss of support and restoration',
        mainLifeUnchanged: true, layouts, pageErrors};
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('The grafted doorway, failed duty, retained receipt, restored crossing and both file round-trips passed.');
} finally {
    for (const session of sessions) await session.close();
    await home.close();
    await clean.close();
}
