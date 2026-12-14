// Run with node scripts/slot_run.mjs --kind browser -- node tests/hp_pupil_browser.mjs BUILD OUT [mode] [prior OUT]
// First run "life" from PLAY. The other routes branch from its verified school saves. No save edits.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {hpSchoolCalendar} from '../src/book_world_hp_facts.js';
import {drillRoutes,playDrill} from './hp_rack_drill_browser.mjs';

const [source,target,mode='life',prior=target]=process.argv.slice(2);
const routes=['life','late','glass','keep','short','both','fit','method','sequence','old',...drillRoutes];
assert.ok(source&&target&&routes.includes(mode),'Supply isolated build, output directory and optional route.');
const root=resolve(source), out=resolve(target), saves=join(out,'saves');
await mkdir(saves,{recursive:true});
const P='book.hp.school.',E=P+'assessed_repair',test='assessed_repair.assessment',give='assessed_repair.contribution';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const files=['/dist/bundle.js','/style.css','/styles/action_legibility.css'];
const expected=Object.fromEntries(await Promise.all(files.map(async file=>[file,hash(await readFile(join(root,file)))])));
const first=await serve(root),loads=[],frames=[],origins=[first.url];
const game=new Session({url:first.url+'?test_hooks=1',seed:21,wall:Date.UTC(2026,9,22),opTimeout:90000,
    hooks:{beforeOpen:async context=>context.on('response',r=>{
        const key=new URL(r.url()).pathname;
        if(files.includes(key)&&r.status()===200)loads.push(r.body().then(bytes=>[key,hash(bytes)]).catch(e=>[key,e.message]));
    })}});
const q=selector=>game.page.locator(selector), panel=()=>q('#structured_pack_panel'),study=()=>panel().locator('[data-pupil-study]');
const button=id=>panel().locator('[data-structured-action="'+P+id+'"]');
const offer=()=>panel().locator('[data-structured-extension="'+E+'"]');
const nav=()=>q('#workspace_navigation select').first().selectOption('beginning');
async function today(line){
    await game.page.waitForFunction(text=>document.querySelector('[data-status-slot="today"]')?.textContent.includes(text),line,{timeout:5000});
}
const snap=()=>game.page.evaluate(()=>simulationTestHooks.snapshot());
const read=async()=>account(await snap());
const press=async b=>{assert.equal(await b.count(),1);assert.ok(await b.isVisible());assert.ok(await b.isEnabled());await b.press('Enter');};
const wait=async n=>{for(let left=n;left>0;left-=300)await game.step(Math.min(300,left));};
function account(s){
    const e=s.expansion,a=e.actors.player,calendar=hpSchoolCalendar(e);
    const key=id=>JSON.stringify({id:P+id});
    const items=Object.fromEntries(Object.entries(s.inventories.person.main_character).filter(([k])=>k.includes(P)).map(([k,v])=>[JSON.parse(k).id.slice(P.length),v.count]));
    const done=Object.fromEntries(Object.entries(a.completed).filter(([k])=>k.startsWith(P)).map(([k,v])=>[k.slice(P.length),v]));
    const methods={};
    for(const id of ['levitation','repair_glass']){
        const power=e.simulation.powers.player?.[P+id];
        if(power?.owned)methods[id]=[power.mastery,power.executions];
    }
    return {clock:e.clock,day:calendar.day,minute:calendar.minute,items,done,methods,
        debt:a.resources[P+'debt']||0,allowance:a.resources[P+'allowance'],spent:s.character.stamina_to_full,
        tutor:e.simulation.owners[P+'tutor']?.[key('glass_pane')]||0,
        basket:e.simulation.owners[P+'tutor']?.[key('feather')]||0,
        drill:s.content_packs.structured.extensions?.find(pin=>pin.id===P+'rack_drill')?.contentHash||null,
        observations:Object.fromEntries(Object.entries(e.simulation.knowledge.player).filter(([k])=>k.startsWith(P+'rack_drill.'))),
        extension:s.content_packs.structured.extensions?.find(pin=>pin.id===E)?.contentHash||null,
        jobs:e.simulation.jobs.filter(j=>j.actorId==='player').map(j=>[j.commandId.slice(P.length),j.due-e.clock])};
}
async function ready(){
    await game.page.waitForFunction(()=>!!window.simulationTestHooks && (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility==='hidden'));
    await game.page.evaluate(()=>simulationTestHooks.pause());
    if(await q('#loading_screen_play_button').isVisible())await q('#loading_screen_play_button').click();
    await game.page.evaluate(()=>document.fonts.ready);
    await nav();
    await study().waitFor({state:'visible'});
}
async function resume(name,folder=prior){
    const base=join(folder,'saves',name),bytes=await readFile(base+'.json'),receipt=JSON.parse(await readFile(base+'.meta.json'));
    assert.equal(hash(bytes),receipt.sha);
    const save=JSON.parse(bytes);
    await game.open(save);
    await ready();
    assert.deepEqual(await read(),account(save));
}
async function hit(b,label){
    assert.equal(await b.count(),1,label+' appears once');
    const box=await b.evaluate(node=>{
        const r=node.getBoundingClientRect();
        return {y:Math.round(r.top),bottom:Math.round(r.bottom),width:node.scrollWidth-node.clientWidth,
            visible:r.height>0&&[r.left+4,r.left+r.width/2,r.right-4].every(x=>[r.top+3,r.bottom-3].every(y=>node.contains(document.elementFromPoint(x,y))))};
    });
    assert.ok(box.visible&&box.width<=1,label+' in reach without scrolling '+JSON.stringify(box));
    return box;
}
async function frame(name,ids=[],save=false){
    await game.page.mouse.move(4,4);
    await game.page.waitForTimeout(275);
    const s=save?await game.save():await snap(),row=account(s),controls={};
    if(save){
        const bytes=Buffer.from(JSON.stringify(s));
        await writeFile(join(saves,name+'.json'),bytes);
        await writeFile(join(saves,name+'.meta.json'),JSON.stringify({sha:hash(bytes),mode,expected,...row}));
    }
    await game.page.screenshot({path:join(out,name+'.png')});
    const text=await study().innerText();
    for(const id of ids)controls[id]=await hit(id==='offer'?offer():button(id),name+' '+id);
    assert.equal((await game.uiCheck()).pageOverflow,0);
    const focus=await game.page.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,70));
    frames.push({name,...row,focus,controls,text});
    console.log(name,row.day,row.minute,'paper',row.items.paper||0,'rack',row.items.raised_feather||0,'sets',row.items.glass_shards||0,'panes',row.items.glass_pane||0,'Mara',row.tutor);
    return row;
}
async function start(id,minutes){
    const before=await read();
    await hit(button(id),id);
    await press(button(id));
    const after=await read();
    if(minutes){
        assert.deepEqual(after.jobs,[[id,minutes]]);
        assert.ok(await game.page.evaluate(()=>!!document.activeElement.closest('[data-structured-job]')),'keyboard goes to running work');
        await hit(panel().locator('[data-structured-cancel]'),'cancel');
    }
    return {before,after};
}
async function act(id,minutes=0){
    const {before}=await start(id,minutes);
    await wait(minutes);
    const after=await read();
    assert.equal(after.clock,before.clock+minutes);
    assert.equal(after.done[id],(before.done[id]||0)+1,id+' settled once');
    assert.deepEqual(after.jobs,[]);
    // Native stepping can finish the job before the desk's next render.
    if(minutes)await panel().locator('[data-structured-job]').waitFor({state:'detached',timeout:3000});
    return after;
}
async function cancel(){
    await game.page.keyboard.press('Tab');
    assert.ok(await game.page.evaluate(()=>!!document.activeElement.dataset.structuredCancel),'Tab reaches Cancel');
    await game.page.keyboard.press('Enter');
    const stopped=await read();
    assert.deepEqual(stopped.jobs,[]);
    return stopped;
}
async function roundTrip(ids,afterImport){
    const before=await read();
    const crafting=(await snap()).crafting;
    await q('#save_button').click();
    await game.page.reload();
    await ready();
    assert.deepEqual(await frame('reload',ids),before);
    assert.deepEqual((await snap()).crafting,crafting);
    const file=join(out,'pupil.txt'),download=game.page.waitForEvent('download');
    await q('#save_to_file_button').click();
    await (await download).saveAs(file);
    const other=await serve(root);
    try{
        origins.push(other.url);
        assert.notEqual(new URL(other.url).origin,new URL(first.url).origin);
        game.url=other.url+'?test_hooks=1';
        await game.open();
        assert.notEqual((await snap()).expansion?.actors?.player?.worldId,P+'world');
        const loaded=game.page.waitForEvent('domcontentloaded');
        await q('#saved_file_input').setInputFiles(file);
        await loaded;
        await ready();
        assert.deepEqual(await frame('import',ids),before);
        assert.deepEqual((await snap()).crafting,crafting);
        await afterImport?.();
    }finally{await other.close();}
}
const lessons=['lesson_charms','lesson_repair'];
async function life(){
    await game.open();
    await nav();
    await q('[data-structured-choice="life"]').selectOption('book.hp.school');
    await press(game.page.getByRole('button',{name:'Confirm arrival',exact:true}));
    await game.page.waitForFunction(id=>simulationTestHooks.snapshot()?.expansion?.actors?.player?.worldId===id,P+'world');
    await ready();
    await today('Lessons · start by 10:29');
    const first=await frame('first',[...lessons,'wait_hour','study_notes','borrow_wand','repay'],true);
    assert.deepEqual([first.minute,first.debt,first.allowance,first.items.paper],[540,4,8,6]);
    const loan=await act('borrow_wand');
    assert.deepEqual([loan.items.wand,loan.items.practice_wand],[undefined,1]);
    await frame('borrowed',['return_wand']);
    assert.deepEqual((await act('return_wand')).items,first.items);
    const paid=await act('repay');
    assert.deepEqual([paid.debt,paid.allowance],[0,4]);
    const {after}=await start('lesson_charms',30);
    assert.equal(after.items.paper,5);
    await wait(1);
    await frame('running');
    const stopped=await cancel();
    assert.equal(stopped.items.paper,6);
    assert.deepEqual(stopped.methods,{});
    await frame('stopped',lessons);
    await act('wait_hour',60);
    await act('study_notes',10);
    await act('study_notes',10);
    await wait(8);
    const last=await frame('last',lessons,true);
    assert.deepEqual([last.minute,last.items.paper],[629,4]);
    assert.match(await study().innerText(),/Only one fits/);
    const taught=await act('lesson_charms',30);
    assert.deepEqual([taught.minute,taught.items.paper,taught.methods.levitation],[659,3,[0,0]]);
    await frame('learned',['practice_levitation']);
    await act('practice_levitation',3);
    const drilled=await frame('drilled',['cast_levitation'],true);
    assert.deepEqual(drilled.methods.levitation,[1,0]);
    const up=await act('cast_levitation');
    assert.equal(up.spent,drilled.spent+1);
    assert.deepEqual([up.items.feather,up.items.raised_feather],[2,1]);
    await frame('lifted',['cast_levitation','retrieve_feather'],true);
    await act('cast_levitation');
    await act('cast_levitation');
    const empty=await frame('rack',['retrieve_feather'],true);
    assert.deepEqual([empty.items.feather,empty.items.raised_feather],[undefined,3]);
    assert.ok(await button('cast_levitation').isDisabled());
    assert.match(frames.at(-1).focus,/Your feather landed/);
    await roundTrip(['retrieve_feather']);
    const down=await act('retrieve_feather');
    assert.deepEqual([down.items.feather,down.items.raised_feather,down.spent],[1,2,empty.spent]);
    await frame('down',['cast_levitation']);
    const again=await act('cast_levitation');
    assert.deepEqual(again.methods.levitation,[1,4]);
    assert.deepEqual(again.items,empty.items);
    await frame('again',['retrieve_feather']);
    assert.match(frames.at(-1).focus,/Your feather landed/);
}
async function late(){
    await resume('last');
    const before=await read();
    await wait(1);
    await today('Plants at 13:00');
    const missed=await frame('late',lessons,true);
    assert.deepEqual(missed.items,before.items);
    assert.equal(missed.minute,630);
    for(const id of lessons)assert.ok(await button(id).isDisabled());
    assert.match(await study().innerText(),/Tomorrow at 09:00/);
    await wait(150);
    await today('Plants · start by 14:29');
    await frame('plants',['lesson_plants']);
    await wait(89);
    await frame('last-plants',['lesson_plants']);
    await wait(1);
    await frame('closed-plants');
    assert.ok(await button('lesson_plants').isDisabled());
    await wait(1110);
    const next=await frame('next',lessons,true);
    assert.deepEqual([next.items,next.day,next.minute],[before.items,2,540]);
    await act('lesson_charms',30);
    await act('practice_levitation',3);
    const up=await act('cast_levitation');
    assert.deepEqual([up.items.paper,up.items.raised_feather,up.methods.levitation],[3,1,[1,1]]);
    await frame('caught-up',['retrieve_feather']);
}
async function enrol(){
    const before=await read();
    await hit(offer(),'opt in');
    await press(offer());
    const after=await read();
    assert.match(after.extension,/^sha256:/);
    assert.deepEqual({...after,extension:null},before);
    assert.equal(await offer().count(),0);
}
async function glass(){
    await resume('first');
    await frame('start',lessons);
    await act('lesson_repair',30);
    await frame('repair',['practice_repair_glass','offer'],true);
    await enrol();
    await frame('opted',['practice_repair_glass']);
    await act('practice_repair_glass',3);
    await frame('practice',['cast_repair_glass',test],true);
    const pane=await act('cast_repair_glass');
    assert.equal(pane.items.glass_pane,1);
    assert.equal(pane.items.glass_shards,2);
    await frame('two-sets',['cast_repair_glass',test],true);
    const {before,after}=await start(test,10);
    assert.deepEqual([after.items.glass_shards,after.items.paper,after.spent],[1,4,before.spent+2]);
    await wait(2);
    await frame('reserved');
    const back=await cancel();
    assert.deepEqual(back.items,before.items);
    assert.ok(!back.done[test]);
    await frame('back',[test]);
    await wait(74);
    await today('Assessment · start by 10:49');
    const last=await frame('last',[test],true);
    assert.equal(last.minute,649);
    await act(test,10);
    const passed=await frame('choice',[give,'cast_repair_glass'],true);
    assert.deepEqual([passed.minute,passed.items.paper,passed.items.glass_shards,passed.items.glass_pane,passed.tutor],[659,4,1,2,0]);
    assert.match(await study().innerText(),/Last set/);
    await act('wait_hour',60);
    await frame('later',[give,'cast_repair_glass'],true);
    const delivery=await start(give,10);
    assert.equal(delivery.after.items.glass_shards,undefined);
    assert.equal(delivery.after.tutor,0);
    await wait(3);
    const restored=await cancel();
    assert.deepEqual(restored.items,delivery.before.items);
    assert.equal(restored.tutor,0);
    await act(give,10);
    const delivered=await frame('given',[],true);
    assert.deepEqual([delivered.tutor,delivered.items.glass_pane,delivered.items.glass_shards,delivered.done[give]],[1,2,undefined,1]);
    await roundTrip([]);
    assert.ok(await button('cast_repair_glass').isDisabled());
    assert.ok(await button(give).isDisabled());
    assert.match(await study().innerText(),/Mara received/);
}
async function keep(){
    await resume('later');
    await frame('choice',[give,'cast_repair_glass']);
    await act('cast_repair_glass');
    const held=await frame('kept',[give]);
    assert.deepEqual([held.tutor,held.items.glass_pane,held.items.glass_shards,held.done[give]],[0,3,undefined,undefined]);
    assert.ok(await button(give).isDisabled());
    assert.match(await study().innerText(),/no complete sets/);
    await roundTrip([give]);
}
async function short(){
    await resume('last');
    await wait(1);
    await today('Plants at 13:00');
    const missed=await frame('deadline',[test],true);
    assert.equal(missed.minute,650);
    assert.ok(await button(test).isDisabled());
    assert.equal(missed.items.glass_shards,2);
    assert.match(await study().innerText(),/Assessment · Tomorrow at 09:00/);
    await act('cast_repair_glass');
    await frame('one-set',['cast_repair_glass'],true);
    assert.match(await study().innerText(),/Last set/);
    const all=await act('cast_repair_glass');
    assert.equal(all.items.glass_pane,3);
    await wait(1330);
    const tomorrow=await frame('morning',[test]);
    assert.deepEqual([tomorrow.day,tomorrow.minute,tomorrow.items.glass_pane,tomorrow.tutor],[2,540,3,0]);
    assert.ok(await button(test).isDisabled());
    assert.match(await study().innerText(),/no complete sets/);
}
async function both(){
    await resume('first');
    await act('lesson_charms',30);
    await act('practice_levitation',3);
    await act('cast_levitation');
    await act('lesson_repair',30);
    await frame('learned',['retrieve_feather','practice_repair_glass','offer'],true);
    await enrol();
    await act('practice_repair_glass',3);
    await act('cast_repair_glass');
    await frame('two',['retrieve_feather',test,'cast_repair_glass'],true);
    await act(test,10);
    const decision=await frame('choice',['retrieve_feather','cast_levitation',give,'cast_repair_glass'],true);
    assert.deepEqual([decision.items.paper,decision.items.raised_feather,decision.items.glass_pane,decision.items.glass_shards],[3,1,2,1]);
    await act(give,10);
    await act('retrieve_feather');
    const finished=await frame('finish',['cast_levitation']);
    assert.deepEqual([finished.items.feather,finished.items.glass_pane,finished.tutor],[3,2,1]);
}
// Continue the unedited practice checkpoint from "glass". "old" takes a
// previous-build checkpoint with one learned method and no attempt history.
const bench=()=>study().locator('[data-pupil-group="glass"] [data-book-craft]');
const header=()=>bench().locator(':scope > summary');
const history=()=>bench().locator('[data-repair-history]');
const repeat=()=>bench().locator('[data-repair-repeat]');
const choice=name=>bench().getByRole('button',{name,exact:true});
const trialRows=s=>(s.crafting?.workingTrials?.player?.entries||[]).map(entry=>({
    at:entry.at,made:entry.observation.made,steps:entry.process.map(([op])=>op),
    inputs:entry.setup.inputs.map(row=>[JSON.parse(row.key).id,row.qty,row.role])
}));
async function toggleBench(){
    await hit(header(),'method disclosure');
    await press(header());
    await game.page.waitForTimeout(80);
}
async function attempt(control,name,made,steps,wand='wand'){
    const before=await snap(),a=account(before);
    await hit(control,name);
    await press(control);
    const b=await frame(name,[],true);
    const after=await snap(),trials=trialRows(after);
    frames.at(-1).trials=trials;
    assert.ok(await header().evaluate(n=>n===document.activeElement));
    assert.equal(b.clock,a.clock);
    assert.equal(b.spent,a.spent+1);
    assert.equal(b.items.glass_shards||0,a.items.glass_shards-1);
    assert.equal(b.items.glass_pane||0,(a.items.glass_pane||0)+Number(made));
    assert.equal(b.items[wand],1);
    assert.equal(b.tutor,a.tutor);
    assert.deepEqual(b.methods.repair_glass,[1,a.methods.repair_glass[1]+1]);
    assert.deepEqual(trials,[...trialRows(before),{at:b.clock,made,steps,
        inputs:[[P+'glass_shards',1,'consumed'],[P+wand,1,'catalyst']]}]);
    assert.equal(Object.keys(after.crafting.recipes).length,made?1:0);
    assert.match(await history().innerText(),made?/1 pane/:/No pane/);
}
async function method(){
    await resume('practice');
    const before=await read();
    await frame('desk',[test,'cast_repair_glass']);
    await toggleBench();
    assert.match(await bench().innerText(),/1 set · 1 stamina/);
    assert.match(await bench().innerText(),/Spend 1 of 3 sets/);
    await frame('loose',[test,'cast_repair_glass']);
    assert.deepEqual(await read(),before);
    await attempt(choice('Cast loose'),'failed-cast',false,['join']);
    assert.equal(await repeat().count(),0);
    const paid=await read();
    await press(choice('Lay out the shards'));
    await frame('align',[test,'cast_repair_glass']);
    assert.deepEqual(await read(),paid);
    await attempt(choice('Cast aligned'),'together',true,['align','join']);
    assert.match(await history().innerText(),/Method saved/);
    assert.match(await study().innerText(),/Last set/);
    await hit(repeat(),'repeat');
    await toggleBench();
    await act('borrow_wand');
    await frame('loan',[test,'cast_repair_glass','return_wand'],true);
    await roundTrip([test,'cast_repair_glass'],repeatWithLoan);
}
async function repeatWithLoan(){
    await toggleBench();
    assert.match(await repeat().innerText(),/Align fragments → Rejoin glass/);
    await press(history().locator('summary'));
    await frame('compare',[test,'cast_repair_glass']);
    assert.equal(await history().locator('li').count(),2);
    assert.match(await history().innerText(),/Fitted school wand/);
    assert.doesNotMatch(await history().innerText(),/practice wand/i);
    await press(history().locator('summary'));
    await frame('ready',[test,'cast_repair_glass']);
    await attempt(repeat(),'repeat',true,['align','join'],'practice_wand');
    assert.ok(await repeat().isDisabled());
    assert.ok(await button(test).isDisabled());
    assert.doesNotMatch(await bench().innerText(),/Choose shards/);
    await press(history().locator('summary'));
    await frame('spent');
    assert.equal(await history().locator('li').count(),3);
    assert.match(await history().locator('li').first().innerText(),/practice/i);
    await q('#save_button').click();
    const after=await snap();
    await game.page.reload();
    await ready();
    await toggleBench();
    await frame('returned');
    assert.deepEqual((await snap()).crafting,after.crafting);
    assert.deepEqual(await read(),account(after));
    assert.ok(await repeat().isDisabled());
}
async function sequence(){
    await resume('practice');
    const initial=await read();
    await toggleBench();
    const parts=bench().locator('summary').filter({hasText:'Spend 1 of 3 sets'});
    await press(parts);
    const wand=bench().getByRole('checkbox',{name:/Fitted/});
    await wand.press('Space');
    assert.ok(await choice('Cast loose').isDisabled());
    await frame('no-wand');
    await wand.press('Space');
    await press(parts);
    const editor=bench().locator('summary').filter({hasText:'Experiment with a sequence'});
    await press(editor);
    await press(choice('Rejoin glass'));
    await press(choice('Align fragments'));
    await frame('reverse');
    await press(choice('Move up: step 2, Align fragments'));
    assert.match(await bench().locator('ol li').first().innerText(),/Align fragments/);
    await frame('prepare');
    await press(editor);
    await toggleBench();
    assert.deepEqual(await read(),initial);
    await toggleBench();
    await press(editor);
    await attempt(choice('Try and save if it works'),'made',true,['align','join']);
    await toggleBench();
    await act(test,10);
    await frame('assessed',[give,'cast_repair_glass']);
    await act(give,10);
    const result=await frame('for-class',[],true);
    assert.deepEqual([result.items.glass_pane,result.items.glass_shards,result.items.paper,result.tutor],[2,undefined,4,1]);
    assert.equal(trialRows(await snap()).length,1);
    await roundTrip([]);
}
async function old(){
    await resume('together');
    assert.equal((await snap()).crafting.workingTrials,undefined);
    await toggleBench();
    await frame('legacy');
    assert.equal(await history().count(),0);
    await attempt(repeat(),'first-record',true,['align','join']);
    await roundTrip([]);
}
async function fit(){
    // Use a route's own earned checkpoints and real text-size control.
    const which=process.argv[6]||'life';
    const fan=['fan','mounted','screen'].includes(which);
    const drillHead=()=>study().locator('[data-pupil-group="drill"] > summary');
    const d='rack_drill.',lift='cast_levitation';
    const cases={
        life:{first:[...lessons,'study_notes','wait_hour'],last:lessons,rack:['retrieve_feather','cast_levitation']},
        glass:{repair:['practice_repair_glass','offer'],last:[test,'cast_repair_glass'],choice:[give,'cast_repair_glass']},
        method:{'failed-cast':[test,'cast_repair_glass'],loan:[test,'cast_repair_glass'],repeat:[]},
        fan:{joined:[lift,d+'screen',d+'watch',d+'gust'],miss:[lift,d+'slip'],last:[lift,d+'slip'],basket:[lift,d+'collect']},
        mounted:{joined:[lift,d+'screen',d+'class_screen',d+'gust',d+'watch'],mounted:[lift,d+'collect']},
        screen:{'in-flight':[],withdrew:[lift,d+'screen',d+'watch',d+'gust']},
        both:{learned:['retrieve_feather','practice_repair_glass','offer'],two:['retrieve_feather',test,'cast_repair_glass'],
            choice:['retrieve_feather','cast_levitation',give,'cast_repair_glass']}
    };
    const misses=[];
    for(const [name,ids] of Object.entries(cases[which])){
        await resume(name);
        const expected=await read();
        for(const size of [17,21]){
            await q('#workspace_navigation select').first().selectOption('customization');
            await q('[data-text-size-preset="'+size+'"]').click();
            await game.page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,size);
            if(await q('#center_mode_back').isVisible())await press(q('#center_mode_back'));
            await nav();
            for(const [width,height] of [[1920,1080],[1366,768],[1280,800]]){
                await game.page.setViewportSize({width,height});
                const label=name+'-'+size+'-'+width;
                if(which==='method')await toggleBench();
                if(fan){
                    // Let resize observers place the desk before hit-testing it.
                    await game.page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
                    await hit(drillHead(),'open drill '+label);
                    await press(drillHead());
                }
                const state=await frame(label);
                assert.deepEqual(state,expected);
                const extra=fan?{drill:drillHead(),...(expected.jobs.length?{withdraw:panel().locator('[data-structured-cancel]')}:{})}:
                    which==='method'?{bench:header(),history:history().locator('summary'),
                    ...(name!=='repeat'?{prepare:choice('Lay out the shards'),cast:choice('Cast loose')}:{}),
                    ...(name!=='failed-cast'?{repeat:repeat()}:{})}:{};
                for(const id of [...ids,'back',...Object.keys(extra)]){
                    try {
                        const b=extra[id]||(id==='offer'?offer():id==='back'?q('#center_mode_back'):button(id));
                        frames.at(-1).controls[id]=await hit(b,label+' '+id);
                    }catch(e){misses.push(e.message);console.log('miss',e.message);}
                }
                if(which==='method')await press(header());
                if(fan)await press(drillHead());
            }
        }
    }
    assert.deepEqual(misses,[]);
}
try{
    await game.start();
    if(drillRoutes.includes(mode))
        await playDrill(mode,{game,resume,read,study,panel,frame,button,hit,press,start,act,wait,roundTrip,today,give});
    else await ({life,late,glass,keep,short,both,fit,method,sequence,old})[mode]();
    const loaded=await Promise.all(loads);
    for(const [file,value] of loaded)assert.equal(value,expected[file],file);
    assert.deepEqual(Object.fromEntries(loaded),expected);
    assert.deepEqual(game.errors,[]);
    console.log('PASS',mode,frames.length,'screens',expected['/dist/bundle.js']);
}catch(e){
    await game.page?.screenshot({path:join(out,'failed.png')}).catch(()=>{});
    console.error(e.stack?.slice(0,800),game.errors.slice(0,2));
    process.exitCode=1;
}finally{
    await writeFile(join(out,'receipt.json'),JSON.stringify({mode,expected,origins,loads:loads.length,frames,errors:game.errors,passed:!process.exitCode},null,2));
    await game.close();
    await first.close();
}
