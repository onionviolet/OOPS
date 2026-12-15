// node tests/farm_order_browser.mjs BUILD SAVE PREFIX [deliver] [width height px]
// Input is an isolated copy. This replay never changes the starting count.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';

const [build,input,out,mode='deliver',width='1920',height='1080',px]=process.argv.slice(2);
assert.ok(build&&input&&out);
const raw=await readFile(input,'utf8'),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const browser=await launchChrome(),hosts=[],errors=[],timeout=120000;
let p;
const q=s=>p.locator(s);
const snapshot=()=>p.evaluate(()=>simulationTestHooks.snapshot());
const key=async b=>{
    if(typeof b==='string')b=q(b);
    assert.ok(await b.isVisible(),String(b));
    await b.press('Enter');await p.waitForTimeout(250);
};
const hit=b=>b.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const order=s=>s.quests['Bonemeal delivery'];
const bag=s=>s.inventories.person.main_character;
const packs=s=>bag(s)[JSON.stringify({id:'Bonemeal'})]?.count||0;
const other=s=>hash(Object.entries(bag(s)).filter(([key])=>JSON.parse(key).id!=='Bonemeal').map(([k,v])=>[k,v.count]).sort());
const state=s=>({
    where:s['current location'],packs:packs(s),money:s.character.money,town:s.character.reputation.Town??0,
    xp:s.character.xp.total_xp,order:order(s),first:s.availabilities.action.bonemeal1,again:s.availabilities.action.bonemeal2,
    other:other(s),wear:hash(Object.entries(s.character.equipment).map(([slot,v])=>[slot,v?.inventory_key])),
    method:hash(s.expansion.actors.player.facts['mender.method.fold']),receipts:hash(s.work_ledger.receipts),
    skill:s.levels.person.main_character.skill_xp.Crafting,attempts:s.total_crafting_attempts
});
async function snap(name){
    await p.mouse.move(3,3);await p.waitForTimeout(300);
    await p.screenshot({path:out+'-'+name+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' fits the page');
}
async function enter(){
    await p.waitForFunction(()=>window.simulationTestHooks,null,{timeout});
    await p.evaluate(()=>simulationTestHooks.pause());
    const play=q('#loading_screen_play_button:not(.none_display)');
    if(await play.isVisible())await key(play);
    if(await q('#hero_creation_panel_confirmation').isVisible())await q('#hero_creation_panel_confirmation').click();
    await q('#main_content.workspace-active').waitFor();
    await p.evaluate(()=>document.fonts.ready);
    if(px){
        await q('#workspace_navigation select').first().selectOption('customization');
        await key('[data-text-size-preset="'+px+'"]');
        await p.waitForFunction(size=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===size,+px);
        if(await q('#center_mode_back').isVisible())await key('#center_mode_back');
    }
    console.log('PLAY',p.url(),mode,width,height,px||'default');
}
async function start(data){
    const host=await serve(build);hosts.push(host);
    p=await browser.newPage({viewport:{width:+width,height:+height}});
    p.setDefaultTimeout(timeout);
    p.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message.slice(0,164));});
    if(data)await p.addInitScript(bytes=>{if(!localStorage.getItem('save data'))localStorage.setItem('save data',bytes);},data);
    await p.goto(host.url+'?test_hooks=1',{timeout});await enter();
}
async function proof(name){
    const save=await snapshot(),s=state(save);
    console.log(name,s.where,s.packs,'packs',s.money,'W',s.town,'Town',s.xp,'XP',s.order?.is_finished?'finished':'open',s.other.slice(0,9));
    await writeFile(out+'-'+name+'.json',JSON.stringify(save));
    return s;
}
async function returned(expected){
    const url=p.url(),file=out+'-export.txt';
    if(await q('#center_mode_back').isVisible())await key('#center_mode_back');
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.reload({timeout});await enter();
    assert.deepEqual(await proof('reload'),expected);
    await snap('reload');
    const down=p.waitForEvent('download',{timeout});
    await q('#save_to_file_button').click();await (await down).saveAs(file);
    await p.close();await start();
    assert.notEqual(new URL(p.url()).origin,new URL(url).origin);
    assert.equal(packs(await snapshot()),0,'other origin is fresh');
    const nav=p.waitForEvent('domcontentloaded',{timeout});
    await q('#saved_file_input').setInputFiles(file);
    await nav;await enter();
    assert.deepEqual(await proof('import'),expected);
    await snap('import');
}
const give=n=>q('[data-location_action=bonemeal'+n+']');
const talk=async()=>{
    const who=q('[data-nearby-verb="talk:farmSupervisor"]');
    if(!await who.isVisible()&&await q('[data-board-group=people]').isVisible())await key('[data-board-group=people]');
    await key(who);
};
async function handoff(){
    const before=await proof('before');
    assert.equal(before.where,'Town farms');
    assert.ok(before.order.is_active);
    await talk();await snap('talk');
    assert.ok(await hit(q('#center_mode_back')),'Back to Town farms');
    console.log('first offer in view',await hit(give(1)));
    await key(give(1));await snap('first');
    const first=await proof('first');
    if(before.packs<50){
        assert.deepEqual(first,before,'a short order leaves everything in hand');
        assert.ok(await give(1).isVisible());
        return;
    }
    assert.equal(first.packs,before.packs-50);
    assert.equal(first.money,before.money+6000);
    assert.equal(first.town,before.town+40);
    assert.ok(first.xp>before.xp);
    assert.ok(first.order.is_finished&&!first.order.is_active);
    for(const k of ['other','wear','method','skill','attempts','receipts'])assert.deepEqual(first[k],before[k],k);
    assert.equal(await give(1).count(),0,'first order is settled');
    await key('[data-topic-id="more bonemeal"]');await snap('repeat');
    let last=await proof('asked');
    assert.equal(last.packs,first.packs);
    assert.equal(last.money,first.money);
    if(last.packs>=50){
        await key(give(2));await snap('second');
        const second=await proof('second');
        assert.deepEqual(second,{...last,packs:last.packs-50,money:last.money+2500},'the next order has its own price');
        last=second;
    }
    assert.ok(last.packs<50);
    await key(give(2));await snap('short');
    assert.deepEqual(await proof('short'),last,'a repeat needs a fresh fifty');
    await returned(last);
    await talk();await snap('revisit');
    assert.equal(await give(1).count(),0,'no initial reward replay');
    await key(give(2));
    assert.deepEqual(await proof('revisit'),last,'cannot pay with the spent packs after return');
}
try{
    await start(raw);await snap('start');
    if(mode==='deliver')await handoff();
    else throw Error('Unknown mode '+mode);
    assert.deepEqual(errors,[]);
    console.log('PASS',mode);
}catch(error){
    if(p&&!p.isClosed())await snap('failure').catch(()=>{});
    throw error;
}finally{
    await browser.close();
    for(const host of hosts)await host.close();
}
