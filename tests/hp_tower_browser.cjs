// node scripts/slot_run.mjs --kind browser -- node tests/hp_tower_browser.cjs BUILD WED_2250_JSON OUT [route]
// Use the disposable Wednesday hall fixture before opening the timetable. No edits to its clock or stock.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {launchChrome, advanceGameMinutes} = require('../scripts/ui_helpers.cjs');
const {serveCheckout, openFixture, openPanel} = require('../scripts/fixture_browser.cjs');
const [root, fixture, out, route] = process.argv.slice(2);
if (!root || !fixture || !out) throw Error('Supply isolated build, Wednesday 22:50 fixture and output directory.');
const routes = ['restart', 'join', 'stop', 'late', 'retry'];
if (route) assert.ok(routes.includes(route));
const text = fs.readFileSync(fixture, 'utf8');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const bundle = digest(fs.readFileSync(path.join(root, 'dist/bundle.js')));
const tower = page => page.locator('[data-hp-school-group="tower"]');
const day = page => page.locator('[data-hp-school-day]');
const hall = 'book.hp.lead.school_hall';
const button = (page, name) => day(page).getByRole('button', {name}).first();
const state = page => page.evaluate(() => {
    const s = simulationTestHooks.snapshot(), e = s.expansion, knowledge = e.simulation.knowledge.player;
    const count = kind => s.inventories.person.main_character[JSON.stringify({id:'book.hp.lead.day.'+kind+'.astronomy'})]?.count || 0;
    return {at:e.simulation.people.player.location, minutes:e.clock - knowledge['book.hp.lead.opening'].at + 480 - 67*1440,
        arrival:knowledge['book.hp.lead.tower.arrival']?.at, notes:count('notes'), set:count('set'), marked:count('marked'),
        jobs:e.simulation.jobs.filter(j=>j.actorId==='player').map(j=>j.commandId)};
});

async function play(page, school=true) {
    await page.locator('#loading_screen_play_button').waitFor({state:'visible'});
    await page.evaluate(()=>simulationTestHooks.pause());
    await page.locator('#loading_screen_play_button').click();
    if(school) await openPanel(page,'hp');
}

async function run(browser, name) {
    let server, context, page;
    const errors = [], loads = [], steps = [], origins = [];
    const close = async () => { await context?.close(); server?.close(); };
    async function fresh(file) {
        server = await serveCheckout(path.resolve(root));
        origins.push(server.base);
        context = await browser.newContext({viewport:{width:1366,height:768},acceptDownloads:true});
        page = await context.newPage();
        await context.route('**/robots.txt', r=>r.fulfill({status:200,body:'fixture'}));
        page.on('dialog', d=>d.accept());
        page.on('pageerror', e=>errors.push(e.message));
        page.on('response', r=>{
            if(new URL(r.url()).pathname==='/dist/bundle.js') loads.push(r.body().then(digest).catch(e=>e.message));
        });
        page.setDefaultTimeout(90000);
        if (!file) {
            await openFixture(page,{base:server.base,name:'school',text});
            await openPanel(page,'hp');
        } else {
            await page.goto(server.base+'/?test_hooks=1');
            await play(page,false);
            const nav = page.waitForEvent('domcontentloaded');
            await page.locator('#saved_file_input').setInputFiles(file);
            await nav;
            await play(page);
        }
    }
    async function capture(label, expected) {
        const status = (await tower(page).innerText()).replace(/\s+/g,' ');
        const row = {label,status,...await state(page)};
        console.log(name,JSON.stringify(row));
        if (expected) assert.match(status,expected);
        steps.push(row);
        for (const [width,height] of [[1920,1080],[1366,768]]) {
            await page.setViewportSize({width,height});
            await tower(page).scrollIntoViewIfNeeded();
            await page.screenshot({path:path.join(out,name+'-'+label+width+'.png')});
        }
        return row;
    }
    async function act(label, minutes=0) {
        const control = button(page,label);
        assert.ok(await control.isEnabled(),label);
        await control.press('Enter');
        if (minutes) await advanceGameMinutes(page,minutes);
    }
    async function roundTrip(expected) {
        const before = await state(page);
        await page.locator('#save_button').click();
        await page.reload();
        await play(page);
        assert.deepEqual(await state(page),before);
        await capture('reload',expected);
        const file = path.resolve(out,name+'.txt'), download=page.waitForEvent('download');
        await page.locator('#save_to_file_button').click();
        await (await download).saveAs(file);
        await close();
        await fresh(file);
        assert.notEqual(origins[0],origins[1]);
        assert.deepEqual(await state(page),before);
        await capture('import',expected);
    }
    try {
        await fresh();
        const start=await state(page);
        assert.equal(start.at,hall);
        assert.equal(start.minutes,1370);
        assert.deepEqual([start.notes,start.set,start.marked],[0,0,0]);
        await act('Open your school timetable');
        await act('Take the tower stairs');
        const late=name==='late', stop=name==='stop', complete=name==='join' || name==='retry';
        if (late) await advanceGameMinutes(page,16);
        await capture('start',late ? /23:16.*closed/ : /23:00.*still enter/);
        await act('Climb to Astronomy',10);
        const arrival=await capture('stairs',late ? /closed the door/ : /Join by 23:15/);
        assert.equal(arrival.at,'book.hp.lead.tower.landing');
        assert.equal(arrival.minutes,1380+(late?16:0));
        const join=()=>button(page,'Join Astronomy');
        if (!late) {
            if(name==='restart') {
                await act('Join Astronomy',1);
                await act('Stop work');
                const stopped=await capture('stopped',/Join by 23:15/);
                assert.ok(await join().isEnabled());
                assert.deepEqual([stopped.notes,stopped.set,stopped.jobs],[0,0,[]]);
            }
            await advanceGameMinutes(page,name==='restart'?14:15);
            await capture('last',/Last minute to join/);
            assert.ok(await join().isEnabled());
            if (stop || name==='join') await act('Join Astronomy');
            await advanceGameMinutes(page,1);
            if (stop || name==='join') {
                const active=await capture('active',/Astronomy in progress/);
                assert.doesNotMatch(active.status,/missed|closed|No class notes/);
                assert.equal(active.notes,0);
                if (stop) await act('Stop work');
                else {
                    const running=await state(page);
                    await page.locator('#save_button').click();
                    await page.reload();
                    await play(page);
                    assert.deepEqual(await state(page),running);
                    await capture('resumed',/Astronomy in progress/);
                    await advanceGameMinutes(page,59);
                }
            }
        }
        const result = late ? /closed the door/ : name==='join' ? /You finished Astronomy/ : /Entry closed at 23:15/;
        const outcome = await capture('outcome',result);
        assert.ok(await join().isDisabled());
        assert.equal(outcome.minutes,name==='join'?1455:1396);
        assert.equal(outcome.notes,name==='join'?1:0);
        assert.deepEqual(outcome.jobs,[]);
        await act('Return to the Great Hall',10);
        const back=await capture('hall',result);
        assert.equal(back.at,hall);
        assert.equal(back.notes,back.set);
        assert.doesNotMatch(back.status,/Enter by|waved you in|let you in/);
        await roundTrip(result);
        if (name==='retry') {
            // Still the same pupil, crossing the entire week on native ticks.
            const next=1370+7*1440;
            for(let left=next-back.minutes; left>0; left-=360) {
                await advanceGameMinutes(page,Math.min(360,left));
                console.log('next class in',Math.max(0,left-360),'minutes');
            }
            const second=await capture('week',/23:00.*still enter/);
            assert.equal(second.minutes,next);
            assert.doesNotMatch(second.status,/Last climb|missed|closed/);
            await act('Climb to Astronomy',10);
            await act('Join Astronomy',60);
            await capture('learned',/You finished Astronomy/);
            await act('Return to the Great Hall',10);
        }
        if (complete) {
            await act('Write your Astronomy homework',60);
            const done=await capture('written');
            assert.deepEqual([done.notes,done.set,done.marked],[1,0,1]);
        }
        assert.deepEqual(errors,[]);
        const loaded=await Promise.all(loads);
        assert.ok(loaded.length>=4);
        assert.deepEqual([...new Set(loaded)],[bundle]);
        fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({name,bundle,fixture:digest(text),origins,loaded,steps,errors},null,2));
        console.log('PASS',name,bundle);
    } finally { await close(); }
}
(async()=>{
    fs.mkdirSync(out,{recursive:true});
    const browser=await launchChrome();
    try { for (const name of route ? [route] : routes) await run(browser,name); }
    finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
