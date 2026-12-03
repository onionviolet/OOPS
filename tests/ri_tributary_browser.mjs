import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/ri-aperture/tributary');
const output = resolve(process.argv[3] || '.local/ri-aperture/tributary-replay');
await mkdir(output, {recursive: true});
const server = await serve(build);
const otherServer = await serve(build);
const sessions = [];
const pack = 'book.ri_tributary';
const id = name => `${pack}.${name}`;
const sha = value => createHash('sha256').update(value).digest('hex');
const wall = new Date(2026, 11, 3, 10).getTime();
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());
const command = (page, name) => page.locator(`[data-structured-action="${id(name)}"]`);
const click = (page, name) => command(page, name).click();
const advance = (page, minutes) => page.evaluate(value => advanceTicks(value, {render: true}), minutes);

async function ready(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks);
    await page.evaluate(() => simulationTestHooks.pause());
    const play = page.locator('#loading_screen_play_button');
    if (await play.isVisible()) await play.click({force: true});
}

async function start(origin, optIn = false) {
    const session = new Session({url: `${origin.url}?test_hooks=1`, seed: 37, wall, opTimeout: 20000});
    sessions.push(session);
    await session.start();
    await session.open();
    if (optIn) {
        assert.equal((await snap(session.page))['current location'], 'Village');
        await openPanel(session.page, 'beginning');
        await session.page.locator('select[data-structured-choice="life"]').selectOption(pack);
        await session.page.locator('[data-structured-begin="begin"]').click();
        await openPanel(session.page, 'beginning');
    }
    return session;
}

async function read(page) {
    const save = await snap(page);
    const {actors, clock, simulation} = save.expansion;
    const {facts, resources} = actors.player;
    return {clock, start: save.content_packs.structured.startId, local: resources[id('local')],
        outside: resources[id('outside')], rate: resources[id('rate')], essence: resources[id('essence')],
        beds: resources[id('beds')], grown: resources[id('grown')], marks: resources[id('marks')],
        brace: resources[id('brace')], carpenter: facts[id('materials')], calamity: facts[id('calamity')],
        checks: Object.values(simulation.checks).filter(check => check.definitionId?.startsWith(pack))};
}

async function persist(page, other) {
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
    await other.locator('#saved_file_input').setInputFiles({name: 'pool-save.txt', mimeType: 'text/plain', buffer: bytes});
    await reload;
    await ready(other);
    assert.deepEqual(await read(other), before);
    return sha(bytes);
}

async function wait(page) {
    await click(page, 'watch');
    await advance(page, 1);
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('/dist/bundle.js', server.url))).arrayBuffer())), bundleSha256);
    const base = await start(server, true);
    await base.page.setViewportSize({width: 1920, height: 1080});
    const initial = await read(base.page);
    assert.equal(initial.start, id('start'));
    assert.equal(initial.essence, 6);
    await click(base.page, 'fill');
    assert.equal((await read(base.page)).essence, 3);
    await wait(base.page);
    const filling = await read(base.page);
    assert.deepEqual([filling.clock - initial.clock, filling.outside, filling.local, filling.essence, filling.grown, filling.rate],
        [1, 1, 1, 4, 1, 1]);
    await base.page.screenshot({path: join(output, 'pool-desktop.png')});

    const crossOrigin = await start(otherServer);
    const activeExport = await persist(base.page, crossOrigin.page);
    const page = crossOrigin.page;
    await openPanel(page, 'beginning');
    await wait(page);
    const restored = await read(page);
    assert.deepEqual([restored.outside, restored.local, restored.rate, restored.carpenter, restored.calamity], [2, 2, 2, false, false]);
    await wait(page);
    const arrived = await read(page);
    assert.deepEqual([arrived.outside, arrived.local, arrived.essence, arrived.grown, arrived.carpenter, arrived.calamity],
        [3, 4, 7, 4, true, false]);
    await page.setViewportSize({width: 1536, height: 864});
    const panel = page.locator('#structured_pack_panel');
    await panel.locator('.structured-status-details summary').click();
    for (const size of [14, 21]) {
        await page.locator(`[data-text-size-preset="${size}"]`).evaluate(control => control.click());
        await page.waitForFunction(px => getComputedStyle(document.getElementById('structured_pack_panel')).fontSize === `${px}px`, size);
        assert.match(await panel.innerText(), /carpenter arrived/);
        await panel.getByText(/Outside watch:/).scrollIntoViewIfNeeded();
        assert.equal((await crossOrigin.uiCheck()).pageOverflow, 0);
        await page.screenshot({path: join(output, `pool-laptop-${size}px.png`)});
    }
    await click(page, 'borrow');
    await wait(page);
    const saved = await read(page);
    assert.deepEqual([saved.outside, saved.local, saved.essence, saved.beds, saved.grown, saved.marks, saved.checks.length],
        [4, 6, 9, 3, 6, 1, 0]);
    assert.equal(saved.calamity, true);
    const finalOrigin = await start(server);
    const settledExport = await persist(page, finalOrigin.page);
    await advance(finalOrigin.page, 8);
    assert.deepEqual({...await read(finalOrigin.page), clock: saved.clock}, saved);

    const open = await start(server, true);
    await click(open.page, 'open');
    await advance(open.page, 3);
    const flattened = await read(open.page);
    assert.deepEqual([flattened.outside, flattened.local, flattened.essence, flattened.beds, flattened.grown, flattened.marks, flattened.checks.length],
        [3, 6, 12, 0, 0, 1, 0]);

    const quickBrace = await start(server, true);
    await click(quickBrace.page, 'open');
    await click(quickBrace.page, 'buy');
    await advance(quickBrace.page, 3);
    const paidBrace = await read(quickBrace.page);
    assert.deepEqual([paidBrace.outside, paidBrace.local, paidBrace.essence, paidBrace.beds, paidBrace.grown, paidBrace.marks],
        [3, 6, 8, 3, 6, 1]);
    assert.deepEqual(sessions.flatMap(session => session.errors).filter(error => error.kind === 'pageerror'), []);
    await writeFile(join(output, 'proof.json'), JSON.stringify({bundleSha256, initial, filling, restored, arrived, saved, flattened, paidBrace,
        activeExport, settledExport}, null, 2) + '\n');
    console.log('The same local clock drove production and calamity. The pool refilled, stakes arrived on outside time, and both transfers passed.');
} catch (error) {
    const page = sessions.at(-1)?.page;
    if (page) {
        console.error(sessions.flatMap(session => session.errors).slice(-6));
        console.error((await page.locator('#structured_pack_panel').textContent({timeout: 3000}).catch(() => null))?.slice(0, 1600));
    }
    throw error;
} finally {
    await Promise.all(sessions.map(session => session.close()));
    server.close();
    otherServer.close();
}
