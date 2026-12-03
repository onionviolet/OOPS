import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/historical-borrowing/game');
const output = resolve(process.argv[3] || '.local/historical-borrowing/replay');
await mkdir(output, {recursive: true});
const server = await serve(build);
const separateOrigin = await serve(build);
const sessions = [];
const pack = 'book.lotm_borrowing';
const id = name => `${pack}.${name}`;
const key = JSON.stringify({id: id('bottle')});
const sha = value => createHash('sha256').update(value).digest('hex');
const memo = new Date(2026, 11, 3, 10).getTime();

async function start(origin) {
    const session = new Session({url: `${origin.url}?test_hooks=1`, seed: 31, wall: memo, opTimeout: 20000});
    sessions.push(session);
    await session.start();
    await session.open();
    return session;
}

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

function history(save) {
    const {expansion} = save;
    const {simulation} = expansion;
    const knowledge = simulation.knowledge.player;
    const activeImage = simulation.constructs?.[id('image')];
    const source = expansion.actors.player.sources[id('borrowed_reach')];
    return {minute: expansion.clock, playerBody: simulation.people.player.body.id, start: save.content_packs.structured.startId,
        witness: knowledge[id('klein_at_the_table')] ?? null, read: knowledge[id('batch_mark')] ?? null,
        filed: Boolean(knowledge[id('filing')]), payerReserve: simulation.energies[id('fors')][id('spirituality')].reserve,
        playerReserve: simulation.energies.player?.[id('spirituality')] ?? null,
        stock: {fors: simulation.owners[id('fors')]?.[key] ?? 0, bag: save.inventories.person.main_character[key]?.count ?? 0,
            image: activeImage?.stored[key] ?? 0, clerk: simulation.owners[id('clerk')]?.[key] ?? 0},
        image: activeImage ?? null, source: source ?? null};
}

async function persist(page, otherPage) {
    const expected = history(await snap(page));
    await page.locator('#save_button').click();
    await page.reload();
    await ready(page);
    assert.deepEqual(history(await snap(page)), expected);
    const downloading = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const parts = [];
    for await (const part of await (await downloading).createReadStream()) parts.push(part);
    const bytes = Buffer.concat(parts);
    assert.match(bytes.toString(), /^YAIR-UTF8-1:/);
    const reload = otherPage.waitForEvent('domcontentloaded');
    await otherPage.locator('#saved_file_input').setInputFiles({name: 'records-room-save.txt', mimeType: 'text/plain', buffer: bytes});
    await reload;
    await ready(otherPage);
    assert.deepEqual(history(await snap(otherPage)), expected);
    return sha(bytes);
}

const captures = [];
async function capture(page, name) {
    await page.screenshot({path: join(output, `${name}.png`)});
    captures.push(`${name}.png`);
}

async function setTextSize(page, px) {
    const panel = page.locator('#structured_pack_panel');
    if (await panel.evaluate((el, size) => getComputedStyle(el).fontSize === `${size}px`, px)) return;
    await page.locator(`[data-text-size-preset="${px}"]`).evaluate(control => control.click());
    await page.waitForFunction(size => getComputedStyle(document.getElementById('structured_pack_panel')).fontSize === `${size}px`, px);
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('/dist/bundle.js', server.url))).arrayBuffer())), bundleSha256);
    const base = await start(server);
    const page = base.page;
    assert.equal((await snap(page))['current location'], 'Village');
    await openPanel(page, 'beginning');
    const lifeChoice = page.locator('select[data-structured-choice="life"]');
    await lifeChoice.selectOption(pack);
    await page.locator('[data-structured-begin="begin"]').click();
    await openPanel(page, 'beginning');
    const entry = history(await snap(page));
    assert.equal(entry.start, id('start'));
    assert.equal(entry.witness, null);
    assert.equal(entry.payerReserve, 3);
    assert.deepEqual(entry.stock, {fors: 1, bag: 0, image: 0, clerk: 0});
    await page.locator('#structured_pack_panel summary').filter({hasText: /^Not yet/}).click();
    assert.equal(await command(page, 'borrow').isEnabled(), false);
    const blockedQuote = await command(page, 'borrow').locator('..').innerText();
    assert.match(blockedQuote, /fix the moment at the records table/);
    await click(page, 'witness');
    await advance(page, 1);
    assert.equal(history(await snap(page)).witness.stage, 'seen');
    assert.equal(await command(page, 'borrow').isEnabled(), false);
    await click(page, 'take_bottle');
    await advance(page, 1);
    const quote = await command(page, 'borrow').locator('..').innerText();
    assert.match(quote, /Fors spends 2 measures/);
    await click(page, 'borrow');
    const manifested = history(await snap(page));
    assert.equal(manifested.image.expiresAt - manifested.minute, 5);
    assert(manifested.witness.at < manifested.image.createdAt);
    assert.equal(manifested.playerBody, entry.playerBody);
    assert.equal(manifested.payerReserve, 1);
    assert.equal(manifested.playerReserve, null);
    assert.equal(manifested.source.expiresAt, manifested.image.expiresAt);
    assert.deepEqual(manifested.stock, {fors: 0, bag: 0, image: 1, clerk: 0});
    await click(page, 'read');
    assert.equal(await command(page, 'deliver').isEnabled(), false);
    await capture(page, 'borrowed-desktop');

    const transfer = await start(separateOrigin);
    const activeExport = await persist(page, transfer.page);
    const imported = transfer.page;
    await openPanel(imported, 'beginning');
    assert.equal(await command(imported, 'deliver').isEnabled(), false);
    await imported.setViewportSize({width: 1536, height: 864});
    for (const px of [14, 21]) {
        await setTextSize(imported, px);
        assert.equal(await command(imported, 'wait').isVisible(), true);
        assert.equal((await transfer.uiCheck()).pageOverflow, 0);
        await capture(imported, `borrowed-laptop-${px}px`);
    }
    await click(imported, 'wait');
    await advance(imported, 4);
    assert.notEqual(history(await snap(imported)).image, null);
    await advance(imported, 1);
    const expired = history(await snap(imported));
    assert.equal(expired.minute, manifested.image.expiresAt);
    assert.equal(expired.playerBody, entry.playerBody);
    assert.equal(expired.image, null);
    assert.equal(expired.source, null);
    assert.equal(expired.payerReserve, 1);
    assert.deepEqual(expired.stock, {fors: 0, bag: 1, image: 0, clerk: 0});
    assert.match(expired.read.value, /north tray/);
    assert.equal(await command(imported, 'borrow').isEnabled(), false);
    assert.equal(await command(imported, 'read').isEnabled(), false);
    await click(imported, 'deliver');
    const filed = history(await snap(imported));
    assert.equal(filed.filed, true);
    assert.deepEqual(filed.stock, {fors: 0, bag: 0, image: 0, clerk: 1});
    const finalOrigin = await start(server);
    const finalExport = await persist(imported, finalOrigin.page);
    await openPanel(finalOrigin.page, 'beginning');
    await finalOrigin.page.setViewportSize({width: 1536, height: 864});
    await capture(finalOrigin.page, 'filed-laptop');
    assert.deepEqual(sessions.flatMap(session => session.errors).filter(error => error.kind === 'pageerror'), []);
    await writeFile(join(output, 'proof.json'), JSON.stringify({bundleSha256, entry, blockedQuote, quote, manifested, expired, filed,
        activeExport, finalExport, saveReloadAndLiteralTransfers: 2, captures}, null, 2) + '\n');
    console.log('Earlier image, Fors’s payment, exact expiry and the bottle’s delivery passed through both file transfers.');
} catch (error) {
    const page = sessions.at(-1)?.page;
    if (page) {
        console.error(sessions.flatMap(session => session.errors).slice(-6));
        console.error((await page.locator('#structured_pack_panel').textContent())?.slice(0, 1000));
        await capture(page, 'failure');
    }
    throw error;
} finally {
    await Promise.all(sessions.map(session => session.close()));
    server.close();
    separateOrigin.close();
}
