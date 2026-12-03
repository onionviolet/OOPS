// From an empty browser to a paid or completed ordinary action, using only the
// native controls to enter, act, save, export and import. The clock is the only
// test-assisted mechanic.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve, join} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {VIEWPORT} from '../scripts/playtest/lib.mjs';

const {launchChrome} = createRequire(import.meta.url)('../scripts/ui_helpers.cjs');
const build = resolve(process.argv[2] || '.');
const output = resolve(process.argv[3] || '.local/m3-new-game-lives');
await mkdir(output,{recursive:true});
const scratch = await mkdtemp(join(output, '..', 'm3-literal-export-'));
const browser = await launchChrome();
const server = await serve(build);
const errors = [];
const checks = [];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const snap = page => page.evaluate(() => simulationTestHooks.snapshot());
const stock = save => save.inventories.person.main_character;
const itemCount = (save, id) => stock(save)[JSON.stringify({id})]?.count || 0;
const play = page => page.locator('#loading_screen_play_button');
const chooser = page => page.locator('#launch_life_choice');
const keeperPanel = page => page.getByRole('combobox', {name:'Other known panels'}).selectOption('beginning');
const keeperButton = (page, id) => page.locator(`[data-structured-action="book.ri.keeper.${id}"]`);
const tingenButton = (page, id) => page.locator(`[data-lotm="book.lotm.${id}"]`);

async function waitForGame(page) {
    await page.waitForFunction(() => !!window.simulationTestHooks, null, {timeout:60000});
    await page.evaluate(() => simulationTestHooks.pause());
}
async function blankPage({testClock = true} = {}) {
    const context = await browser.newContext({viewport:VIEWPORT, acceptDownloads:true});
    // Both selected starts use public content, even when a private cast is installed.
    await context.route('**/private_packs/manifest.json', route => route.fulfill({json:{schema:1,packs:[]}}));
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(testClock ? server.url + '?test_hooks=1' : server.url);
    if(testClock)await waitForGame(page);
    return {context, page};
}
async function start(page, seat, suffix) {
    assert.equal(await chooser(page).count(), 1);
    await chooser(page).locator('summary').click();
    assert.equal(await chooser(page).getByRole('option').count(), 3);
    await chooser(page).getByRole('combobox', {name:'Starting life'}).selectOption(seat);
    await page.screenshot({path:join(output, suffix + '-launch.jpg')});
    if(seat==='tingen') {
        await page.setViewportSize({width:1366,height:768});
        await chooser(page).getByText('First duty',{exact:true}).scrollIntoViewIfNeeded();
        assert.equal(await chooser(page).getByText('First duty',{exact:true}).isVisible(),true);
        await page.setViewportSize(VIEWPORT);
    }
    await play(page).click();
    await play(page).waitFor({state:'hidden'});
    assert.equal(await chooser(page).count(), 0);
}
async function resume(page) {
    await waitForGame(page);
    assert.equal(await chooser(page).count(), 0, 'existing saved lives bypass fresh choices');
    if(await play(page).isVisible())await play(page).click();
}
async function finishWork(page, minutes) {
    const before = await snap(page);
    assert.equal(before.expansion.simulation.jobs[0].due - before.expansion.clock, minutes);
    await page.evaluate(n => advanceTicks(n, {render:true}), minutes);
    const after = await snap(page);
    assert.equal(after.expansion.clock - before.expansion.clock, minutes);
    return after;
}
async function persist(page, name, state) {
    const before = state(await snap(page));
    await page.locator('#save_button').click();
    await page.reload();
    await resume(page);
    assert.deepEqual(state(await snap(page)), before, 'reload preserves the seat and paid result');
    const download = page.waitForEvent('download');
    await page.locator('#save_to_file_button').click();
    const file = join(scratch, name + '.txt');
    await (await download).saveAs(file);
    const {context, page:imported} = await blankPage();
    const navigation = imported.waitForEvent('domcontentloaded');
    await imported.locator('#saved_file_input').setInputFiles(file);
    await navigation;
    await resume(imported);
    assert.deepEqual(state(await snap(imported)), before, 'literal import preserves the seat and paid result');
    await context.close();
    return {state:before, exportSha256:sha(await readFile(file)), reload:true, literalImport:true};
}

try {
    const bundleSha256 = sha(await readFile(join(build, 'dist/bundle.js')));
    assert.equal(sha(Buffer.from(await (await fetch(new URL('dist/bundle.js',server.url))).arrayBuffer())), bundleSha256);
    {
        const {context, page} = await blankPage({testClock:false});
        const summary = chooser(page).locator('summary');
        await summary.click();
        assert.deepEqual(await chooser(page).getByRole('option').allTextContents(), [
            'Village',
            'Lord of the Mysteries · inherit a Tingen clerk’s life',
            'Reverend Insanity · local Gu keeper',
        ]);
        assert.equal(await page.evaluate(() => !!window.simulationTestHooks), false);
        await context.close();
    }
    {
        const {context, page} = await blankPage();
        assert.equal(await chooser(page).getAttribute('open'), null);
        await play(page).click();
        const save = await snap(page);
        assert.equal(save['current location'], 'Village');
        assert.equal(itemCount(save,'Stale bread'), 5);
        await page.locator('#save_button').click();
        await page.reload();
        await resume(page);
        assert.equal((await snap(page))['current location'], 'Village');
        checks.push({route:'Plain PLAY', at:'Village', staleBread:5, existingSaveBypassesChooser:true});
        await context.close();
    }
    {
        const {context, page} = await blankPage();
        await start(page, 'tingen', 'tingen');
        let save = await snap(page);
        assert.equal(save.expansion.lotm.entry.method, 'crossing');
        assert.equal(save.expansion.lotm.entry.leftBehind.money, 0);
        assert.equal(save.character.name, 'Alfred Miller');
        assert.equal(itemCount(save,'Stale bread'), 0);
        assert.equal(save.character.money,480);
        assert.equal(save.life_record.observed.crossings[save.expansion.actors.player.worldId],0);
        assert.equal(Object.values(save.continuation.lives).length, 1, 'no previous Village life exists');
        await page.locator('[data-nearby-verb="lotm-workroom"]').click();
        await tingenButton(page,'report_in').click();
        await page.getByRole('tab',{name:/Work & merit/}).click();
        await tingenButton(page,'merit_case_file_copy').click();
        save = await finishWork(page,30);
        assert.equal(await page.locator('[data-lotm-merit-balance]').getAttribute('data-lotm-merit-balance'),'1');
        await page.screenshot({path:join(output, 'tingen-work.jpg')});
        const state = s => ({
            profile:s.expansion.lotm.entryProfile,
            entry:s.expansion.lotm.entry,
            money:s.character.money,
            completed:s.expansion.actors.player.completed['book.lotm.merit_case_file_copy'],
            jobs:s.expansion.simulation.jobs.length,
        });
        checks.push({route:'Inherit a Tingen clerk’s life → report → copy a file', minutes:30, merit:1,
            ...await persist(page, 'tingen', state)});
        await context.close();
    }
    {
        const {context, page} = await blankPage();
        await start(page, 'book.ri.keeper', 'gu');
        const startSave = await snap(page);
        assert.equal(startSave.content_packs.structured.startId, 'book.ri.keeper.start');
        assert.equal(itemCount(startSave,'book.ri.keeper.stone'), 3);
        assert.equal(itemCount(startSave,'Stale bread'), 0);
        assert.equal(startSave.character.money, 0);
        assert.equal(startSave.continuation, undefined);
        assert.equal(startSave.life_record.observed.crossings[startSave.expansion.actors.player.worldId],0);
        assert.doesNotMatch(await page.locator('#message_log_div').innerText(),/Across the Threshold|Connection baseline could not/);
        await keeperPanel(page);
        await keeperButton(page,'chores').click();
        const save = await finishWork(page,120);
        assert.equal(itemCount(save,'book.ri.keeper.stone'), 4);
        await page.screenshot({path:join(output, 'gu-work.jpg')});
        const state = s => ({
            origin:((r)=>({pack:r.packId,start:r.startId,contentHash:r.contentHash,snapshotHash:r.snapshotHash,instance:r.instanceId}))(s.content_packs.structured),
            stones:itemCount(s,'book.ri.keeper.stone'),
            chores:s.expansion.simulation.knowledge.player['book.ri.keeper.chore'],
            jobs:s.expansion.simulation.jobs.length,
        });
        checks.push({route:'Local Gu keeper → clan Gu house chores', minutes:120, stonesEarned:1,
            ...await persist(page, 'gu', state)});
        await context.close();
    }
    assert.deepEqual(errors,[]);
    const receipt = {bundleSha256, viewport:VIEWPORT, publicLaunchWithoutHooks:true, openingTermsReachableAt:'1366x768', checks, pageErrors:errors};
    await writeFile(join(output,'proof.json'), JSON.stringify(receipt,null,2) + '\n');
    console.log(JSON.stringify(receipt,null,2));
} finally {
    await browser.close();
    await server.close();
    await rm(scratch,{recursive:true,force:true});
}
