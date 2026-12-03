import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session,VIEWPORT} from '../scripts/playtest/lib.mjs';
import {encodeSaveFile} from '../src/save_files.js';

const build=resolve(process.argv[2]||'.local/village-conflict/game');
const input=await readFile(process.argv[3]||'.lane-builds/village-native-watch-relay-20261125/mill-unlocked-earned.json');
const out=resolve(process.argv[4]||'.local/village-conflict/replay');
await mkdir(out,{recursive:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const wall=new Date(JSON.parse(input).saved_at.replace(' ','T').replaceAll('_',':')).getTime();
assert.ok(Number.isFinite(wall),'The earned save includes a wall timestamp.');
const bundleSha256=sha(await readFile(join(build,'dist/bundle.js')));
const server=await serve(build);
const sessions=[],servedBundles=[];
const snapshot=session=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const capture=(session,name)=>session.page.screenshot({path:join(out,name+'.png')});
const minute=save=>save['current time'].hour*60+save['current time'].minute;
const account=save=>({
    minute:minute(save),location:save['current location'],
    terms:save.absorb_local_life.parcelCommitment??null,
    parcels:save.absorb_local_life.parcelRuns,step:save.absorb_local_life.parcelStep,
    money:save.character.money,standing:save.character.reputation.Village,
    perception:save.levels.person.main_character.skill_xp.Perception??0,
    shifts:save.village_career.shifts,completed:save.village_career.completed,
    returned:save.village_career.returned,kit:save.village_career.loan?.status??null,
    activity:save.current_activity??null
});
const action=(session,id)=>session.page.locator(`[data-local-life-action="${id}"]`);
async function open(storageState) {
    const session=new Session({url:server.url+'?test_hooks=1',seed:87,wall,opTimeout:20000,
        hooks:{beforeOpen:context=>context.on('response',response=>{
            if(new URL(response.url()).pathname==='/dist/bundle.js')servedBundles.push(response.body().then(sha));
        })}});
    sessions.push(session);
    await session.start();
    await session.open(null,{storageState});
    return session;
}
async function ready(session) {
    await session.page.waitForFunction(()=>!!window.simulationTestHooks);
    await session.page.evaluate(()=>simulationTestHooks.pause());
    const play=session.page.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
}
async function importFile(session,bytes) {
    session.page.on('dialog',dialog=>dialog.accept());
    const navigation=session.page.waitForEvent('domcontentloaded');
    await session.page.locator('#saved_file_input').setInputFiles({name:'Village.txt',mimeType:'text/plain',buffer:Buffer.from(bytes)});
    await navigation;
    await ready(session);
}
async function roundTrip(session) {
    await session.page.locator('#save_button').click();
    const expected=account(await snapshot(session));
    await session.page.reload();
    await ready(session);
    assert.deepEqual(account(await snapshot(session)),expected);
    const download=session.page.waitForEvent('download');
    await session.page.locator('#save_to_file_button').click();
    const parts=[];
    for await(const part of await(await download).createReadStream())parts.push(part);
    await importFile(session,Buffer.concat(parts));
    assert.deepEqual(account(await snapshot(session)),expected);
}
async function local(session) {
    const panel=session.page.locator('#local_life_panel');
    if(!await panel.isVisible()){
        const back=session.page.locator('#center_mode_back');
        if(await back.isVisible())await back.click();
        await session.page.locator('.here-chip').filter({hasText:/^Local life/}).click();
    }
    const summary=panel.locator('summary');
    if(!await panel.evaluate(el=>el.open))await summary.click();
    return panel;
}
async function travel(session,id) {
    const destination=session.page.locator(`[data-nearby-verb="go:${id}"]`);
    if(!await destination.isVisible())await session.page.locator('[data-here-link="all"]').filter({visible:true}).first().click();
    await destination.click();
    await session.page.waitForFunction(target=>simulationTestHooks.snapshot()['current location']===target,id);
}
async function waitUntil(session,target) {
    const delta=target-minute(await snapshot(session));
    assert.ok(delta>=0,'The appointment is still ahead.');
    if(delta)await session.step(delta);
    assert.equal(minute(await snapshot(session)),target);
}
async function runPatrol(session) {
    await local(session);
    await action(session,'patrol_start').click();
    const started=account(await snapshot(session));
    assert.equal(started.kit,'active');
    assert.equal(started.activity.activity_id,'patrolling');
    assert.equal(started.terms.started,true);
    await session.step(5);
    await roundTrip(session);
    await session.step(115);
    const due=account(await snapshot(session));
    assert.equal(due.minute,started.minute+120);
    assert.equal(due.kit,'return_due');
    assert.equal(due.completed,started.completed+1);
    assert.equal(due.money,started.money+50);
    const shortcut=session.page.locator('#village_patrol_custody_link');
    if(await shortcut.isVisible())await shortcut.click();
    await session.page.locator('#village_return_kit').click();
    const returned=account(await snapshot(session));
    assert.equal(returned.returned,started.returned+1);
    assert.equal(returned.kit,null);
    return {started,due,returned};
}
async function handoff(session) {
    await local(session);
    const prior=account(await snapshot(session));
    await action(session,'parcel').click();
    const delivered=account(await snapshot(session));
    assert.equal(delivered.step,3);
    assert.equal(delivered.parcels,prior.parcels+1);
    assert.equal(delivered.money,prior.money+8);
    assert.equal(delivered.standing,prior.standing+3);
    assert.equal(delivered.perception,prior.perception+2);
    return delivered;
}
async function missEarlyPatrol(profile, accepted) {
    const session = await open(profile);
    const panel = await local(session);
    await action(session, 'patrol_move').click();
    await waitUntil(session, 675);
    const missed = account(await snapshot(session));
    assert.match(await panel.innerText(), /You missed Tessa’s 11:00–11:15 patrol start/);
    assert.equal(await action(session, 'patrol_start').count(), 0);
    assert.equal(missed.shifts, accepted.shifts);
    assert.equal(missed.money, accepted.money);
    assert.equal(missed.kit, null);
    await roundTrip(session);
    await local(session);
    await capture(session, 'missed-start');
    await action(session, 'patrol_release').click();
    const released = account(await snapshot(session));
    assert.equal(released.terms.patrol, null);
    assert.equal(released.terms.moved, true);
    assert.match(await panel.innerText(), /receipt today at 13:30–14:00/);
    await waitUntil(session, 810);
    const delivered = await handoff(session);
    assert.equal(delivered.money, accepted.money + 8);
    assert.equal(delivered.shifts, accepted.shifts);
    assert.equal(delivered.completed, accepted.completed);
    await roundTrip(session);
    await session.close();
    return {missed, released, delivered, roundTrips:['missed start', 'receipt delivered']};
}
try {
    assert.deepEqual(VIEWPORT,{width:1920,height:1080});
    const setup=await open();
    await importFile(setup,encodeSaveFile(input.toString()));
    const base=await snapshot(setup);
    assert.equal(base.locations['Infested field'].enemy_groups_killed,15);
    assert.equal(base.locations['Cave room'].enemy_groups_killed,25);
    assert.ok(base.availabilities.location['Eastern mill']&1);
    assert.equal(base.absorb_local_life.watchShifts,2);
    assert.equal(base.awayBank.bankedMinutes,0);
    console.log('Earned cave report imported.');
    await local(setup);
    await action(setup,'parcel').click();
    await travel(setup,'Eastern mill');
    await local(setup);
    await action(setup,'parcel').click();
    await travel(setup,'Village');
    await waitUntil(setup,615);
    await local(setup);
    await action(setup,'relay_appointment').click();
    const accepted=account(await snapshot(setup));
    assert.equal(accepted.step,2);
    assert.deepEqual(accepted.terms,{day:accepted.terms.day,patrol:null,moved:false,started:false});
    await setup.page.locator('#save_button').click();
    const profile=await setup.context.storageState();
    const saved=profile.origins.flatMap(origin=>origin.localStorage).find(row=>row.name==='save data');
    assert.ok(saved);
    await setup.close();
    console.log('Craftsman accepted a 12:00 handoff. Forking the saved terms.');

    const outcomes=[];
    for(const name of ['keep','move']){
        const session=await open(profile);
        assert.deepEqual(account(await snapshot(session)),accepted);
        const panel=await local(session);
        const conflict=await panel.innerText();
        assert.match(conflict,/Wend, the old craftsman, expects your receipt today at 12:00–12:30/i);
        assert.match(conflict,/Tessa’s 11:00–13:00 patrol overlaps the handoff/);
        assert.ok(await action(session,'parcel').isDisabled());
        if(name==='keep')await capture(session,'before-booking');
        await action(session,name==='keep'?'patrol_later':'patrol_move').click();
        const booked=account(await snapshot(session));
        assert.equal(booked.terms.patrol,name==='keep'?'later':'early');
        assert.equal(booked.terms.moved,name==='move');
        assert.equal(booked.money,accepted.money);
        const agreements=await panel.innerText();
        assert.match(agreements,name==='keep'?/Tessa expects you today at 13:00–13:15/:/Tessa expects you today at 11:00–11:15/);
        assert.match(agreements,name==='keep'?/receipt today at 12:00–12:30/:/receipt today at 13:30–14:00/);
        if(name==='move')assert.match(agreements,/Wend:.*I’ll be back at 13:30/);
        await capture(session,name+'-booked');
        await roundTrip(session);
        console.log(name,'booking restored');
        let patrol,delivered;
        if(name==='keep'){
            await waitUntil(session,720);
            delivered=await handoff(session);
            await waitUntil(session,780);
            patrol=await runPatrol(session);
        }else{
            await waitUntil(session,660);
            patrol=await runPatrol(session);
            await waitUntil(session,810);
            delivered=await handoff(session);
        }
        const final=account(await snapshot(session));
        assert.equal(final.money,accepted.money+58);
        assert.equal(final.parcels,accepted.parcels+1);
        assert.equal(final.completed,accepted.completed+1);
        assert.equal(final.returned,accepted.returned+1);
        await roundTrip(session);
        await local(session);
        assert.equal(await action(session,'patrol_start').count(),0);
        assert.equal(await action(session,'parcel').count(),0);
        await capture(session,name+'-settled');
        outcomes.push({name,conflict,agreements,booked,patrol,delivered,final,roundTrips:['booked','patrol in progress','both settled']});
        console.log(name,'settled',final);
        await session.close();
    }
    const missedStart = await missEarlyPatrol(profile, accepted);
    assert.ok(servedBundles.length>=4);
    assert.ok((await Promise.all(servedBundles)).every(bundle=>bundle===bundleSha256));
    const errors=sessions.flatMap(session=>session.errors.filter(entry=>entry.kind==='pageerror'));
    assert.deepEqual(errors,[]);
    await writeFile(join(out,'proof.json'),JSON.stringify({
        schema:'village-patrol-handoff-conflict/1',
        route:"Earn the Village mill route and carry its receipt. Book Tessa’s patrol and Wend’s handoff, then keep the original time, move the handoff and attend, or miss the earlier patrol and deliver at 13:30.",
        bundleSha256,viewport:VIEWPORT,earnedSaveSha256:sha(input),
        acceptedSaveSha256:sha(saved.value),accepted,outcomes,missedStart,errors
    },null,2)+'\n');
}catch(error){
    const session=sessions.at(-1);
    if(session?.page){
        await capture(session,'failure').catch(()=>{});
        console.error(session.errors,(await session.page.locator('body').innerText().catch(()=>'' )).slice(0,5500));
    }
    throw error;
}finally{
    for(const session of sessions)await session.close();
    await server.close();
}
