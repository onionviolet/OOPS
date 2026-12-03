import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';
import {encodeSaveFile} from '../src/save_files.js';
import {RI_MARKED_LOAN, RI_MARKED_PACK, RI_MARKED_RESULT, RI_MARKED_SPECIMEN} from '../src/ri_marked_gu.js';

const build = resolve(process.argv[2] ?? '.local/marked-gu/game');
const out = resolve(process.argv[3] ?? '.local/marked-gu/replay');
const earned = 'scripts/save_gate_fixtures/fang-first-night.save.json';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
await mkdir(out, {recursive: true});
const earnedBytes = await readFile(earned);
const earnedSha256 = digest(earnedBytes);
assert.equal(earnedSha256, 'ea22d85a40cec94cb79b88b66e7fe0752a99608676aef845a13d87d5952d5db5');
const bundleSha256 = digest(await readFile(join(build, 'dist/bundle.js')));
const origins = await Promise.all([serve(build), serve(build)]);
const sessions = [];
const loadedBundles = [];
const marks = [];
let failedExport;
const elder = 'book.ri.lead.academy_elder';
const essence = 'book.ri.lead.primeval';
const stone = 'book.ri.lead.refinement.primeval_stone';
const id = op => `${RI_MARKED_PACK}.${op}`;
const story = name => `book.ri.lead.${name}`;
const itemKey = item => JSON.stringify({id: item});
const panel = s => s.page.locator('#structured_pack_panel');
const control = (s, action) => s.page.locator(`[data-structured-action="${action}"]`);
const act = (s, op) => control(s, id(op));
async function open(origin) {
    const s = await new Session({url: origin.url + '?test_hooks=1', seed: 23, wall: new Date(2026, 10, 26, 9).getTime(),
        opTimeout: 60000, hooks: {beforeOpen: context => context.on('response', response => {
            if(new URL(response.url()).pathname === '/dist/bundle.js') loadedBundles.push(response.body().then(digest));
        })}}).start();
    sessions.push(s);
    await s.open();
    return s;
}
async function ready(s) {
    await s.page.waitForFunction(() => !!window.simulationTestHooks);
    await s.page.evaluate(() => simulationTestHooks.pause());
    const play = s.page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click({force: true});
    await s.page.evaluate(() => simulationTestHooks.pause());
}
async function importBytes(s, buffer) {
    s.page.on('dialog', dialog => {console.log('Browser prompt', dialog.message()); return dialog.accept();});
    const nav = s.page.waitForEvent('domcontentloaded');
    await s.page.locator('#saved_file_input').setInputFiles({name:'fang.txt', mimeType:'text/plain', buffer});
    await Promise.race([nav, s.page.getByText(/Import rejected|Import blocked/).first().waitFor({state:'attached'})
        .then(async () => {throw Error(await s.page.getByText(/Import rejected|Import blocked/).first().textContent());})]);
    await ready(s);
}
async function state(s) {
    const snapshot = await s.page.evaluate(() => simulationTestHooks.snapshot());
    const {expansion: x} = snapshot;
    const player = x.actors.player;
    const count = key => snapshot.inventories.person.main_character[itemKey(key)]?.count ?? 0;
    return {
        clock: x.clock, location: x.simulation.people.player.location, seed: x.simulation.seed,
        elderHas: x.simulation.owners[elder]?.[itemKey(RI_MARKED_SPECIMEN)] ?? 0,
        stone: count(stone), count: count(RI_MARKED_SPECIMEN), reserve: x.simulation.energies.player[essence].reserve,
        assessment: player.completed[story('vital.show_elder')] ?? 0,
        imprint: player.facts[id('imprint')] ?? null, imprintAt: player.facts[id('imprinted_at')] ?? null,
        hostility: player.facts[id('hostility')] ?? null,
        wary: player.facts[id('wary')] ?? 0, loan: x.simulation.custody[RI_MARKED_LOAN] ?? null,
        result: x.simulation.knowledge.player?.[RI_MARKED_RESULT]?.value ?? null,
        shelf: x.simulation.knowledge.player?.[id('shelf')]?.value ?? null,
        commands: Object.fromEntries(Object.entries(player.completed).filter(([key]) => key.startsWith(RI_MARKED_PACK))),
        pin: snapshot.content_packs.structured.extensions.find(pin => pin.id === RI_MARKED_PACK) ?? null,
        job: x.simulation.jobs[0] ?? null,
    };
}
async function click(locator) {
    await locator.waitFor({state: 'attached'});
    const group = locator.locator('xpath=ancestor::details').first();
    if(await group.count() && !(await group.evaluate(node => node.open))) await group.locator(':scope > summary').click();
    await locator.click();
}
async function choose(s, extension) {
    await openPanel(s.page, 'beginning');
    await click(s.page.locator(`[data-structured-extension="${extension}"]`));
}
const ticks = (s, n) => s.page.evaluate(n => advanceTicks(n, {render: true}), n);
async function settle(s) {
    const first = await state(s);
    assert.ok(first.job);
    for(let i = 0; i < 250; i++) {
        const current = await state(s);
        if(!current.job) return current;
        await s.page.evaluate(n => simulationTestHooks.workTicks(n), Math.min(current.job.due - current.clock, 120));
    }
    throw Error('Pending work did not settle.');
}
async function persist(s, name) {
    const expected = await state(s);
    await s.page.locator('#save_button').click();
    await s.page.reload();
    await ready(s);
    assert.deepEqual(await state(s), expected, name + ' local reload');
    const download = s.page.waitForEvent('download');
    await s.page.locator('#save_to_file_button').click();
    const chunks = [];
    for await(const chunk of await (await download).createReadStream()) chunks.push(chunk);
    const bytes = Buffer.concat(chunks);
    await writeFile(join(out, `scratch-${name}.txt`), bytes);
    if(name === 'ordinary-refused') failedExport = bytes;
    const next = await open(origins.find(origin => !s.url.startsWith(origin.url)));
    await importBytes(next, bytes);
    assert.deepEqual(await state(next), expected, name + ' literal file import in fresh browser context');
    await s.close();
    await openPanel(next.page, 'beginning');
    marks.push({name, state: expected, reload: true, literalImport: true, freshOrigin: next.url !== s.url});
    console.log('Save, reload and fresh-origin import:', name);
    return next;
}
async function displayStatus(s) {
    const details = panel(s).locator('.structured-status-details');
    if(!(await details.evaluate(node => node.open))) await details.locator('summary').click();
    await details.getByText(/^The chipped Little Light Gu:/).scrollIntoViewIfNeeded();
}
try {
    let s = await open(origins[0]);
    await importBytes(s, Buffer.from(encodeSaveFile(earnedBytes.toString())));
    const firstNight = await state(s);
    assert.equal(firstNight.reserve, 14);
    assert.equal(firstNight.assessment, 0);
    await openPanel(s.page, 'beginning');
    await click(control(s, story('refinement.draw_stone')));
    await settle(s);
    await choose(s, story('vital'));
    for(const name of ['leave', 'buy_wine', 'lure', 'follow', 'take_worm', 'search_crevice', 'return_inn', 'first_night',
        'brother', 'press_again', 'refine_worm', 'refine_moonlight', 'go_academy', 'show_elder']) {
        await click(control(s, story('vital.' + name)));
        await settle(s);
    }
    const before = await state(s);
    assert.equal(before.assessment, 1);
    assert.equal(before.location, story('academy'));
    assert.equal(before.pin, null);
    assert.equal(before.count, 0);
    await choose(s, RI_MARKED_PACK);
    await click(act(s, 'take_on_loan'));
    const held = await state(s);
    assert.equal(held.count, 1);
    assert.equal(held.elderHas, 0);
    assert.equal(held.imprint, elder);
    assert.equal(held.hostility, 7);
    assert.equal(held.loan.owner, elder);
    assert.equal(held.loan.holder, 'player');
    assert.equal(held.loan.key, itemKey(RI_MARKED_SPECIMEN));
    assert.equal(held.loan.count, 1);
    assert.ok(await act(s, 'light_shelf').isDisabled());
    assert.ok(await act(s, 'contest_mark').isDisabled(), 'earned two parts cannot fund the ordinary attempt');
    console.log('Earned academy, lender custody and control refusal', held.loan.key);

    await choose(s, story('moonblade'));
    await click(control(s, story('moonblade.collect_prize')));
    await settle(s);
    await click(control(s, story('moonblade.wait_for_lesson')));
    const prepared = await settle(s);
    assert.equal(prepared.reserve, 44);
    assert.deepEqual(prepared.loan, held.loan);
    console.log('Usual Moonblade lesson wait refilled the sea');

    for(const [width, height, size] of [[1920, 1080, 14], [1536, 864, 14], [1536, 864, 21]]) {
        await s.page.setViewportSize({width, height});
        await s.page.evaluate(n => {document.documentElement.style.fontSize = n + 'px';}, size);
        const row = act(s, 'contest_mark');
        const details = row.locator('xpath=ancestor::details').first();
        if(await details.count() && !(await details.evaluate(node => node.open))) await details.locator(':scope > summary').click();
        for(const op of ['contest_mark', 'quiet_mark']) {
            const button = act(s, op);
            await button.scrollIntoViewIfNeeded();
            assert.ok(await button.evaluate(node => node.scrollWidth <= node.clientWidth + 2 && node.scrollHeight <= node.clientHeight + 2));
        }
        await s.page.screenshot({path:join(out, `choices-${width}-${size}.jpg`)});
    }
    await s.page.setViewportSize({width:1920, height:1080});
    await s.page.evaluate(() => {document.documentElement.style.fontSize = '14px';});

    await click(act(s, 'contest_mark'));
    assert.equal((await state(s)).reserve, 32);
    await click(panel(s).locator('[data-structured-cancel]'));
    const cancelled = await state(s);
    assert.equal(cancelled.reserve, 44);
    assert.equal(cancelled.wary, 0);
    assert.deepEqual(cancelled.loan, held.loan);
    await click(act(s, 'contest_mark'));
    assert.equal((await state(s)).reserve, 32);
    await ticks(s, 4);
    s = await persist(s, 'ordinary-pending');
    assert.deepEqual((await state(s)).loan, held.loan);
    const failed = await settle(s);
    assert.equal(failed.clock - prepared.clock, 10);
    assert.equal(failed.reserve, 32);
    assert.equal(failed.count, 1);
    assert.equal(failed.imprint, elder);
    assert.equal(failed.imprintAt, held.imprintAt);
    assert.equal(failed.hostility, 7);
    assert.equal(failed.wary, 1);
    assert.deepEqual(failed.loan, held.loan);
    assert.match(failed.result, /own will resisted.*imprint still holds.*hostility surged/);
    assert.ok(await act(s, 'light_shelf').isDisabled());
    await displayStatus(s);
    await s.page.screenshot({path:join(out, 'refused-1920.jpg')});
    s = await persist(s, 'ordinary-refused');
    console.log('Refused after twelve spent, exact specimen and lender retained');

    await click(act(s, 'quiet_mark'));
    assert.equal((await state(s)).reserve, 31);
    const claimed = await settle(s);
    assert.equal(claimed.clock - failed.clock, 25);
    assert.equal(claimed.reserve, 31);
    assert.equal(claimed.count, 1);
    assert.equal(claimed.imprint, 'player');
    assert.equal(claimed.imprintAt, claimed.clock);
    assert.equal(claimed.hostility, 0);
    assert.equal(claimed.loan, null);
    assert.match(claimed.result, /same chipped Gu is yours/);
    await click(act(s, 'light_shelf'));
    const used = await state(s);
    assert.equal(used.reserve, 30);
    assert.equal(used.stone - claimed.stone, 2);
    assert.equal(used.count, 1);
    assert.match(used.shelf, /chipped wing flares/);
    await displayStatus(s);
    await s.page.screenshot({path:join(out, 'owned-and-used-1920.jpg')});
    s = await persist(s, 'owned-and-used');
    assert.equal((await state(s)).commands[id('light_shelf')], 1);
    assert.ok(!(await act(s, 'light_shelf').count()) || await act(s, 'light_shelf').isDisabled());
    const returnBranch = await open(origins[0]);
    await importBytes(returnBranch, failedExport);
    await openPanel(returnBranch.page, 'beginning');
    await click(act(returnBranch, 'give_back_loan'));
    const returned = await state(returnBranch);
    assert.equal(returned.count, 0);
    assert.equal(returned.elderHas, 1);
    assert.equal(returned.imprint, elder);
    assert.equal(returned.loan, null);
    assert.equal(returned.reserve, failed.reserve);
    assert.deepEqual([...new Set(await Promise.all(loadedBundles))], [bundleSha256]);
    const errors = sessions.flatMap(s => s.errors).filter(row => row.kind === 'pageerror');
    assert.deepEqual(errors, []);
    const proof = {route:'Literal import of the earned first-night save, draw a stone, walk the standard vital-Gu and academy-assessment actions, choose the marked Gu lesson, take the loan, collect the Moonblade prize and wait for the lesson, attempt ordinary refinement, quiet with the Cicada, use the exact Gu.', earnedSha256, bundleSha256, specimen: RI_MARKED_SPECIMEN,
        sizes: ['1920×1080 at 14px', '1536×864 at 14px and 21px'], held, cancelled, failed, claimed, used, returned, marks, pageErrors: errors};
    await writeFile(join(out, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('Claimed for one part. Used the same Gu for one part and received two stones. Reload and file transfer passed.');
} catch(error) {
    console.error(sessions.flatMap(s => s.errors));
    throw error;
} finally {
    await Promise.allSettled(sessions.map(s => s.close()));
    await Promise.allSettled(origins.map(origin => origin.close()));
}
