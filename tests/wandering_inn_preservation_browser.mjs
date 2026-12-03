import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/inn-skill-luck/inn');
const output = resolve(process.argv[3] || '.local/inn-skill-luck/inn-replay');
await mkdir(output, {recursive: true});
const server = await serve(build);
const clean = await serve(build);
const sessions = [];
const pack = 'book.twi.preservation';
const id = name => `${pack}.${name}`;
const item = name => JSON.stringify({id: id(name)});
const sha = value => createHash('sha256').update(value).digest('hex');
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());
const command = (page, name) => page.locator(`[data-structured-action="${id(name)}"]`);
const click = (page, name) => command(page, name).click();
const advance = (page, minutes) => page.evaluate(value => advanceTicks(value, {render: true}), minutes);
const panel = page => page.locator('#structured_pack_panel');

async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks);
    await page.evaluate(() => simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
}

async function start(origin) {
    const session = new Session({url: `${origin.url}?test_hooks=1`, seed: 44, wall: new Date(2026, 11, 3, 11).getTime(), opTimeout: 20000});
    sessions.push(session);
    await session.start();
    await session.open();
    return session;
}

async function read(page) {
    const save = await snap(page);
    const simulation = save.expansion.simulation;
    const bag = save.inventories.person.main_character;
    const shelf = save.inventories.storage[id('shelf')];
    const octavia = simulation.owners[id('octavia')];
    const amounts = (owner, name) => owner[item(name)]?.count || 0;
    const known = simulation.knowledge.player;
    const clock = simulation.objectClocks[id('sample_unit')];
    return {clock: save.expansion.clock, place: save['current location'], start: save.content_packs.structured.startId,
        life: simulation.people.player.lifeId, role: simulation.claims[id('innkeeper')],
        title: simulation.claims[id('sample_title')], skill: simulation.faculties.player[id('field')],
        handling: simulation.energies.player[id('handling')].reserve,
        observation: Object.fromEntries(['kept', 'boundary', 'changed', 'delivered'].map(key => [key, known[id(key)] ?? null])),
        exposure: {at: clock.lastAt, elapsed: clock.elapsed, item: clock.key},
        sample: {carried: amounts(bag, 'sample'), shifted: amounts(bag, 'sample_changed'), shelf: amounts(shelf, 'sample'),
            delivered: octavia[item('sample_changed')] || 0}};
}

async function persist(page, target) {
    const before = await read(page);
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    assert.deepEqual(await read(page), before);
    const started = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const parts = [];
    for await (const part of await (await started).createReadStream()) parts.push(part);
    const bytes = Buffer.concat(parts);
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    const reloaded = target.waitForEvent('domcontentloaded');
    await target.locator('#saved_file_input').setInputFiles({name: 'marked-plate.txt', mimeType: 'text/plain', buffer: bytes});
    await reloaded;
    await ready(target);
    assert.deepEqual(await read(target), before);
    return sha(bytes);
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('/dist/bundle.js', server.url))).arrayBuffer())), bundleSha256);
    const entry = await start(server);
    const page = entry.page;
    assert.equal((await snap(page))['current location'], 'Village');
    await openPanel(page, 'beginning');
    await page.locator('select[data-structured-choice="life"]').selectOption(pack);
    await page.locator('[data-structured-begin="begin"]').click();
    await openPanel(page, 'beginning');
    const startState = await read(page);
    assert.equal(startState.start, id('start'));
    assert.equal(startState.role.owner, 'player');
    assert.equal(startState.skill.active, true);
    await click(page, 'shelf');
    const sheltered = await read(page);
    assert.deepEqual(sheltered.sample, {carried: 0, shifted: 0, shelf: 1, delivered: 0});
    assert.equal(sheltered.handling, 2);
    await click(page, 'inside');
    await advance(page, 3);
    const protectedState = await read(page);
    assert.equal(protectedState.clock - sheltered.clock, 3);
    assert.equal(protectedState.exposure.elapsed, 0);
    assert.equal(protectedState.exposure.item, item('sample'));
    assert.match(protectedState.observation.kept.value, /still looks as it did/);
    await page.setViewportSize({width: 1920, height: 1080});
    await panel(page).locator('.structured-status-details summary').click();
    await panel(page).getByText(/^On the kitchen shelf:/).scrollIntoViewIfNeeded();
    await page.screenshot({path: join(output, 'protected-desktop.png')});

    const transfer = await start(clean);
    const insideExport = await persist(page, transfer.page);
    const outside = transfer.page;
    await openPanel(outside, 'beginning');
    await click(outside, 'retrieve');
    await click(outside, 'out');
    const left = await read(outside);
    assert.equal(left.place, id('yard'));
    assert.equal(left.title.cause, protectedState.title.cause);
    assert.equal(left.life, startState.life);
    assert.deepEqual(left.role, startState.role);
    assert.deepEqual(left.skill, startState.skill);
    assert.equal(left.handling, 0);
    assert.equal(await command(outside, 'shelf').count(), 0);
    await click(outside, 'outside');
    await advance(outside, 2);
    const midway = await read(outside);
    assert.equal(midway.exposure.elapsed, 2);
    assert.equal(midway.sample.carried, 1);
    await advance(outside, 1);
    const exposed = await read(outside);
    assert.equal(exposed.clock - left.clock, 3);
    assert.equal(exposed.exposure.elapsed, 3);
    assert.equal(exposed.exposure.item, item('sample_changed'));
    assert.deepEqual(exposed.sample, {carried: 0, shifted: 1, shelf: 0, delivered: 0});
    await click(outside, 'inspect');
    await click(outside, 'deliver');
    const delivered = await read(outside);
    assert.equal(delivered.title.owner, id('octavia'));
    assert.equal(delivered.role.owner, 'player');
    assert.deepEqual(delivered.sample, {carried: 0, shifted: 0, shelf: 0, delivered: 1});
    await outside.setViewportSize({width: 1536, height: 864});
    await panel(outside).locator('.structured-status-details summary').click();
    for (const px of [14, 21]) {
        await outside.locator(`[data-text-size-preset="${px}"]`).evaluate(button => button.click());
        await outside.waitForFunction(size => getComputedStyle(document.getElementById('structured_pack_panel')).fontSize === `${size}px`, px);
        const row = panel(outside).getByText(/^Octavia’s plate:/);
        await row.scrollIntoViewIfNeeded();
        assert.equal((await transfer.uiCheck()).pageOverflow, 0);
        await outside.screenshot({path: join(output, `delivered-laptop-${px}px.png`)});
    }
    const final = await start(server);
    const deliveredExport = await persist(outside, final.page);
    await openPanel(final.page, 'beginning');
    const handover = command(final.page, 'deliver');
    assert(await handover.count() === 0 || !await handover.isEnabled());
    assert.deepEqual(sessions.flatMap(session => session.errors).filter(error => error.kind === 'pageerror'), []);
    await writeFile(join(output, 'proof.json'), JSON.stringify({bundleSha256, startState, sheltered, protectedState, left, midway, exposed,
        delivered, insideExport, deliveredExport}, null, 2) + '\n');
    console.log('The same held title and Skill stayed with Erin across both spots. The same plate changed only outside and transferred to Octavia.');
} catch (error) {
    console.error(sessions.flatMap(session => session.errors).slice(-5));
    throw error;
} finally {
    await Promise.all(sessions.map(session => session.close()));
    server.close();
    clean.close();
}
