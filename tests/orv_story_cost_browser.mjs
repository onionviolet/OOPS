import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/orv-story-cost-1203/game');
const output = resolve(process.argv[3] || '.local/orv-story-cost-1203/proof');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = hash(await readFile(join(build, 'dist/bundle.js')));
const home = await serve(build), clean = await serve(build);
const sessions = [], served = [];
const snapshot = page => page.evaluate(() => window.simulationTestHooks.snapshot());
const state = async page => (await snapshot(page)).capabilityRuns?.runs.orv_story_cost.world;
const life = save => ({world: save.expansion.actors.player.worldId, place: save['current location'],
    inventory: save.inventories.person.main_character, sources: save.expansion.actors.player.sources});
const panel = page => page.locator('#capability_runs_view');
const press = (page, id) => panel(page).locator('[data-capability-action="' + id + '"]').click();
const card = page => panel(page).locator('.action-legibility').innerText();
const knowledge = (world, holder) => world.holders[holder].state['n.knowledge']?.records ?? {};
const picture = (page, name) => page.screenshot({path: join(output, name + '.png')});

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
    await panel(page).locator('[data-capability-run="orv_story_cost"]').click();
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
    await to.locator('#saved_file_input').setInputFiles({name: 'dark-castle-story.txt', mimeType: 'text/plain', buffer});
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
    const first = await start(home), originalLife = life(await snapshot(first));
    assert.equal(originalLife.world, 'base.frontier');
    await openRun(first);
    assert.equal(await state(first), undefined);
    await press(first, 'begin');
    assert.match(await card(first), /Probability for the memory\s+Available[\s\S]*coin purse for the memory\s+Set aside/);
    assert.doesNotMatch(await card(first), /Min Jiwon named|held by Dokja/);
    const before = await state(first);
    await press(first, 'see-memory');
    assert.match(await card(first), /Probability for the memory\s+Spent[\s\S]*coin purse for the memory\s+Spent[\s\S]*Min Jiwon named Yoo Joonghyuk/);
    const paid = await state(first), observed = knowledge(paid, 'dokja')['orv:brocade-memory'];
    assert.deepEqual(paid.holders.brocade.quantities, {'energy:orv-memory-probability': 0, 'stock:orv-memory-coin-purse': 0});
    assert.equal(paid.holders.dokja.quantities['stock:orv-coin'], before.holders.dokja.quantities['stock:orv-coin']);
    assert.equal(observed.source.by, 'brocade');
    assert.deepEqual(knowledge(paid, 'hyunsung'), {});
    assert.equal(paid.holders['bug-slaughter'].properties.orv_story_owner, 'tentacio');
    await picture(first, 'paid-memory');
    const other = await start(clean);
    await roundTrip(first, other, paid);
    await press(other, 'face-tentacio');
    assert.match(await card(other), /Hyunsung\s+Held in place by Tentacio’s Story/);
    await press(other, 'raise-cap');
    assert.match(await card(other), /3,600 coins/);
    await press(other, 'defeat-tentacio');
    assert.equal((await state(other)).holders.dokja.quantities['energy:orv-fight-magic'], 0);
    assert.equal((await state(other)).holders['bug-slaughter'].properties.orv_story_owner, 'tentacio');
    await press(other, 'claim-story');
    assert.match(await card(other), /Historical-grade Story · held by Dokja/);
    await press(other, 'later');
    await press(other, 'try-bookmark');
    assert.match(await card(other), /Bookmark fails in the unstable body/);
    const layouts = [await layout(other, 14), await layout(other, 21)];
    await press(other, 'open-story');
    assert.match(await card(other), /The nobles\s+Overpowered by Bug Slaughter/);
    await panel(other).locator('.action-legibility__notice').scrollIntoViewIfNeeded();
    await picture(other, 'story-active-1536-21');
    const active = await state(other);
    assert.deepEqual(active.laws.map(law => [law.scope, law.source, law.params.teller]), [['nobles', 'bug-slaughter', 'dokja']]);
    assert.deepEqual(active.holders.brocade.quantities, paid.holders.brocade.quantities);
    await roundTrip(other, first, active);
    await press(first, 'press-advantage');
    await press(first, 'end');
    assert.match(await card(first), /At the Factory[\s\S]*Ended as Dokja’s body weakened/);
    const finished = await state(first);
    assert.equal(finished.holders['bug-slaughter'].properties.orv_story_owner, 'dokja');
    assert.equal(finished.holders.nobles.place, 'factory');
    assert.deepEqual(finished.laws, []);
    assert.equal(finished.holders.dokja.quantities['stock:orv-coin'], 33600);
    assert.deepEqual(knowledge(finished, 'dokja')['orv:brocade-memory'], observed);
    await roundTrip(first, other, finished);
    assert.deepEqual(life(await snapshot(other)), originalLife);
    assert.doesNotMatch(await other.locator('#message_box_div').textContent(), /Tentacio|Brocade|Bug Slaughter/);
    assert.deepEqual([...new Set(await Promise.all(served))], [bundle]);
    const pageErrors = sessions.flatMap(session => session.errors.filter(error => error.kind === 'pageerror'));
    assert.deepEqual(pageErrors, []);
    const proof = {
        bundle, entry: 'Fresh Village → Capability runs → Omniscient Reader · The weight of a Story',
        paidMemory: {payer: 'brocade', reserveBefore: before.holders.brocade.quantities, reserveAfter: paid.holders.brocade.quantities,
            dokjaDidNotPay: true, observer: 'dokja', source: observed.source.by, whatWasSeen: observed.believed.value, hyunsungInformed: false},
        earnedStory: {originalHolder: 'tentacio', earnedBy: 'dokja', activeScope: active.laws[0].scope, retainedAfterExpiry: true,
            survivingNoblesAt: finished.holders.nobles.place},
        persisted: 'Save, reload, Export and literal file Import after payment, during Story use and after forced termination',
        villageUnchanged: true, layouts, pageErrors,
    };
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log('The separate Probability cost, private memory, earned Story, actual use, aftermath and all three file round-trips passed.');
} finally {
    for (const session of sessions) await session.close();
    await home.close();
    await clean.close();
}
