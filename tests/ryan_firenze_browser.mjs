import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] ?? '.local/ryan-checkpoint/game');
const out = resolve(process.argv[3] ?? '.local/ryan-checkpoint/proof');
await mkdir(out, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(build, 'dist/bundle.js')));
const origins = await Promise.all([serve(build), serve(build)]);
const sessions = [], served = [], transitions = [];
const snapshot = s => s.page.evaluate(() => simulationTestHooks.snapshot());
const record = async s => (await snapshot(s)).capabilityRuns?.runs.ryan_firenze;
const panel = s => s.page.locator('#capability_runs_view');
const button = (s, id) => panel(s).locator(`[data-capability-action="${id}"]`);
const press = (s, id) => button(s, id).click();
const card = s => panel(s).locator('.action-legibility').innerText();
const point = e => e.world.holders.ryan.state['perfect_run.anchor'];

async function open(origin) {
    const s = await new Session({url: origin.url + '?test_hooks=1', seed: 17, wall: Date.UTC(2026, 11, 3, 16),
        opTimeout: 60000, hooks: {beforeOpen: context => context.on('response', response => {
            if(new URL(response.url()).pathname === '/dist/bundle.js') served.push(response.body().then(hash));
        })}}).start();
    sessions.push(s);
    await s.open();
    s.page.on('dialog', dialog => dialog.accept());
    return s;
}
async function enter(s) {
    await s.page.waitForFunction(() => !!window.simulationTestHooks && (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility === 'hidden'));
    await s.page.evaluate(() => simulationTestHooks.pause());
    const play = s.page.locator('#loading_screen_play_button');
    if(await play.isVisible()) await play.click({force: true});
    if(!await panel(s).isVisible()) {
        await openPanel(s.page, 'capability-runs');
        if(!await panel(s).isVisible()) await s.page.locator('#capability_runs_open').click();
    }
    await panel(s).locator('[data-capability-run=ryan_firenze]').click();
}
async function persist(s, name) {
    const expected = await record(s);
    await s.page.locator('#save_button').click();
    await s.page.reload();
    await enter(s);
    assert.deepEqual(await record(s), expected, name + ' local reload');
    const pending = s.page.waitForEvent('download');
    await s.page.locator('#save_to_file_button').click();
    const bytes = await readFile(await (await pending).path());
    const next = await open(origins.find(origin => !s.url.startsWith(origin.url)));
    assert.equal(await record(next), undefined);
    const nav = next.page.waitForEvent('domcontentloaded');
    await next.page.locator('#saved_file_input').setInputFiles({name:'firenze.txt', mimeType:'text/plain', buffer:bytes});
    await nav;
    await enter(next);
    assert.deepEqual(await record(next), expected, name + ' fresh-origin literal import');
    transitions.push({name, fileSha256:hash(bytes), checkpoint: point(expected).name, worldClock:expected.world.clock,
        pointClock:point(expected).snapshot.world.clock, reloaded:true, literalFreshOriginImport:true});
    await s.close();
    console.log(name, transitions.at(-1));
    return next;
}
async function layout(s, width, height, size, filename) {
    await s.page.setViewportSize({width, height});
    await s.page.locator(`[data-text-size-preset="${size}"]`).evaluate(preset => preset.click());
    const metrics = await panel(s).locator('.action-legibility').evaluate(node => ({
        font: parseFloat(getComputedStyle(node).fontSize), overflow: node.scrollWidth > node.clientWidth + 1,
    }));
    assert.deepEqual(metrics, {font:size, overflow:false});
    await s.page.screenshot({path:join(out, filename)});
    return {width, height, size};
}
try {
    let s = await open(origins[0]);
    const base = await snapshot(s);
    assert.equal(base.expansion.actors.player.worldId, 'base.frontier');
    await enter(s);
    assert.equal(await record(s), undefined);
    await press(s, 'begin');
    const night = point(await record(s));
    assert.equal(night.name, 'Before the trial');
    await press(s, 'arm');
    assert.equal((await record(s)).world.holders.rabbit_probe.place, 'firenze.chamber');
    s = await persist(s, 'armed-before-pulse');
    await press(s, 'cancel');
    const cancelled = await record(s);
    assert.deepEqual(point(cancelled), night);
    assert.equal(cancelled.world.holders.rabbit_probe.place, 'firenze.bench');
    assert.match(await card(s), /Off · hatch closed · alarm quiet/);

    await press(s, 'arm');
    await press(s, 'energize');
    const live = await record(s);
    assert.equal(point(live).snapshot.world.clock, live.world.clock);
    assert.equal(point(live).name, 'Inside the live trial');
    assert.match(await card(s), /Last known save point\s+Before the trial/);
    assert.equal(await button(s, 'reload').count(), 0);
    await press(s, 'open');
    assert.match(await card(s), /Alchemo remembers\s+Stable readings, then the probe moving/);
    await press(s, 'read');
    const dead = await record(s);
    assert.equal(dead.world.holders.ryan.quantities.vitality, 0);
    assert.equal(dead.world.holders.alchemo.quantities.vitality, 0);
    assert.equal(dead.world.holders.rabbit_probe.place, 'firenze.bench');
    s = await persist(s, 'fatal-before-return');

    await press(s, 'reload');
    const returned = await record(s);
    assert.equal(returned.world.clock, live.world.clock);
    assert.equal(returned.world.holders.ryan.quantities.vitality, 1);
    assert.deepEqual(returned.world.holders.alchemo, live.world.holders.alchemo);
    assert.equal(returned.world.holders.rabbit_probe.place, 'firenze.chamber');
    assert.match(await card(s), /Inside the live trial[\s\S]*Live · hatch closed · alarm quiet[\s\S]*Alchemo remembers\s+Stable readings. He has seen no breach.[\s\S]*You remember\s+The probe moving, the alarm and the fatal breach/);
    assert.match(await card(s), /cannot tell what it remembers/);
    assert.equal(await button(s, 'reload').count(), 0);
    const sizes = [];
    for(const [width, height, size] of [[1920, 1080, 14], [1536, 864, 14], [1536, 864, 21]]) {
        sizes.push(await layout(s, width, height, size, `returned-${width}-${size}.jpg`));
    }
    await press(s, 'freeze');
    await press(s, 'verify');
    const result = await record(s);
    assert.match(await card(s), /Off · hatch closed · alarm quiet[\s\S]*Camera\s+Checked with Alchemo · no readable footage/);
    assert.equal(result.world.holders.rabbit_probe.place, 'firenze.chamber');
    assert.equal(await button(s, 'verify').count(), 0);
    s = await persist(s, 'settled-shutdown');
    await layout(s, 1920, 1080, 14, 'settled-1920.jpg');
    const finalSave = await snapshot(s);
    assert.equal(finalSave.capabilityRuns.runs.ryan, undefined);
    assert.equal(finalSave.expansion.actors.player.worldId, base.expansion.actors.player.worldId);
    assert.deepEqual(finalSave.inventories.person.main_character, base.inventories.person.main_character);
    assert.deepEqual([...new Set(await Promise.all(served))], [bundleSha256]);
    const errors = sessions.flatMap(session => session.errors.filter(entry => entry.kind === 'pageerror'));
    assert.deepEqual(errors, []);
    const proof = {bundleSha256, route:'Fresh Village → Capability runs → Ryan Romano · Firenze, 2018',
        source:'Held English, chapter 50, rr:36735:630893:p0029–p0062 and p0123–p0129',
        previousCheckpoint: night.snapshot.world.clock, cancelledAt: cancelled.world.clock,
        fatalAt: dead.world.clock, returnedAt: returned.world.clock, settledAt: result.world.clock,
        returned: {ryanAlive:true, alchemoAlive:true, alchemoRememberedStableReadings:true, alchemoRememberedBreach:false,
            powerLive:true, hatchClosed:true, alarmQuiet:true, probeInChamber:true, ryanRememberedBreach:true},
        siblingLifePreserved:true, transitions, sizes, errors};
    await writeFile(join(out,'proof.json'), JSON.stringify(proof,null,2) + '\n');
    console.log('Closed lab trial, restored people and readiness, settled shutdown, and transferred exact state.');
} finally {
    await Promise.allSettled(sessions.map(s => s.close()));
    await Promise.allSettled(origins.map(origin => origin.close()));
}
