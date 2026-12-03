// Optional later-book seats through the normal game and literal save controls.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/hp-concepts-1203/game');
const output = resolve(process.argv[3] || '.local/hp-concepts-1203/browser');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = hash(await readFile(join(build, 'dist/bundle.js')));
const main = await serve(build), clean = await serve(build);
const all = [], served = [];
const wall = new Date(2026, 11, 3, 9).getTime();
const snap = page => page.evaluate(() => window.simulationTestHooks.snapshot());
const facts = async page => {
    const save = await snap(page), {expansion: state} = save;
    return {world: state.actors.player.worldId, location: save['current location'],
        inventory: save.inventories.person.main_character, powers: state.simulation.powers?.player ?? {},
        sources: state.actors.player.sources, runs: save.capabilityRuns?.runs ?? {}};
};
async function start(server) {
    const session = new Session({url: server.url + '?test_hooks=1', wall, seed: 43, opTimeout: 30000,
        hooks: {beforeOpen: context => context.on('response', response => {
            if (new URL(response.url()).pathname === '/dist/bundle.js') served.push(response.body().then(hash));
        })}});
    all.push(session);
    await session.start();
    await session.open();
    session.page.on('dialog', dialog => dialog.accept());
    return session.page;
}
async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks && (
        document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility === 'hidden'));
    await page.evaluate(() => window.simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
}
async function selectRun(page, run) {
    const view = page.locator('#capability_runs_view');
    if (!await view.isVisible()) {
        await openPanel(page, 'capability-runs');
        if (!await view.isVisible()) await page.locator('#capability_runs_open').click();
    }
    await view.locator(`[data-capability-run="${run}"]`).click();
    return view;
}
const action = (view, id) => view.locator(`[data-capability-action="${id}"]`).click();
const screenshot = (page, name) => page.screenshot({path: join(output, name + '.png')});
const text = view => view.locator('.action-legibility').innerText();
const report = view => view.locator('.action-legibility__notice').innerText();
async function inspectLayout(page, view, width, height, requestedFont) {
    await page.setViewportSize({width, height});
    await page.locator(`[data-text-size-preset="${requestedFont}"]`).evaluate(preset => preset.click());
    const size = await view.locator('.action-legibility').evaluate(node => {
        const bounds = node.getBoundingClientRect();
        return {font: Number.parseFloat(getComputedStyle(node).fontSize), overflow: node.scrollWidth > node.clientWidth + 1,
            offPage: bounds.x < -1 || bounds.right > window.innerWidth + 1};
    });
    assert.deepEqual({overflow: size.overflow, offPage: size.offPage}, {overflow: false, offPage: false});
    return {width, height, requestedFont, renderedFont: size.font};
}

async function saveReload(page, expected) {
    await page.locator('#save_button').click();
    await page.reload({waitUntil: 'domcontentloaded'});
    await ready(page);
    assert.deepEqual(await facts(page), expected);
}
async function fileCopy(source, target, expected) {
    const event = source.waitForEvent('download');
    await source.locator('#save_to_file_button').click();
    const bytes = await readFile(await (await event).path());
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    const loaded = target.waitForEvent('domcontentloaded', {timeout: 90000});
    await target.locator('#saved_file_input').setInputFiles({name: 'hogwarts-visit.txt', mimeType: 'text/plain', buffer: bytes});
    await loaded;
    await ready(target);
    assert.deepEqual(await facts(target), expected);
}

try {
    const page = await start(main);
    await openPanel(page, 'beginning');
    await page.getByRole('combobox', {name: 'Optional world and life'}).selectOption('book.hp.lead');
    await page.locator('[data-structured-begin="begin"]').click();
    await page.waitForFunction(() => window.simulationTestHooks.snapshot().expansion.actors.player.worldId === 'book.hp.lead.world');
    await ready(page);
    const original = await facts(page);
    assert.equal(original.location, 'book.hp.lead.cupboard');
    assert.deepEqual(original.runs, {});
    console.log('Entered the first-year life with neither optional run started.');

    let refuge = await selectRun(page, 'hp_fidelius');
    assert.doesNotMatch(await text(refuge), /died|secret entrusted|meeting place|keeper’s note/i);
    await action(refuge, 'begin');
    await action(refuge, 'look');
    const hidden = await report(refuge);
    assert.match(hidden, /cannot find/);
    assert.equal((await facts(page)).runs.hp_fidelius.world.holders.guest.place, 'approach');
    await action(refuge, 'receive');
    assert.match(await text(refuge), /What you can do\s+Enter the meeting place/);
    assert.doesNotMatch(await text(refuge), /Enter and disclose/);
    await action(refuge, 'enter');
    assert.equal((await facts(page)).runs.hp_fidelius.world.holders.guest.place, 'refuge');
    await action(refuge, 'return');
    await action(refuge, 'try-telling');
    const refused = await report(refuge);
    assert.match(refused, /still cannot find the door/);
    await screenshot(page, 'fidelius-recipient');
    const mid = await facts(page);
    const second = await start(clean);
    await saveReload(page, mid);
    await fileCopy(page, second, mid);
    refuge = await selectRun(second, 'hp_fidelius');
    assert.equal(await report(refuge), refused);
    await action(refuge, 'read-update');
    assert.match(await text(refuge), /Enter and disclose the secret/);
    assert.match(await text(refuge), /Has yet to hear the secret/);
    await action(refuge, 'tell');
    const role = await text(refuge);
    assert.match(role, /An informed recipient/);
    await action(refuge, 'watch');
    assert.match(await report(refuge), /finds the door and enters/);
    assert.equal((await facts(second)).runs.hp_fidelius.world.holders.stranger.place, 'refuge');
    await screenshot(second, 'fidelius-admitted');
    console.log('Proved entry, refused forwarding, succession and the new recipient walking inside.');

    const evidence = await selectRun(second, 'hp_evidence');
    await action(evidence, 'begin');
    assert.doesNotMatch(await text(evidence), /Riddle|fogs?|dividing a soul/i);
    await action(evidence, 'offer');
    await action(evidence, 'view-first');
    assert.match(await text(evidence), /First Pensieve memory[\s\S]*Fog and a broken exchange/);
    assert.doesNotMatch(await text(evidence), /dividing a soul/i);
    await action(evidence, 'ask-portrait');
    assert.match(await text(evidence), /Portrait’s reply[\s\S]*guidance it was taught/);
    await action(evidence, 'ask-diary');
    assert.match(await text(evidence), /Diary’s reply[\s\S]*calls itself T\. M\. Riddle/);
    await action(evidence, 'request-copy');
    await action(evidence, 'view-second');
    assert.match(await text(evidence), /Second Pensieve memory[\s\S]*discuss dividing a soul/);
    await action(evidence, 'file-note');
    const filed = await report(evidence);
    assert.match(filed, /left the diary’s accusation unverified.*Both phials are back/);
    await screenshot(second, 'evidence-filed');
    const layouts = [await inspectLayout(second, evidence, 1536, 864, 14)];
    await screenshot(second, 'evidence-1536-14');
    layouts.push(await inspectLayout(second, evidence, 1536, 864, 21));
    await screenshot(second, 'evidence-1536-21');
    await inspectLayout(second, evidence, 1920, 1080, 14);
    await second.keyboard.press('Escape');
    const ordinaryReports = await second.locator('#message_box_div').textContent();
    assert.doesNotMatch(ordinaryReports, /original keeper has died|diary’s account|speakers discuss dividing a soul/i);
    const both = await facts(second);
    assert.deepEqual({...both, runs: {}}, original);
    const archive = both.runs.hp_evidence.world.holders;
    assert.equal(archive['clouded-vial'].place, 'cabinet');
    assert.equal(archive['second-vial'].place, 'cabinet');
    const records = archive.student.state['n.knowledge'].records;
    assert.deepEqual(Object.keys(records).sort(), ['archive:clouded-vial', 'archive:diary', 'archive:portrait', 'archive:second-vial']);
    assert.deepEqual(Object.values(records).map(record => record.source.by).sort(), ['clouded-vial', 'diary', 'portrait', 'second-vial']);
    await saveReload(second, both);
    await fileCopy(second, page, both);
    assert.equal(await report(await selectRun(page, 'hp_evidence')), filed);
    assert.match(await report(await selectRun(page, 'hp_fidelius')), /finds the door and enters/);
    const errors = all.flatMap(session => session.errors.filter(e => e.kind === 'pageerror'));
    assert.deepEqual(errors, []);
    assert.deepEqual([...new Set(await Promise.all(served))], [bundle]);
    const proof = {bundle, route: 'Fresh Harry cupboard → Capability runs → optional later-book scenes; same rendered controls after reload and literal import',
        fidelius: {hidden, refused, role, friendEntered: true}, evidence: {records: Object.keys(records), filed, bothPhialsInCabinet: true},
        persistence: 'Save, reload, Export and import on a second origin mid-Fidelius and with both runs complete',
        firstYear: {world: original.world, place: original.location, inventoryAndAbilitiesUnchanged: true, optionalDiscoveriesStayedInTheirRuns: true},
        layouts, pageErrors: errors};
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('Both optional runs and the first-year character passed persistence.');
} finally {
    await Promise.allSettled(all.map(session => session.close()));
    await Promise.all([main.close(), clean.close()]);
}
