import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {scopedStream} from '../src/seeded_streams.js';

const build = resolve(process.argv[2] || '.local/inn-skill-luck/dice');
const output = resolve(process.argv[3] || '.local/inn-skill-luck/dice-replay');
await mkdir(output, {recursive: true});
const origins = [await serve(build), await serve(build)];
const sessions = [];
const sha = value => createHash('sha256').update(value).digest('hex');
const wall = Date.UTC(2026, 10, 25, 18);
const stream = scopedStream('loot', 'base.frontier');
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());
const tick = (page, minutes = 1) => page.evaluate(value => advanceTicks(value, {render: true}), minutes);
const lots = save => Object.values(save.harvest?.lots ?? {}).flat();
const card = page => page.locator('[data-cheat-card="loaded-dice"]');
const harvest = page => page.locator('#harvest_panel');
const appraiser = page => harvest(page).locator('[data-harvest="appraise-pelt"]');
const witness = page => harvest(page).locator('[data-harvest-appraisal]');
const savedCard = state => state.cheats.held['loaded-dice'].card.state;

async function start(origin) {
    const session = new Session({url: `${origin.url}?test_hooks=1`, seed: 19, wall, opTimeout: 25000});
    sessions.push(session);
    await session.start();
    await session.open();
    return session;
}

async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks);
    await page.evaluate(() => simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
}

async function openCheats(page) {
    await page.getByRole('combobox', {name: 'Other known panels', exact: true}).selectOption('cheat-faculty');
    if (!(await page.locator('#cheat_faculty_view').isVisible())) {
        await page.locator('#cheat_faculty_panel > button').click();
    }
    await page.locator('#cheat_faculty_view').waitFor({state: 'visible'});
}

async function openHarvest(page) {
    await openPanel(page, 'carcass-processing');
    await harvest(page).evaluate(node => { node.open = true; });
}

async function travel(page, location) {
    if ((await snap(page))['current location'] === location) return;
    const back = page.locator('#center_mode_back:visible');
    for (let i = 0; i < 4 && await back.count(); i++) await back.click();
    const verb = page.locator(`[data-nearby-verb="go:${location}"]`);
    const route = page.locator(`[data-travel="${location}"]`);
    const withdraw = page.locator('button[data-fight-option="leave"]:visible').first();
    if (await verb.isVisible()) await verb.click();
    else if (location === 'Village' && await withdraw.isVisible()) await withdraw.click();
    else if (await route.isVisible()) await route.click();
    else {
        const group = route.locator('xpath=ancestor::*[contains(@class,"location_choice_dropdown")][1]/*[1]');
        if (await group.isVisible()) await group.click();
        // The native combat leave row can be proxied into the shared fight card.
        if (location === 'Village' && await withdraw.isVisible()) await withdraw.click();
        else await route.click();
    }
    const at = await page.evaluate(place => {
        const read = () => simulationTestHooks.snapshot()['current location'];
        for (let i = 0; i < 90 && read() !== place; i++) advanceTicks(1, {render: true});
        return read();
    }, location);
    assert.equal(at, location);
}

async function awaitCarcasses(page, predicate, maxTicks) {
    for (let ticks = 0; ticks < maxTicks; ticks++) {
        const found = await page.evaluate(() => Object.values(simulationTestHooks.snapshot().harvest?.lots ?? {}).flat());
        const carcass = found.find(predicate);
        if (carcass) return {carcass, ticks};
        await tick(page);
    }
    throw Error('The supported field fight did not leave the requested carcass within the replay.');
}

async function exportBytes(page) {
    const download = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const parts = [];
    for await (const part of await (await download).createReadStream()) parts.push(part);
    const bytes = Buffer.concat(parts);
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    return bytes;
}

async function importBytes(page, bytes) {
    const reload = page.waitForEvent('domcontentloaded');
    await page.locator('#saved_file_input').setInputFiles({name: 'earned-village-life.txt', mimeType: 'text/plain', buffer: bytes});
    await reload;
    await ready(page);
}

async function earn(page) {
    await tick(page);
    await openCheats(page);
    await page.getByRole('button', {name: 'Keep the ordinary beginning', exact: true}).click();
    const beforeGear = Object.keys((await snap(page)).inventories.person.main_character);
    await page.locator('[data-nearby-verb="talk:villageElder"]').click();
    const topic = id => page.locator(`.talk-view [data-topic-id="${id}"]`);
    for (const name of ['hello', 'what happened', 'ask to leave 1', 'need to', 'starting gear']) await topic(name).click();
    await page.locator('[data-textline="sword"]:visible').click();
    await topic('equipment').click();
    if (await topic('money').isVisible()) await topic('money').click();
    await page.locator('#center_mode_back').click();
    const sword = Object.keys((await snap(page)).inventories.person.main_character).find(key => !beforeGear.includes(key));
    assert(sword);
    const row = page.locator('#inventory_content_div > [data-character_item]');
    const index = await row.evaluateAll((elements, key) => elements.findIndex(el => el.dataset.character_item === key), sword);
    assert(index >= 0);
    await row.nth(index).click({button: 'right'});
    await page.getByRole('menuitem', {name: 'Equip', exact: true}).click();
    assert.equal((await snap(page)).character.equipment.weapon?.id, 'Cheap iron sword');
    const pants = row.filter({hasText: 'Cheap leather pants'});
    await pants.click({button: 'right'});
    await page.getByRole('menuitem', {name: 'Equip', exact: true}).click();
    await travel(page, 'Infested field');
    console.log('Reached the Infested field with Old Hesk’s sword.');
    const {ticks, carcasses, won} = await page.evaluate(() => {
        let ticks = 0;
        let state = simulationTestHooks.snapshot();
        const win = () => Object.values(state.locations).some(x => x.enemy_groups_killed > 0);
        while (!win() && ticks < 180 && state['current location'] === 'Infested field') {
            advanceTicks(1, {render: false});
            state = simulationTestHooks.snapshot();
            ticks++;
        }
        advanceTicks(0, {render: true});
        return {ticks, carcasses: Object.values(state.harvest?.lots ?? {}).flat().length, won: win()};
    });
    assert.equal(won, true);
    assert(carcasses > 0);
    console.log(`Won the first native field round in ${ticks} ticks.`);
    await travel(page, 'Village');
    await openCheats(page);
    const insight = page.locator('#cheat_faculty_view [data-cheat-action="claim"]:enabled');
    let observed = 0;
    while (await insight.count()) {
        assert(observed < 8);
        await insight.first().click();
        observed++;
    }
    assert(observed >= 2);
    const develop = page.locator('#cheat_faculty_view [data-cheat-action="develop"]');
    let developments = 0;
    while (!(await snap(page)).cheats.held['loaded-dice'] && developments < observed) {
        await develop.click();
        developments++;
    }
    const state = await snap(page);
    assert.equal(state.cheats.held['quiet-faculty'].card.state.startingOffer.choice, 'ordinary');
    assert.equal(savedCard(state).charges, 2);
    assert.equal(savedCard(state).used, 0);
    console.log(`Retained ${observed} insights and developed ${developments} faculties.`);
    await page.locator('#save_button').click();
    return {ticks, observed, developments, bytes: await exportBytes(page)};
}

function result(save) {
    const {last, processed} = save.harvest;
    const pelt = last.outputs.find(output => output.part === 'pelt');
    const receipt = save.expansion.streams.log.find(entry => entry.s === stream && entry.k === `harvest:${last.key}:specimen`);
    return {processed, key: last.key, condition: last.specimen.condition, appraisal: last.appraisal ?? null,
        pelt: {count: pelt.count, quality: pelt.quality, integrity: pelt.integrity, completeness: pelt.completeness},
        peltOnHand: save.inventories.person.main_character[pelt.item_key]?.count, charge: savedCard(save).charges,
        used: savedCard(save).used, receipt: {key: receipt.k, value: receipt.u, via: receipt.via, prior: receipt.orig}};
}

async function play(session, base, direction) {
    const {page} = session;
    await importBytes(page, base);
    const before = await snap(page);
    const prior = new Set(lots(before).map(carcass => carcass.key));
    assert.equal(savedCard(before).charges, 2);
    if (direction === 'high') {
        await openCheats(page);
        await card(page).getByRole('button', {name: 'Commit next loot roll high · 1 charge'}).click();
        assert.equal(savedCard(await snap(page)).charges, 1);
    }
    await travel(page, 'Infested field');
    const {carcass, ticks} = await awaitCarcasses(page, candidate => !prior.has(candidate.key), 200);
    await travel(page, 'Village');
    await openHarvest(page);
    const row = harvest(page).locator('[data-harvest-species]').filter({has: page.locator(`select[data-harvest-specimen="${carcass.species}"]`)});
    await row.locator('select').selectOption(carcass.key);
    await row.locator('[data-harvest-choice="pelt"]').click();
    const working = await snap(page);
    assert.equal(working.harvest.job.specimen.key, carcass.key);
    await tick(page, working.harvest.job.remaining);
    await appraiser(page).click();
    const after = result(await snap(page));
    assert.equal(after.appraisal.observer, 'villageTrader');
    assert.equal(after.appraisal.quality, after.pelt.quality);
    assert.equal(after.appraisal.completeness, after.pelt.completeness);
    assert.equal(after.peltOnHand, 1);
    const quote = await witness(page).innerText();
    assert.match(quote, /may have got lucky/);
    assert.doesNotMatch(quote, /loaded dice|roll|call/i);
    assert.equal(await appraiser(page).count(), 0);
    if (direction === 'high') {
        await openCheats(page);
        assert.match(await card(page).locator('[data-cheat-completed-call]').innerText(), /Completed call: High/);
        assert.match(await card(page).innerText(), new RegExp(`quality ${after.pelt.quality}%`));
        await card(page).getByText(/^Processed result:/).scrollIntoViewIfNeeded();
        await page.screenshot({path: join(output, 'paid-call-desktop.png')});
        await openHarvest(page);
    }
    for (const px of direction === 'high' ? [14, 21] : []) {
        await page.setViewportSize({width: 1536, height: 864});
        await page.locator(`[data-text-size-preset="${px}"]`).evaluate(button => button.click());
        await page.waitForFunction(size => getComputedStyle(document.querySelector('[data-harvest-appraisal]')).fontSize === `${size}px`, px);
        await witness(page).scrollIntoViewIfNeeded();
        assert(await witness(page).evaluate(row => row.getBoundingClientRect().right <= innerWidth));
        await page.screenshot({path: join(output, `dunstan-laptop-${px}px.png`)});
    }
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    assert.deepEqual(result(await snap(page)), after);
    const bytes = await exportBytes(page);
    const transferred = await start(origins[0]);
    await importBytes(transferred.page, bytes);
    assert.deepEqual(result(await snap(transferred.page)), after);
    await openHarvest(transferred.page);
    assert.equal(await witness(transferred.page).innerText(), quote);
    return {direction, ticks, settlement: after, quote, exportSha256: sha(bytes)};
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('/dist/bundle.js', origins[0].url))).arrayBuffer())), bundleSha256);
    const original = await start(origins[0]);
    const earned = await earn(original.page);
    console.log('Earned Loaded Dice through the ordinary Village route.');
    const [ordinary, high] = await Promise.all([start(origins[1]), start(origins[1])]);
    const replays = await Promise.allSettled([play(ordinary, earned.bytes, 'ordinary'), play(high, earned.bytes, 'high')]);
    for (const replay of replays) if (replay.status === 'rejected') console.error(replay.reason);
    assert.equal(replays.every(replay => replay.status === 'fulfilled'), true);
    const [ordinaryResult, highResult] = replays.map(replay => replay.value);
    const a = ordinaryResult.settlement, b = highResult.settlement;
    assert.equal(a.receipt.key, b.receipt.key);
    assert.equal(a.receipt.value, b.receipt.prior);
    assert.equal(a.receipt.via, null);
    assert.equal(b.receipt.via, 'loaded-dice');
    assert.equal(a.charge, 2);
    assert.equal(b.charge, 1);
    assert.equal(a.pelt.integrity, b.pelt.integrity);
    assert(b.pelt.quality > a.pelt.quality);
    assert.equal(ordinaryResult.ticks, highResult.ticks);
    assert.deepEqual(sessions.flatMap(session => session.errors).filter(error => error.kind === 'pageerror'), []);
    await writeFile(join(output, 'proof.json'), JSON.stringify({bundleSha256,
        earned: {ticks: earned.ticks, insights: earned.observed, developments: earned.developments, file: sha(earned.bytes)},
        ordinary: ordinaryResult, paid: highResult}, null, 2) + '\n');
    console.log('The same specimen had two measured outcomes; Dunstan saw the pelt while only the holder’s receipt identified the paid cause.');
} catch (error) {
    console.error(sessions.flatMap(session => session.errors).slice(-5));
    if (sessions[0]?.page) {
        console.error(await sessions[0].page.locator('#cheat_faculty_panel').evaluate(el => ({hidden: el.hidden, parent: el.parentElement.id, classes: el.parentElement.className, content: el.textContent})).catch(() => null));
        await sessions[0].page.screenshot({path: join(output, 'replay-failure.png')});
    }
    throw error;
} finally {
    await Promise.all(sessions.map(session => session.close()));
    origins.forEach(origin => origin.close());
}
