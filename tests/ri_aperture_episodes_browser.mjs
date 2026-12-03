import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/ri-aperture/tributary');
const output = resolve(process.argv[3] || '.local/ri-aperture/episodes-replay');
await mkdir(output, {recursive: true});
const origins = [await serve(build), await serve(build)];
const sessions = [];
const wall = new Date(2026, 11, 3, 10).getTime();
const rebirth = 'book.ri_rebirth';
const annexation = 'book.ri_annexation';
const sha = value => createHash('sha256').update(value).digest('hex');
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());
const command = (page, pack, name) => page.locator(`[data-structured-action="${pack}.${name}"]`);
const advance = (page, minutes) => page.evaluate(value => advanceTicks(value, {render: true}), minutes);
const panel = page => page.locator('#structured_pack_panel');
const details = page => panel(page).locator('.structured-status-details summary');

async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks);
    await page.evaluate(() => simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
}

async function start(origin, pack) {
    const session = new Session({url: `${origin.url}?test_hooks=1`, seed: 37, wall, opTimeout: 20000});
    sessions.push(session);
    await session.start();
    await session.open();
    await session.page.setViewportSize({width: 1920, height: 1080});
    if (pack) {
        assert.equal((await snap(session.page))['current location'], 'Village');
        await openPanel(session.page, 'beginning');
        await session.page.locator('select[data-structured-choice="life"]').selectOption(pack);
        await session.page.locator('[data-structured-begin="begin"]').click();
        await openPanel(session.page, 'beginning');
    }
    return session;
}

async function readRebirth(page) {
    const save = await snap(page);
    const {actors, clock, simulation} = save.expansion;
    const person = simulation.people.player, cicada = simulation.people[`${rebirth}.cicada`];
    const items = save.inventories.person.main_character;
    const count = name => items[JSON.stringify({id: `${rebirth}.${name}`})]?.count || 0;
    const amounts = name => actors.player.resources[`${rebirth}.${name}`];
    const memory = simulation.knowledge.player[`${rebirth}.memory`] ?? null;
    return {clock, start: save.content_packs.structured.startId, place: person.location,
        person: person.lifeId, chapterMoment: person.body.physicalMoment, bodyId: person.body.id,
        bodyStatus: person.body.apertureCondition, restrained: person.body.restrained, cicadaId: cicada.body.id, cicadaState: cicada.body.condition,
        lateBody: amounts('late_body'), lateCultivation: amounts('late_cultivation'),
        lateEssence: amounts('late_essence'), arrivalEssence: amounts('arrival_essence'),
        lateLotus: count('late_lotus'), earlierLotus: count('earlier_lotus'), memory,
        present: simulation.knowledge.player[`${rebirth}.present`]?.value ?? null,
        ancestor: simulation.people[`${rebirth}.ancestor`].location, crane: simulation.people[`${rebirth}.crane`].location};
}

async function readAnnexation(page) {
    const save = await snap(page);
    const {actors, clock, simulation} = save.expansion;
    const {resources, facts} = actors.player;
    const local = values => Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith(annexation + '.'))
        .map(([key, value]) => [key.slice(annexation.length + 1), value]));
    return {clock, start: save.content_packs.structured.startId, resources: local(resources), facts: local(facts),
        faculties: local(simulation.faculties.player ?? {}), claims: local(simulation.knowledge.player ?? {})};
}

async function persist(page, other, read) {
    const before = await read(page);
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    assert.deepEqual(await read(page), before);
    const downloading = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const parts = [];
    for await (const part of await (await downloading).createReadStream()) parts.push(part);
    const bytes = Buffer.concat(parts);
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    const reload = other.waitForEvent('domcontentloaded');
    await other.locator('#saved_file_input').setInputFiles({name: 'local-episode-save.txt', mimeType: 'text/plain', buffer: bytes});
    await reload;
    await ready(other);
    assert.deepEqual(await read(other), before);
    return sha(bytes);
}

async function captures(session, stem, expected, readout) {
    const {page} = session;
    await openPanel(page, 'beginning');
    await details(page).click();
    await page.screenshot({path: join(output, `${stem}-desktop.png`)});
    await page.setViewportSize({width: 1536, height: 864});
    for (const px of [14, 21]) {
        await page.locator(`[data-text-size-preset="${px}"]`).evaluate(control => control.click());
        await page.waitForFunction(size => getComputedStyle(document.getElementById('structured_pack_panel')).fontSize === `${size}px`, px);
        assert.match(await panel(page).innerText(), expected);
        await panel(page).getByText(readout).scrollIntoViewIfNeeded();
        assert.equal((await session.uiCheck()).pageOverflow, 0);
        await page.screenshot({path: join(output, `${stem}-laptop-${px}px.png`)});
    }
}

async function rebirthReplay() {
    const first = await start(origins[0], rebirth);
    const {page} = first;
    const opening = await readRebirth(page);
    assert.equal(opening.start, `${rebirth}.start`);
    assert.equal(opening.cicadaState, 'weak_ready');
    assert.deepEqual([opening.lateBody, opening.lateCultivation, opening.lateEssence, opening.lateLotus, opening.earlierLotus], [1, 3, 3, 1, 0]);
    const quote = await command(page, rebirth, 'return').locator('..').textContent();
    assert.match(quote, /the Cicada could fail/);
    await command(page, rebirth, 'return').click();
    const arrival = await readRebirth(page);
    assert.equal(arrival.place, `${rebirth}.bound`);
    assert.equal(arrival.clock, opening.clock);
    assert.equal(arrival.cicadaId, opening.cicadaId);
    assert.equal(arrival.cicadaState, 'spent');
    assert.equal(arrival.person, opening.person);
    assert.equal(arrival.bodyStatus, 'stone');
    assert.equal(arrival.restrained, true);
    assert.deepEqual([arrival.lateBody, arrival.lateCultivation, arrival.lateEssence, arrival.lateLotus, arrival.earlierLotus, arrival.arrivalEssence], [0, 0, 0, 0, 1, 2]);
    assert.match(arrival.memory.value, /life you left/);
    assert.match(arrival.present, /has yet to rise/);
    const second = await start(origins[1]);
    const arrivalExport = await persist(page, second.page, readRebirth);
    await captures(second, 'cicada-arrival', /What you remember/, /^What you remember:/);
    await command(second.page, rebirth, 'wait').click();
    await advance(second.page, 1);
    const release = await readRebirth(second.page);
    assert.equal(release.arrivalEssence, 1);
    assert.equal(release.place, `${rebirth}.inside`);
    assert.equal(release.restrained, false);
    assert.match(release.present, /freed your arms/);
    await command(second.page, rebirth, 'feint').click();
    const changed = await readRebirth(second.page);
    assert.equal(changed.ancestor, changed.crane);
    assert.equal(changed.place, `${rebirth}.inside`);
    assert.equal(changed.earlierLotus, 1);
    assert.equal(changed.lateLotus, 0);
    assert.deepEqual(changed.memory, arrival.memory);
    assert.equal(await command(second.page, rebirth, 'return').count(), 0);
    const finished = await start(origins[0]);
    const finishedExport = await persist(second.page, finished.page, readRebirth);
    assert.equal((await readRebirth(finished.page)).cicadaState, 'spent');
    return {opening, quote, arrival, release, changed, arrivalExport, finishedExport};
}

async function annexationReplay() {
    const first = await start(origins[0], annexation);
    const {page} = first;
    const opening = await readAnnexation(page);
    assert.equal(opening.start, `${annexation}.start`);
    assert.equal(opening.faculties.strength.active, true);
    assert.equal(opening.faculties.water, undefined);
    const act = async (p, name, time = 0) => {
        await command(p, annexation, name).click();
        if (time) await advance(p, time);
    };
    await act(page, 'survey');
    await panel(page).locator('summary').filter({hasText: /^Not yet/}).click();
    assert.equal(await command(page, annexation, 'water_annex').isEnabled(), false);
    assert.match(await command(page, annexation, 'water_annex').locator('..').innerText(), /requires water-path attainment/);
    assert.equal(await command(page, annexation, 'annex').isEnabled(), false);
    await act(page, 'acknowledge', 1);
    await act(page, 'lift_before', 1);
    await act(page, 'water_before', 1);
    const before = await readAnnexation(page);
    assert.deepEqual([before.resources.initial_lift, before.resources.sluice_before, before.resources.fuel, before.resources.ore], [10, 15, 1, 0]);
    const second = await start(origins[1]);
    const decisionExport = await persist(page, second.page, readAnnexation);
    await openPanel(second.page, 'beginning');
    await act(second.page, 'annex');
    const absorbed = await readAnnexation(second.page);
    const r = absorbed.resources;
    assert.deepEqual([r.strength_marks, r.water_marks, r.ore, r.skipped, r.next], [14, 1, 3, 2, 10]);
    assert.deepEqual([r.quarry_strength, r.quarry_water, r.quarry_ore], [0, 0, 0]);
    await act(second.page, 'lift_after', 1);
    await act(second.page, 'sluice', 1);
    const measured = await readAnnexation(second.page);
    assert.deepEqual([measured.resources.later_lift, measured.resources.sluice_after, measured.resources.fuel], [14, 13, 0]);
    assert.match(measured.claims.result.value, /Four strength marks and one water mark/);
    await captures(second, 'quarry-measure', /2 skipped · 8 turns/, /^Calamity calendar:/);
    const replay = await start(origins[0]);
    const finishedExport = await persist(second.page, replay.page, readAnnexation);
    await openPanel(replay.page, 'beginning');
    const settledAnnex = command(replay.page, annexation, 'annex');
    assert(await settledAnnex.count() === 0 || !await settledAnnex.isEnabled());

    const natural = await start(origins[0], annexation);
    await act(natural.page, 'survey');
    await act(natural.page, 'face', 6);
    const faced = await readAnnexation(natural.page);
    assert.deepEqual([faced.resources.passed, faced.resources.skipped, faced.resources.strength_marks, faced.resources.ore], [7, 0, 16, 0]);
    assert.equal(faced.clock - opening.clock, 6);
    return {opening, before, absorbed, measured, faced, decisionExport, finishedExport};
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('/dist/bundle.js', origins[0].url))).arrayBuffer())), bundleSha256);
    const results = await Promise.allSettled([rebirthReplay(), annexationReplay()]);
    for (const [index, result] of results.entries()) {
        if (result.status === 'rejected') {
            console.error(index === 0 ? 'Rebirth' : 'Annexation', result.reason);
        } else {
            const name = index === 0 ? 'rebirth' : 'annexation';
            await writeFile(join(output, `${name}-proof.json`), JSON.stringify({bundleSha256, ...result.value}, null, 2) + '\n');
        }
    }
    assert.deepEqual(sessions.flatMap(session => session.errors).filter(error => error.kind === 'pageerror'), []);
    assert.equal(results.every(result => result.status === 'fulfilled'), true);
    console.log('The paid Cicada arrival and two annexation outcomes passed, including local reload and literal cross-origin file transfer.');
} finally {
    await Promise.all(sessions.map(session => session.close()));
    origins.forEach(origin => origin.close());
}
