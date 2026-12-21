// node scripts/slot_run.mjs --kind browser -- node tests/tidemark_browser.mjs BUILD OUT DAY_TWO_SAVE [calibrate|timber|loan|life|fit|worlds]
// Branch only from saves earned by playing. Time is paused between UI commands.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {TIDEMARK_KEYS as keys,TIDEMARK_IDS as ids,TIDEMARK_LOCATIONS as places} from '../src/feature_expansion_destination.js';
import {playShelf,shelfAccount} from './drying_shelf_browser.mjs';
import {playSurvey,surveyAccount} from './survey_kit_browser.mjs';

const [source,target,input,mode='calibrate',width='1366',height='768',size='17']=process.argv.slice(2);
assert.ok(source&&target&&input,'Supply build directory, output directory, and an earned save.');
const root=resolve(source),out=resolve(target),saves=join(out,'saves');
await mkdir(saves,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const digest=value=>hash(JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v));
const bytes=await readFile(input),prior=JSON.parse(bytes);
const files=['/dist/bundle.js','/style.css','/styles/action_legibility.css','/styles/nearby_context_view.css'];
const expected=Object.fromEntries(await Promise.all(files.map(async file=>[file,hash(await readFile(join(root,file)))])));
const first=await serve(root),servers=[first],loads=[],frames=[];
// A life change needs real fresh transition tokens after every page reload.
const game=new Session({url:first.url+'?test_hooks=1',seed:mode==='life'?null:21,wall:Date.UTC(2026,11,14,19),opTimeout:60000,
    hooks:{beforeOpen:async context=>context.on('response',r=>{
        const key=new URL(r.url()).pathname;
        if(files.includes(key)&&r.status()===200)loads.push(r.body().then(bytes=>[key,hash(bytes)]).catch(e=>[key,e.message]));
    })}});
const q=selector=>game.page.locator(selector),desk=()=>q('[data-harbor-desk]'),heading=()=>q('[data-tidemark] > summary');
const action=id=>q('[data-harbor-action="'+id+'"]'),way=id=>q('[data-nearby-verb="way:tidemark-'+id+'"]');
const nav=id=>q('#workspace_navigation select').first().selectOption(id);
const snap=()=>game.page.evaluate(()=>simulationTestHooks.snapshot());
const check=async()=>account(await snap());
const press=async b=>{assert.equal(await b.count(),1);assert.ok(await b.isVisible(),b+' visible');assert.ok(await b.isEnabled(),b+' enabled');await b.press('Enter');};
const run=id=>press(action(id));
const ready=async()=>{
    await game.page.waitForFunction(()=>!!window.simulationTestHooks && (document.getElementById('loading_screen_play_button')?.checkVisibility() ||
        document.getElementById('loading_screen')?.style.visibility==='hidden'),null,{timeout:60000});
    await game.page.evaluate(()=>simulationTestHooks.pause());
    if(await q('#loading_screen_play_button').isVisible())await q('#loading_screen_play_button').click();
    if(await q('#hero_creation_panel_confirmation').isVisible())await q('#hero_creation_panel_confirmation').click();
    await game.page.evaluate(()=>document.fonts.ready);
    await game.page.waitForTimeout(300);
};
function account(s){
    const e=s.expansion,t=e.simulation,a=e.actors.player,d=e.featureDestination,c=s.continuation;
    const bag=s.inventories.person.main_character,shop=s.inventories.trader[ids.shop],keeper=s.inventories.person[ids.keeper];
    const other=Object.fromEntries(Object.entries(bag).filter(([k])=>k!==keys.kit&&k!==keys.log));
    // Redrawing equipment can cache its computed rarity. Keep the real quality
    // and every other field, including every nested lot, across the crossing.
    const worn=structuredClone(s.character.equipment);
    for(const item of Object.values(worn))if(item&&Number.isFinite(item.quality))delete item.rarity;
    const facts=e.worlds[ids.world]?.facts||{},power=t?.powers?.player?.[ids.power];
    return {life:c?.active,body:c?.lives?.[c.active]?.bodyId,place:s['current location'],world:a.worldId,clock:e.clock,
        money:s.character.money,spent:s.character.stamina_to_full,cargo:digest(other),clothes:digest(worn),
        named:a.facts['mender.method.fold'],kits:bag[keys.kit]?.count||0,logs:bag[keys.log]?.count||0,
        loan:t?.custody?.['tidemark.inspection_loan']?.count||0,nessa:keeper?.[keys.kit]?.count||0,venn:shop?.[keys.kit]?.count||0,
        ashore:s.inventories.feature_destination?.[ids.stock]?.[keys.log]?.count||0,instance:d?.instance.id,elapsed:d?.instance.clock.elapsed,
        visits:d?.visits?.length||0,receipts:d?.receipts?.map(r=>r.retainedMethods?.map(m=>m.id))||[],
        jobs:t?.jobs?.filter(j=>j.actorId==='player').map(j=>[j.commandId,j.due-e.clock])||[],
        facts,known:Object.keys(t?.knowledge?.player||{}).filter(k=>k.startsWith('tidemark.')).sort(),
        learned:!!power?.owned,uses:power?.executions||0,shelf:shelfAccount(s,digest),
        ...(mode.startsWith('survey-')?{survey:surveyAccount(s,digest)}:{})};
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
async function frame(name,controls={},save=false){
    await game.page.waitForTimeout(275);
    const s=save?await game.save():await snap(),row=account(s);
    if(save){
        const raw=Buffer.from(JSON.stringify(s));
        await writeFile(join(saves,name+'.json'),raw);
        await writeFile(join(saves,name+'.meta.json'),JSON.stringify({sha:hash(raw),mode,expected,...row}));
    }
    await game.page.screenshot({path:join(out,name+'.png')});
    const focus=await game.page.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,60));
    const text=await q('[data-drying-shelf]').isVisible()?await q('[data-drying-shelf]').innerText():await desk().isVisible()?await desk().innerText():'';
    const checks={};
    frames.push({name,...row,focus,text,checks});
    console.log(name,row.place,row.money,'logs',row.logs,'kits',row.kits,'loan',row.loan,'elapsed',row.elapsed);
    for(const [id,b] of Object.entries(controls))checks[id]=await hit(b,name+' '+id);
    assert.equal((await game.uiCheck()).pageOverflow,0);
    return row;
}
const buttons=(...list)=>Object.fromEntries(list.map(id=>[id,action(id)]));
async function review(home=false){
    const b=way(home?'home':'visit');
    if(!home&&!await b.isVisible())await press(q('[data-village-board=true] [data-board-group=exits]'));
    await hit(b,'Here opens passage');
    const before=await check();
    await press(b);
    await desk().waitFor({state:'visible',timeout:5000});
    assert.deepEqual(await check(),before);
    assert.ok(await heading().evaluate(n=>n===document.activeElement),'review focuses the heading');
}
async function transfer(label){
    const before=await check();
    await q('#save_button').click();
    await game.page.reload();
    await ready();
    assert.deepEqual(await frame(label+'-reload'),before);
    const file=join(out,label+'.txt'),download=game.page.waitForEvent('download');
    await q('#save_to_file_button').click();
    await (await download).saveAs(file);
    const other=await serve(root);
    assert.ok(servers.every(s=>new URL(other.url).origin!==new URL(s.url).origin));
    servers.push(other);
    game.url=other.url+'?test_hooks=1';
    await game.open();
    assert.equal((await check()).visits,0);
    const loaded=game.page.waitForEvent('domcontentloaded');
    await q('#saved_file_input').setInputFiles(file);
    await loaded;
    await ready();
    assert.deepEqual(await frame(label+'-import'),before);
}
function sameTraveler(now,from){
    for(const field of ['life','body','cargo','named','clothes'])assert.deepEqual(now[field],from[field],field+' travels intact');
}
async function departure(){
    const start=await check();
    assert.ok(start.named&&start.body&&start.money===102);
    assert.deepEqual([start.logs,start.kits,start.visits],[2,0,0]);
    await frame('village',{visit:way('visit')});
    if(mode==='worlds'){
        await nav('optional-worlds');
        const chart=q('#optional_content_panel').getByRole('button',{name:/harbor chart/i});
        await frame('worlds',{chart});
        await press(chart);
    }else await review();
    assert.deepEqual(await frame('chart',buttons('chart')),start);
    await run('chart');
    const chart=await frame('read',buttons('open'));
    assert.equal(chart.money,start.money);
    assert.deepEqual(chart.known,['tidemark.chart']);
    await run('open');
    const opened=await frame('passage',buttons('enter'));
    assert.equal(opened.money,start.money-1);
    assert.equal(opened.place,'Village');
    await run('enter');
    const dock=await frame('landing',{home:way('home'),...buttons('meet','return','terrace')});
    sameTraveler(dock,start);
    assert.equal(dock.place,places.dock);
    assert.deepEqual([dock.money,dock.nessa,dock.venn,dock.ashore],[101,1,3,3]);
    await run('meet');
    await frame('terms',{home:way('home'),...buttons('accept','decline','borrow_kit')},true);
    return start;
}
async function inspect(){
    await run('borrow_kit');
    const loan=await frame('loan',buttons('return_kit','return','inspect_floats'));
    assert.deepEqual([loan.kits,loan.loan,loan.nessa],[1,1,0]);
    assert.ok(await action('return').isDisabled());
    await run('inspect_floats');
    const work=await frame('inspecting',{home:way('home'),...buttons('cancel')});
    assert.deepEqual(work.jobs,[['tidemark.inspect_floats',2]]);
    await game.step(2);
    const seen=await frame('linked',{home:way('home'),...buttons('return_kit','return','accept')},true);
    assert.ok(seen.known.includes('tidemark.floats'));
    assert.equal(seen.kits,1);
    await run('accept');
    await frame('offers',buttons('timber','balance'));
    assert.ok(await action('balance').isDisabled());
    await run('lesson');
    await game.step(3);
    const learned=await frame('learned',buttons('return_kit','balance'),true);
    assert.ok(learned.learned);
    assert.equal(learned.money,99);
    assert.ok(await action('balance').isDisabled());
    assert.match(await desk().innerText(),/only covers inspection/);
}
async function calibration(){
    const shop=desk().locator(':scope > details').first().locator(':scope > summary');
    await press(shop);
    await run('buy_kit');
    const mixed=await frame('mixed',{home:way('home')},true);
    assert.deepEqual([mixed.kits,mixed.loan,mixed.venn,mixed.money],[2,1,2,94]);
    assert.ok(await action('balance').isDisabled());
    assert.ok(await action('return').isDisabled(),'a second kit cannot clear the loan');
    assert.match(await desk().innerText(),/keep your own/);
    await review(true);
    await frame('ownership',buttons('return_kit','balance','timber'));
    await run('return_kit');
    const own=await frame('owned',buttons('return','balance'),true);
    assert.deepEqual([own.kits,own.loan,own.nessa],[1,0,1]);
    assert.ok(await action('return').isEnabled(),'the owned kit can travel once the loan is returned');
    await run('balance');
    const work=await frame('setting',{home:way('home'),...buttons('cancel')});
    assert.deepEqual(work.jobs,[['tidemark.balance',2]]);
    assert.equal(work.kits,0);
    await game.step(1);
    await transfer('reserved');
    await press(q('[data-status-slot=work]'));
    await frame('resume-work',buttons('cancel'));
    await run('cancel');
    const stopped=await frame('cancelled',buttons('balance'));
    assert.deepEqual(stopped.jobs,[]);
    // Setting the floats counts as using the lesson at the start. Only
    // finishing secures the sluice or qualifies for the promised kit.
    assert.deepEqual([stopped.kits,stopped.loan,stopped.nessa,stopped.money,stopped.uses],[1,0,1,94,1]);
    assert.equal(await action('collect').count(),0);
    assert.equal(stopped.facts['tidemark.repaired'],false);
    await run('balance');
    await game.step(2);
}
async function timber(){
    await run('accept');
    await frame('ordinary',buttons('timber','balance'));
    await run('timber');
    const work=await frame('bracing',buttons('cancel'));
    assert.deepEqual(work.jobs,[['tidemark.timber',6]]);
    assert.deepEqual([work.logs,work.kits],[0,0]);
    await game.step(6);
}
async function settle(from,wood){
    const due=await frame('wages',buttons('collect','return'),true);
    assert.deepEqual([due.kits,due.learned,due.uses,due.facts['tidemark.route']],[0,!wood,wood?0:2,wood?'timber':'counterweight']);
    await run('collect');
    const paid=await frame('paid',buttons('return','terrace'));
    assert.deepEqual([paid.kits,paid.venn,paid.nessa,paid.logs],[1,due.venn-1,1,wood?0:2]);
    assert.equal(await action('collect').count(),0);
    await game.step(9-paid.elapsed);
    await frame('high',buttons('terrace','return'));
    assert.match(await desk().innerText(),/High tide.*stay open/);
    await run('terrace');
    await frame('shore',{home:way('home'),...buttons('landing','salvage')});
    if(wood){
        for(let i=1;i<=3;i++){
            await run('salvage');
            const take=await check();
            assert.deepEqual([take.ashore,take.logs],[3-i,i]);
        }
        assert.ok(await action('salvage').isDisabled());
        await frame('empty',buttons('landing','salvage'));
    }
    await run('landing');
    await run('return');
    const home=await frame('home',buttons('enter'),true);
    sameTraveler(home,from);
    assert.deepEqual([home.kits,home.money,home.logs,home.uses],[1,wood?101:94,wood?3:2,wood?0:2]);
    assert.equal(home.place,'Village');
    assert.deepEqual(home.receipts.at(-1),wood?[]:[ids.power]);
    await transfer('earned');
    await game.step(8);
    const away=await check();
    assert.equal(away.elapsed,home.elapsed);
    await review();
    await frame('back',buttons('enter'));
    await run('enter');
    const back=await frame('revisit',buttons('terrace','return'));
    assert.deepEqual([back.visits,back.elapsed,back.instance,back.ashore,back.venn,back.money],[2,9,home.instance,home.ashore,home.venn,home.money]);
    assert.equal(await action('collect').count(),0);
    await run('return');
    const again=await frame('twice',buttons('enter'),true);
    sameTraveler(again,from);
    assert.equal(again.kits,1);
}
async function loanOnly(){
    await game.step(4);
    assert.ok(await action('terrace').isDisabled());
    await frame('flooded',buttons('terrace','return_kit','return'));
    await transfer('loan');
    await review(true);
    await frame('held',buttons('return_kit','return','balance'));
    assert.ok(await action('return').isDisabled(),'loan still blocks departure on another origin');
    assert.ok(await action('balance').isDisabled());
    await run('return_kit');
    const free=await frame('cleared',buttons('return','timber','balance'));
    assert.deepEqual([free.kits,free.loan,free.nessa],[0,0,1]);
    assert.ok(await action('return').isEnabled(),'settling the loan should immediately free the route');
    assert.ok(await action('balance').isDisabled());
    await run('return');
    const saved=await frame('away',buttons('enter'),true);
    assert.deepEqual(saved.receipts.at(-1),[ids.power]);
    assert.equal(saved.facts['tidemark.repaired'],false);
}
async function lives(){
    const starting=await check();
    assert.ok(starting.learned&&starting.kits===1&&starting.place==='Village');
    const button=id=>q('[data-continuation-action="'+id+'"]:visible');
    async function change(id,title){
        await nav('continuation');
        if(await button('continue').isVisible()){
            await press(button('continue'));
            await button('continue').waitFor({state:'hidden'});
        }
        await press(q('[data-connection-tab=return]'));
        await press(button(id));
        await frame(title);
        const confirm=game.page.getByRole('button',{name:/^Confirm /});
        const loaded=game.page.waitForEvent('domcontentloaded',{timeout:40000});
        await press(confirm);
        await loaded;
        await ready();
    }
    await frame('traveler');
    await change('fresh','new-body');
    const fresh=await frame('fresh');
    assert.notEqual(fresh.life,starting.life);
    assert.notEqual(fresh.body,starting.body);
    assert.deepEqual([fresh.kits,fresh.visits,fresh.learned,fresh.known],[0,0,false,[]]);
    assert.ok(!fresh.named);
    const earlier=(await snap()).continuation.lives[starting.life].paused;
    assert.deepEqual(account({...earlier,continuation:prior.continuation}),starting);
    await change('resume:'+starting.life,'resume');
    const restored=await frame('returned');
    assert.deepEqual(restored,starting);
    assert.ok((await snap()).continuation.lives[fresh.life].paused);
    await review();
    await frame('remembered',buttons('enter'));
}
async function fit(){
    await game.page.setViewportSize({width:+width,height:+height});
    await nav('customization');
    await press(q('[data-text-size-preset="'+size+'"]'));
    await game.page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,+size);
    if(await q('#center_mode_back').isVisible())await press(q('#center_mode_back'));
    await game.page.waitForTimeout(420);
    const tab=q('[data-village-board=true] [data-board-group=exits]');
    const quest=q('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
    if(await tab.isVisible())await press(tab);
    const village={visit:way('visit'),...await quest.isVisible()?{quest}:{}};
    await frame('ways',village);
    await review();
    await frame('chart',{...village,...buttons('chart')});
    await game.page.keyboard.press('Tab');
    assert.ok(await action('chart').evaluate(b=>b===document.activeElement),'Tab to chart');
    await game.page.keyboard.press('Enter');
    await run('open');
    await frame('passage',{...village,...buttons('enter')});
    await run('enter');
    const dock={home:way('home'),...village.quest?{quest}:{}};
    await frame('land',{...dock,...buttons('meet','return','terrace')});
    assert.equal(await q('#quests_box_div .journal-earlier').count(),0);
    await run('meet');
    await frame('keeper',{...dock,...buttons('return','borrow_kit','accept')});
    await run('borrow_kit');
    await frame('borrow',{...dock,...buttons('return_kit','inspect_floats')});
    await run('inspect_floats');
    await frame('work',{...dock,...buttons('cancel')});
    await game.step(2);
    await frame('inspected',{...dock,...buttons('return_kit','return','accept')});
    await run('accept');
    await frame('options',{...dock,...buttons('return_kit','timber','lesson')});
    await run('lesson');
    await game.step(3);
    await frame('lesson',{...dock,...buttons('return_kit','balance','timber')});
    await run('return_kit');
    await frame('no-loan',{...dock,...buttons('return','balance','timber')});
    await run('return');
    await frame('back',{...buttons('enter'),...village.quest?{quest}:{}});
}
try{
    await game.start();
    await game.open(prior);
    game.page.setDefaultTimeout(8500);
    await game.page.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await check(),account(prior));
    if(mode.startsWith('survey-'))await playSurvey({mode,game,q,nav,press,snap,check,frame,transfer,review,way,run,action,hit,width,height,size});
    else if(mode.startsWith('shelf-'))await playShelf({mode,game,q,nav,press,snap,check,frame,transfer,review,way,run,action,hit,width,height,size});
    else if(mode==='life')await lives();
    else if(mode==='fit')await fit();
    else{
        assert.ok(['calibrate','timber','loan','worlds'].includes(mode));
        const from=await departure();
        if(mode==='timber'){await timber();await settle(from,true);}
        else if(mode!=='worlds'){
            await inspect();
            if(mode==='loan')await loanOnly();
            else{await calibration();await settle(from,false);}
        }
    }
    const loaded=await Promise.all(loads);
    for(const [file,value] of loaded)assert.equal(value,expected[file],file);
    assert.deepEqual(Object.fromEntries(loaded),expected);
    assert.deepEqual(game.errors,[]);
    console.log('PASS',mode,frames.length,'screens',expected['/dist/bundle.js']);
}catch(e){
    await game.page?.screenshot({path:join(out,'failed.png')}).catch(()=>{});
    console.error(e.stack?.slice(0,850),game.errors.slice(0,2));
    process.exitCode=1;
}finally{
    await writeFile(join(out,'receipt.json'),JSON.stringify({mode,expected,origins:servers.map(s=>s.url),input:hash(bytes),
        loads:loads.length,frames,errors:game.errors,passed:!process.exitCode},null,2));
    await game.close();
    for(const server of servers)await server.close();
}
