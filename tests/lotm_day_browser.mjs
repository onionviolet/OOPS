// Run with a disposable build, output directory and the installed local cast.
// The default run earns every checkpoint below from PLAY. For a short replay
// supply "choices", "paper" or "type" and the earlier run's saves directory.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {TENT,TENT_COMMANDS as A,tentIncidentData} from '../src/lotm_tent_incident.js';
import {bakeryCustomerPack} from '../src/lotm_bakery_customer.js';
import {CIRCUS_NOTICE as N} from '../src/lotm_circus_notice.js';

const [bundle,output,mode='life',from]=process.argv.slice(2);
assert.ok(bundle&&output&&['life','choices','paper','type'].includes(mode));
const build=resolve(bundle),out=resolve(output),saves=join(out,'saves');
await mkdir(saves,{recursive:true});
const pack=JSON.parse(await readFile('private_packs/lotm-cast/cast.json','utf8'));
const data=tentIncidentData(bakeryCustomerPack(pack)),market=pack.places.find(p=>p.indexId==='lotm.place.tingen-streets').id;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const expected=new Map();
for(const path of ['/dist/bundle.js','/style.css','/styles/workroom_tabs.css'])expected.set(path,hash(await readFile(join(build,path))));
const served=new Map(),pending=[],receipts=[],states=new Map();
const server=await serve(build),session=new Session({url:server.url+'?test_hooks=1',seed:87,wall:Date.UTC(2026,10,25,15),opTimeout:30000,
    hooks:{beforeOpen:async context=>context.on('response',r=>{
        const key=new URL(r.url()).pathname;
        if(expected.has(key)&&r.status()===200)pending.push(r.body().then(bytes=>served.set(key,hash(bytes))).catch(e=>served.set(key,e.message)));
    })}});
const loc=selector=>session.page.locator(selector);
const panel=()=>loc('#lotm_panel'),day=()=>loc('#lotm_panel [data-lotm-day]');
const button=id=>panel().locator('[data-lotm="'+id+'"]');
const entry=()=>loc('[data-nearby-verb="tingen-day:open"]');
const picker=()=>day().getByRole('combobox',{name:'Other walks in Tingen'});
const focus=b=>b.evaluate(n=>n===document.activeElement);
const snap=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const elapsed=s=>s.expansion.clock-s.expansion.lotm.initializedAt;
const now=async()=>elapsed(await snap());
const active=async()=>assert.equal(await focus(day()),true,'return focus to the day');
const press=target=>target.press('Enter');
const desc=async target=>(await target.innerText()).replace(/\s+/g,' ');
function account(s){
    const {actors,simulation}=s.expansion;
    return {at:elapsed(s),pence:s.character.money,trust:simulation.relationships[data.reader]?.player?.axes?.trust||0,
        purse:actors[data.reader].resources[TENT.prefix+'purse']||0,spare:actors[data.reader].resources[N.stock]||0,
        bag:actors.player.resources[N.stock]||0,window:actors[data.notice.baker].resources[N.posted]||0,
        round:actors.player.completed[A.flyers]||0,displayed:actors.player.completed[N.post]||0};
}
async function frame(name){
    await session.page.mouse.move(8,5);
    await session.page.waitForTimeout(185);
    const s=account(await snap());
    await session.page.screenshot({path:join(out,name+'.png')});
    assert.equal((await session.uiCheck()).pageOverflow,0);
    console.log(name,s.at,s.pence,'pence, paper',s.spare,s.bag,s.window);
    receipts.push({name,...s});
}
async function hit(b,message){
    assert.equal(await b.count(),1,message+' has one control');
    const box=await b.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return {y:Math.round(r.y),h:Math.round(r.height),width:n.scrollWidth-n.clientWidth,visible:r.height>0&&
            [r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)))};
    });
    assert.ok(box.visible&&box.width<=1,message+' accessible without scrolling '+JSON.stringify(box));
}
async function remember(name){
    const save=await session.save(),bytes=Buffer.from(JSON.stringify(save));
    states.set(name,save);
    await writeFile(join(saves,name+'.json'),bytes);
    await writeFile(join(saves,name+'.meta.json'),JSON.stringify({sha256:hash(bytes),route:mode,build:Object.fromEntries(expected),...account(save)}));
}
async function ready(){
    await session.page.waitForFunction(()=>!!window.simulationTestHooks);
    await session.page.evaluate(()=>simulationTestHooks.pause());
    const play=loc('#loading_screen_play_button');
    if(await play.isVisible())await play.click();
    await session.page.evaluate(()=>document.fonts.ready);
    await entry().waitFor({state:'visible'});
    await hit(entry(),'Today in Tingen');
    await press(entry());await active();
}
async function resume(name){
    let save=states.get(name);
    if(!save){
        const dir=resolve(from),bytes=await readFile(join(dir,name+'.json'));
        const meta=JSON.parse(await readFile(join(dir,name+'.meta.json'),'utf8'));
        assert.equal(hash(bytes),meta.sha256,name+' unchanged');
        save=JSON.parse(bytes);
    }
    await session.open(save);await ready();
    assert.deepEqual(account(await snap()),account(save),'exact checkpoint '+name);
}
async function until(target){
    const minutes=target-await now();assert.ok(minutes>=0);
    if(minutes)await session.step(minutes);
    assert.equal(await now(),target);
}
async function start(id,minutes){
    const b=button(id);assert.equal(await b.count(),1,id);
    const label=await desc(b)+' '+(await b.getAttribute('title')||'');
    assert.ok(label.includes(minutes+' min'),label);assert.ok(await b.isEnabled(),label);
    const before=await now();
    await press(b);
    const {expansion:s}=await snap(),job=s.simulation.jobs.find(j=>j.commandId===id);
    assert.ok(job,id+' starts the native job');assert.equal(job.due-s.clock,minutes);
    assert.equal(await now(),before,'no advance until clock ticks');
}
async function finish(id,minutes){
    const before=await snap(),count=before.expansion.actors.player.completed[id]||0;
    await start(id,minutes);await session.step(minutes);
    const s=await snap();
    assert.equal(s.expansion.actors.player.completed[id],count+1);
    assert.equal(elapsed(s),elapsed(before)+minutes);
}
async function walk(place,{other=false,first=false}={}){
    const id='lotm.move.'+place,before=await now();
    if(other){
        const select=picker(),go=day().locator('[data-day-go]');
        assert.equal(await go.isVisible(),false);
        await select.selectOption(id);assert.equal(await now(),before);
        assert.equal((await snap()).expansion.simulation.jobs.length,0,'selecting is only a review');
        if(first){
            await select.focus();await session.step(1);
            assert.ok(await focus(select),'selection keeps focus through a minute');
            assert.equal(await select.inputValue(),id);
        }
        assert.match(await desc(go),/2 min/);await press(go);
    }else{
        await hit(button(id),'direct walk');await press(button(id));
    }
    const {expansion:s}=await snap(),job=s.simulation.jobs.find(j=>j.commandId.startsWith('book.lotm.cast_walk_'));
    assert.equal(job?.due-s.clock,2);
    assert.equal(await day().locator('[data-lotm-tent-incident]').count(),0,'in transit');
    await session.step(2);assert.equal((await snap()).expansion.simulation.people.player.location,place);
    await active();
    assert.equal(await picker().inputValue(),'','clear stale destination after arrival');
}
async function opening(){
    await session.open();
    await session.page.getByRole('button',{name:'Cross to another world: Tingen',exact:true}).click();
    await button('pick_beside').click();
    await session.page.getByRole('button',{name:'Confirm and cross to Tingen',exact:true}).click();
    await session.page.waitForFunction(id=>window.simulationTestHooks?.snapshot()?.expansion?.lotm?.entryProfile===id,pack.host.profile.id);
    await ready();
    assert.equal(await now(),0);assert.equal(await day().locator('[data-day-finish]').count(),0);
    assert.doesNotMatch(await desc(day()),/Wendy|Introduction/);
    await frame('first');await remember('first');
    await walk(data.place);await frame('first-tent');
    assert.doesNotMatch(await day().textContent(),/animal trainer|she thanks you/i);
    await hit(button('wait.until.520'),'first opening');
    await until(TENT.open);
    await finish(A.watch,TENT.watchMinutes);await frame('witness');
    assert.doesNotMatch(await day().locator('[data-lotm-object-acts]').textContent(),/she thanks you|find her tomorrow|the reader agrees/i);
    assert.equal(await button(A.referral).count(),0);
    assert.doesNotMatch(await day().locator('.lotm-day-plan').textContent(),/Introduction/);
    await finish(A.clarify,TENT.clarifyMinutes);await active();
    assert.equal(account(await snap()).trust,1);
    await remember('earned');await frame('earned');
    await press(loc('#center_mode_back'));await hit(entry(),'After Back');await frame('back');
    await press(entry());await active();await frame('return');
    await walk(data.notice.bakery);await hit(button(N.visit),'visit Wendy');
    await finish(N.visit,2);assert.equal(await now(),532);await frame('met');
    await press(button('wait.until.720'));
    await session.page.waitForFunction(()=>{const s=simulationTestHooks.snapshot().expansion;return s.clock-s.lotm.initializedAt>=537;});
    const stop=button('wait.stop');await hit(stop,'Stop waiting');assert.ok(await focus(stop));
    await frame('waiting');await press(stop);await active();
    const after=await now();assert.ok(after>532&&after<720,'player can stop early');
    await frame('stopped');
    await walk(market,{other:true,first:true});await frame('market');
    await until(1080);await walk(pack.host.profile.start,{other:true});await frame('home');
    await until(TENT.nextDay);await frame('day-two');
    await until(2423);await remember('return-limit');await frame('leave');
    await walk(data.place);
    assert.equal(await now(),2425);await frame('arrived');await remember('arrived');
}
try{
    await session.start();
    if(mode==='life')await opening();
    if(mode==='life'||mode==='choices')await choices();
    if(mode==='life'||mode==='paper')await paper();
    if(mode==='type')await typography();
    await Promise.all(pending);
    assert.deepEqual(served,expected);assert.deepEqual(session.errors,[]);
    await writeFile(join(out,'result.json'),JSON.stringify({mode,served:Object.fromEntries(served),receipts},null,2));
    console.log('Passed',mode,receipts.length,'screens',Object.fromEntries(served));
}catch(e){
    console.error(e.stack,session.errors.slice(-2));
    await session.page?.screenshot({path:join(out,'failure.png')}).catch(()=>{});
    process.exitCode=1;
}finally{await session.close();await server.close();}

async function choices(){
    // Both outcomes start with the same earned introduction and two-minute walk.
    if(mode!=='life')await resume('arrived');
    const plan=()=>day().locator('.lotm-day-plan');
    assert.match(await desc(plan()),/Introduction 5 \+ 15 min 16:45 In time Inquiry 20 \+ 15 min 17:00 Too late/);
    await hit(button(A.referral),'reader');await hit(button(A.inquire),'inquiry');
    await finish(A.inquire,20);
    assert.equal(account(await snap()).pence,480);assert.ok(await button(A.flyers).isDisabled());
    await frame('long-inquiry');
    await resume('return-limit');await until(2438);await frame('leave-late');
    await walk(data.place);assert.equal(await now(),2440);
    assert.match(await desc(plan()),/Introduction 5 \+ 15 min 17:00 Too late/);
    assert.ok(await button(A.inquire).isDisabled());await frame('last-introduction');
    await finish(A.referral,5);assert.ok(await button(A.flyers).isDisabled());
    await until(TENT.workClose);await frame('closed');
    assert.equal(account(await snap()).pence,480);
    // Stop an introduction and a round separately. Neither earns pay.
    await resume('arrived');
    await start(A.referral,5);await session.step(1);await hit(button('cancel'),'stop introduction');
    await press(button('cancel'));await active();assert.match(await desc(plan()),/16:46 In time/);
    await frame('cancel');await finish(A.referral,5);await start(A.flyers,15);
    await session.step(1);await frame('reserved');
    assert.equal(account(await snap()).purse,0);assert.equal(account(await snap()).pence,480);
    await press(button('cancel'));await active();await frame('refunded');
    assert.equal(account(await snap()).purse,2);assert.equal(account(await snap()).pence,480);
    assert.equal(await now(),2432);assert.ok(await button(A.flyers).isEnabled());
    // Take the short route on time using keyboard navigation.
    await resume('arrived');await active();
    await session.page.keyboard.press('Tab');await session.page.keyboard.press('Tab');
    assert.ok(await focus(button(A.referral)),'first live decision after the open heading');
    await session.page.keyboard.press('Enter');await session.step(5);
    await active();await frame('introduced');
    await hit(button(A.flyers),'flyer work');await finish(A.flyers,15);await active();
    const paid=account(await snap());
    assert.deepEqual(paid,{at:2445,pence:482,trust:1,purse:0,spare:1,bag:0,window:0,round:1,displayed:0});
    assert.equal(await day().locator('[data-day-finish]').count(),0);
    await frame('paid');await hit(button(N.spare),'spare notice');await finish(N.spare,2);
    assert.deepEqual(account(await snap()),{...paid,at:2447,spare:0,bag:1});
    await frame('carrying');await walk(data.notice.bakery);
    assert.ok(await button(N.post).isDisabled());await hit(button(N.post),'closed counter');
    await frame('bakery-late');await remember('bakery-late');
}
async function retained(){
    const after=await snap(),prior=account(after),knowledge=s=>s.expansion.simulation.knowledge.player;
    const check=async phase=>{
        const s=await snap();assert.deepEqual(account(s),prior,phase);
        for(const id of [N.visit,N.spare,N.post,A.clarify,A.referral,A.flyers])
            assert.deepEqual(knowledge(s)[id+'.seen'],knowledge(after)[id+'.seen'],phase+' observation '+id);
        assert.equal(await button(N.post).count(),0);assert.match(await desc(day()),/still beside the window/);
        await frame(phase);
    };
    await loc('#save_button').click();
    await session.page.reload();await ready();await check('reload');
    const download=session.page.waitForEvent('download');
    await loc('#save_to_file_button').click();
    const file=join(out,'day-export.txt');await (await download).saveAs(file);
    console.log('Export SHA-256',hash(await readFile(file)));
    const other=await serve(build);
    try{
        assert.notEqual(new URL(other.url).origin,new URL(server.url).origin);
        session.url=other.url+'?test_hooks=1';
        await session.open();assert.ok(!(await snap()).expansion?.lotm?.entryProfile);
        const loaded=session.page.waitForEvent('domcontentloaded');
        await loc('#saved_file_input').setInputFiles(file);await loaded;
        await ready();await check('import');
    }finally{await other.close();}
}
async function paper(){
    if(mode!=='life')await resume('bakery-late');
    const prior=account(await snap());
    assert.equal(prior.bag,1);assert.equal(prior.at,2449);
    const wait=button('wait.until.3412');
    await hit(wait,'Wendy return');assert.match(await desc(wait),/08:52 .*last visit with Wendy .*16 h 3 min/);
    await press(wait);await hit(button('wait.stop'),'stop overnight');
    await frame('overnight');
    // This branch uses the actual minute-by-minute wait, including event boundaries.
    await button('wait.stop').waitFor({state:'detached',timeout:45*60*1000});
    await active();assert.equal(await now(),3412);
    assert.deepEqual(account(await snap()),{...prior,at:3412});
    await hit(button(N.post),'post on return');await frame('morning');await remember('morning');
    await walk(data.place);await frame('kept');assert.equal(account(await snap()).bag,1);
    assert.equal(account(await snap()).window,0);
    await walk(data.notice.bakery);await frame('still-mine');assert.ok(await button(N.post).isEnabled());
    await resume('morning');
    await start(N.post,3);await session.step(1);
    assert.equal(account(await snap()).bag,0);assert.equal(account(await snap()).window,0);
    await press(button('cancel'));await active();await frame('paper-returned');
    assert.deepEqual(account(await snap()),{...prior,at:3413});
    await finish(N.post,3);await frame('posted');
    assert.deepEqual(account(await snap()),{...prior,at:3416,bag:0,window:1,displayed:1});
    assert.equal(await button(N.post).count(),0);
    await walk(data.place);assert.equal(await panel().locator('[data-lotm-handbill-summary]').count(),0);
    await frame('away');await walk(data.notice.bakery);
    await press(day().locator('[data-lotm-handbill-summary]'));await frame('window');
    assert.equal(account(await snap()).window,1);await retained();
}
async function typography(){
    for(const name of ['arrived','bakery-late']){
        await resume(name);
        for(const size of [17,21]){
            await loc('#workspace_navigation select').first().selectOption('customization');
            await loc('[data-text-size-preset="'+size+'"]').click();
            await session.page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,size);
            if(await loc('#center_mode_back').isVisible())await press(loc('#center_mode_back'));
            for(const [width,height] of [[1920,1080],[1366,768],[1280,800]]){
                await session.page.setViewportSize({width,height});
                await session.page.waitForTimeout(240);await press(entry());await active();
                const label=name+'-'+size+'-'+width;
                await frame(label);
                await hit(entry(),'Here');await hit(loc('#center_mode_back'),'Back');
                if(name==='arrived'){
                    await hit(button(A.referral),'introduction');await hit(button(A.inquire),'ordinary inquiry');
                    const plan=day().locator('.lotm-day-plan');
                    await hit(plan,'finish times');
                    const labels=await plan.locator('[data-day-finish] span').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height/parseFloat(getComputedStyle(n).lineHeight)));
                    assert.ok(labels.length===8&&labels.every(x=>x<1.25),label+' wraps within a timing label '+labels);
                }else{
                    await hit(button('wait.until.3412'),'wait for previous visit');await hit(button(N.post),'notice');
                }
            }
        }
    }
}
