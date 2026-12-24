import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {openPanel} from '../scripts/fixture_browser.cjs';
import {serve} from '../scripts/perf/lib.mjs';
import {Session, VIEWPORT} from '../scripts/playtest/lib.mjs';

const build = resolve(process.argv[2] || '.local/harry-away-replay/game');
const output = resolve(process.argv[3] || '.local/harry-away-replay/replay');
await mkdir(output, {recursive: true});
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const bundleSha256 = hash(await readFile(join(build, 'dist/bundle.js')));
const castPath = 'private_packs/hp-cast/cast.json';
const castSha256 = hash(await readFile(join(build, castPath)));
const homeServer = await serve(build);
const importServer = await serve(build);
const initialWall = Date.UTC(2026, 11, 3, 14);
const eightHours = 8 * 60;
const P = 'book.hp.lead';
const summerJob = P + '.summer_routine.keep_household';
const train = P + '.arrive_school';
const sorting = P + '.sorting';
const sessions = [];
const assets = [];

async function start(server, wall, storageState) {
    const session = new Session({
        url: server.url + '?test_hooks=1', seed: 31, wall, opTimeout: 30000,
        hooks: {beforeOpen: context => context.on('response', response => {
            const path = new URL(response.url()).pathname;
            if (path === '/dist/bundle.js' || path === '/' + castPath) {
                assets.push(response.body().then(bytes => ({path, hash: hash(bytes)})));
            }
        })},
    });
    sessions.push(session);
    await session.start();
    await session.open(null, {storageState});
    session.page.on('dialog', dialog => dialog.accept());
    return session;
}

const snapshot = session => session.page.evaluate(() => simulationTestHooks.snapshot());
const clock = session => session.page.evaluate(() => simulationTestHooks.clock());
const project = session => session.page.evaluate(() => simulationTestHooks.project('hp'));
const bank = session => session.page.evaluate(() => simulationTestHooks.project('awayBank'));
const spendButton = session => session.page.locator('#away_bank_spend');
const digest = session => session.page.locator('#return_digest');
const summer = session => session.page.locator('[data-hp-summer]');
const action = (session, id) => session.page.locator(`[data-hp="${id}"]`);
const save = session => session.page.locator('#save_button').click();
const shot = (session, name) => session.page.screenshot({path: join(output, name + '.png')});

function facts(state) {
    const actor = state.expansion.actors.player;
    const jobs = state.expansion.simulation.jobs;
    return {
        minute: state.expansion.clock, banked: state.awayBank.bankedMinutes,
        patienceXp: state.levels.person.main_character.skill_xp.Patience,
        routineDue: jobs.find(job => job.commandId === summerJob)?.due ?? null,
        routineCompleted: actor.completed[summerJob] ?? 0,
        trainCompleted: actor.completed[train] ?? 0,
        sortingCompleted: actor.completed[sorting] ?? 0,
        atSchool: actor.facts['hp.lead.atSchool'] ?? false,
        house: actor.facts['hp.lead.house'] ?? null,
        place: state.expansion.simulation.people.player.location,
    };
}

async function readyAfterNavigation(session) {
    const play = session.page.locator('#loading_screen_play_button');
    await session.page.waitForFunction(() => !!window.simulationTestHooks &&
        (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
         document.getElementById('loading_screen')?.style.visibility === 'hidden'));
    await session.page.evaluate(() => simulationTestHooks.pause());
    if (await play.isVisible()) await play.click({force: true});
}

async function playNext(session) {
    const id = (await project(session)).arc.next?.id;
    assert.ok(id, 'next earned Harry action');
    const button = action(session, id);
    assert.equal(await button.isEnabled(), true, id + ': ' + await button.locator('..').innerText());
    await button.click();
    const state = await snapshot(session);
    const due = state.expansion.simulation.jobs.find(job => job.actorId === 'player' && job.commandId === id)?.due;
    if (due !== undefined) {
        await session.page.evaluate(n => simulationTestHooks.workTicks(n), due - state.expansion.clock);
        assert.equal(await clock(session), due, 'native duration for ' + id);
    }
    return id;
}

async function spendOneHour(session) {
    const before = await bank(session);
    const startMinute = await clock(session);
    await session.page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
    const button = spendButton(session);
    assert.match(await button.innerText(), /^Play (just 1 h|1 h of banked time)$/);
    await button.click();
    await session.page.waitForFunction(balance => {
        const next = simulationTestHooks.project('awayBank');
        return !next.busy && (next.bankedMinutes < balance || !!next.lastSpend);
    }, before.bankedMinutes, {polling: 250, timeout: 120000});
    const after = await bank(session);
    assert.equal(after.lastSpend, 'Spent 1 h of banked time.');
    assert.equal(before.bankedMinutes - after.bankedMinutes, 60);
    assert.equal(await clock(session) - startMinute, 60);
    return after.bankedMinutes;
}

try {
    const home = await start(homeServer, initialWall);
    assert.equal((await snapshot(home))['current location'], 'Village');
    assert.equal((await bank(home)).bankedMinutes, 0);
    await openPanel(home.page, 'beginning');
    await home.page.getByRole('combobox', {name: 'Optional world and life'}).selectOption(P);
    await home.page.locator('[data-structured-begin="begin"]').click();
    await openPanel(home.page, 'hp');

    const householdSteps = [];
    while ((await project(home)).arc.next?.id !== train) {
        assert.ok(householdSteps.length < 60, 'Harry’s household route reaches his train');
        householdSteps.push(await playNext(home));
    }
    assert.equal(householdSteps.length, 56);
    assert.equal(await action(home, train).isDisabled(), true);
    await home.page.locator('[data-hp-summer-action="adopt"]').click();

    // Setup only: move the earned world by native ticks to the same phase of the
    // 120-minute summer cadence as the last eight hours before the term starts.
    const remaining = (await project(home)).summer.remaining;
    const setupMinutes = remaining - eightHours;
    assert.ok(setupMinutes > 120);
    await home.step(setupMinutes % 120);
    await home.page.locator('[data-hp-summer-action="start"]').click();
    await home.page.evaluate(ticks => simulationTestHooks.workTicks(ticks), Math.floor(setupMinutes / 120));
    const checkpoint = facts(await snapshot(home));
    assert.equal(checkpoint.routineDue - checkpoint.minute, eightHours);
    assert.equal(checkpoint.routineCompleted, 0);
    assert.equal(checkpoint.banked, 0);
    assert.match(await summer(home).innerText(), /8 h until then/);
    await save(home);
    const browserSave = await home.context.storageState();
    const savedEntry = browserSave.origins.flatMap(origin => origin.localStorage).find(row => row.name === 'save data');
    assert.ok(savedEntry, 'the visible Save created the browser profile');
    const checkpointSha256 = hash(savedEntry.value);
    await home.close();
    console.log('Earned household checkpoint at ' + checkpoint.minute);

    const returnWall = initialWall + eightHours * 60000;
    const returned = await start(homeServer, returnWall, browserSave);
    await openPanel(returned.page, 'hp');
    assert.deepEqual(facts(await snapshot(returned)), {...checkpoint, banked: eightHours});
    assert.deepEqual((await bank(returned)).lastReturn, {minutes: eightHours, banked: eightHours, dropped: 0});
    assert.match(await digest(returned).innerText(), /You were away 8 h\. 8 h banked to play/);
    assert.equal(await action(returned, train).isDisabled(), true);
    await returned.page.locator('.return-digest-bank-how').evaluateAll(folds => folds.forEach(fold => { fold.open = true; }));
    const bankPosition = await spendButton(returned).evaluate(button => {
        const recap = button.closest('#return_digest');
        const report = document.getElementById('message_log_div').getBoundingClientRect();
        const bounds = button.getBoundingClientRect();
        const groups = recap.querySelector('.return-digest-groups');
        return {
            spendAboveHistory: !!(button.compareDocumentPosition(groups) & Node.DOCUMENT_POSITION_FOLLOWING),
            spendInitiallyInView: bounds.top >= report.top && bounds.bottom <= report.bottom,
        };
    });
    await spendButton(returned).scrollIntoViewIfNeeded();
    await shot(returned, 'eight-hours-banked');
    const returnedText = await digest(returned).locator('.return-digest-bank').innerText();
    const balances = [];
    for (let i = 0; i < 7; i++) balances.push(await spendOneHour(returned));
    const partial = facts(await snapshot(returned));
    assert.equal(partial.routineDue - partial.minute, 60);
    assert.equal(partial.banked, 60);
    assert.equal(await action(returned, train).isDisabled(), true);
    const lockedText = await summer(returned).innerText();
    assert.match(lockedText, /1 h until then/);
    await shot(returned, 'seven-hours-train-locked');

    balances.push(await spendOneHour(returned));
    const finished = facts(await snapshot(returned));
    assert.deepEqual(finished, {
        ...checkpoint, minute: checkpoint.routineDue, banked: 0, routineDue: null, routineCompleted: 1,
        patienceXp: finished.patienceXp,
    });
    const patienceXpGained = Math.round(finished.patienceXp - checkpoint.patienceXp);
    assert.equal(patienceXpGained, 48);
    const finalSpend = returned.page.locator('.return-digest-keys .return-digest-status');
    const finalSpendText = await finalSpend.innerText();
    assert.equal(finalSpendText, 'Spent 1 h of banked time.');
    const departureText = await summer(returned).innerText();
    assert.match(departureText, /It is 1 September\. Take the train to Hogwarts when you are ready\./);
    assert.equal(await spendButton(returned).isDisabled(), true);
    const trainButton = action(returned, train);
    assert.equal(await trainButton.isEnabled(), true);
    const trainQuote = await trainButton.innerText();
    assert.match(trainQuote, /Take the train to Hogwarts.*8 h/s);
    await finalSpend.scrollIntoViewIfNeeded();
    await shot(returned, 'departure-choice-unlocked');
    assert.equal(await playNext(returned), train);
    const arrived = facts(await snapshot(returned));
    assert.equal(arrived.minute - finished.minute, 480);
    assert.equal(arrived.trainCompleted, 1);
    assert.equal(arrived.atSchool, true);
    const sortingSteps = [];
    while (!(await project(returned)).school.house) {
        assert.ok(sortingSteps.length < 8, 'the earned school arrival leads to Sorting');
        sortingSteps.push(await playNext(returned));
    }
    assert.equal(sortingSteps.at(-1), sorting);
    const sorted = facts(await snapshot(returned));
    assert.deepEqual(
        [sorted.banked, sorted.routineCompleted, sorted.trainCompleted, sorted.sortingCompleted, sorted.house],
        [0, 1, 1, 1, 'gryffindor'],
    );
    assert.equal(sorted.atSchool, true);
    assert.equal(await action(returned, train).count(), 0);
    assert.equal(await action(returned, sorting).count(), 0);
    await shot(returned, 'sorted-at-hogwarts');
    await save(returned);
    await returned.page.reload();
    await readyAfterNavigation(returned);
    assert.deepEqual(facts(await snapshot(returned)), sorted);

    const download = returned.page.waitForEvent('download');
    await returned.page.locator('#save_to_file_button').click();
    const exportBytes = [];
    for await (const piece of await (await download).createReadStream()) exportBytes.push(piece);
    const imported = await start(importServer, returnWall);
    assert.notEqual(new URL(imported.page.url()).origin, new URL(returned.page.url()).origin);
    assert.equal((await snapshot(imported))['current location'], 'Village');
    const navigation = imported.page.waitForEvent('domcontentloaded');
    await imported.page.locator('#saved_file_input').setInputFiles({
        name: 'harry-away-export.txt', mimeType: 'text/plain', buffer: Buffer.concat(exportBytes),
    });
    await navigation;
    await readyAfterNavigation(imported);
    await openPanel(imported.page, 'hp');
    assert.deepEqual(facts(await snapshot(imported)), sorted);
    assert.equal(await action(imported, train).count(), 0);
    assert.equal(await action(imported, sorting).count(), 0);
    await shot(imported, 'fresh-origin-import');
    const errors = sessions.flatMap(session => session.errors);
    assert.deepEqual(errors.filter(error => error.kind === 'pageerror' || !/Failed to load resource/.test(error.text)), []);
    const served = await Promise.all(assets);
    for (const [path, sha256] of [['/dist/bundle.js', bundleSha256], ['/' + castPath, castSha256]]) {
        assert.ok(served.filter(asset => asset.path === path).length >= 4, 'served ' + path + ' across boots');
        assert.deepEqual([...new Set(served.filter(asset => asset.path === path).map(asset => asset.hash))], [sha256]);
    }
    const proof = {
        status: 'browser-verified', route: 'Normal Village entry into Harry’s lead life with the local cast supplement',
        bundleSha256, castSha256, checkpointSha256, viewport: VIEWPORT, householdSteps: householdSteps.length,
        wallMinutesAway: eightHours, bankBalances: balances, patienceXpGained,
        checkpoint, partial, finished, arrived, sortingSteps, sorted,
        shown: {returnedText, lockedText, departureText, finalSpendText, trainQuote, bankPosition},
        persistence: {saveReload: true, literalExport: true, literalImport: true, freshImportOrigin: true,
            onceOnlyTrainAndSorting: true, zeroBankRestored: true},
        pageErrors: errors.filter(error => error.kind === 'pageerror'),
    };
    await writeFile(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n');
    console.log(JSON.stringify(proof, null, 2));
} finally {
    await Promise.all(sessions.map(session => session.close()));
    await Promise.all([homeServer.close(), importServer.close()]);
}
