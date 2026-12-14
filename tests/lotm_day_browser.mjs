// Run with a disposable build, output directory and the installed local cast.
// The default run earns the local checkpoints from PLAY. For a short replay
// supply "choices", "paper" or "type" and the earlier run's saves directory.
// "lead-shop", "lead-help" and "direct-shop" start at PLAY unless given
// a directory with the genuine be-arrival from one of these runs.
// Resume at opening time with a previous lead run's unchanged "opens" save.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Session} from '../scripts/playtest/lib.mjs';
import {serve} from '../scripts/perf/lib.mjs';
import {TENT,TENT_COMMANDS as A,tentIncidentData} from '../src/lotm_tent_incident.js';
import {bakeryCustomerPack} from '../src/lotm_bakery_customer.js';
import {CIRCUS_NOTICE as N} from '../src/lotm_circus_notice.js';
import {TENT_READING,TENT_REFUSAL,TENT_DECLINE,DIRECT_GROCERIES} from '../src/lotm_tent_refusal.js';

const [bundle,output,mode='life',from]=process.argv.slice(2);
const lead=/^lead-(shop|help)(-opens)?$/.test(mode);
assert.ok(bundle&&output&&(lead||['life','choices','paper','type','lead-type','direct-shop'].includes(mode)));
const build=resolve(bundle),out=resolve(output),saves=join(out,'saves');
await mkdir(saves,{recursive:true});
const pack=JSON.parse(await readFile('private_packs/lotm-cast/cast.json','utf8'));
const data=tentIncidentData(bakeryCustomerPack(pack)),market=pack.places.find(p=>p.indexId==='lotm.place.tingen-streets').id;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const expected=new Map();
for(const path of ['/dist/bundle.js','/style.css','/styles/workroom_tabs.css'])expected.set(path,hash(await readFile(join(build,path))));
const served=new Map(),pending=[],receipts=[],states=new Map();
const server=await serve(build),session=new Session({url:server.url+'?test_hooks=1',seed:87,wall:Date.UTC(2026,10,25,15),opTimeout:150000,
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
const active=async()=>{
    const current=await day().evaluate(n=>n===document.activeElement?'day':document.activeElement.outerHTML.slice(0,126));
    assert.equal(current,'day','return focus to the day');
};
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
async function ready(enterDay=true){
    await session.page.waitForFunction(()=>!!window.simulationTestHooks);
    await session.page.evaluate(()=>simulationTestHooks.pause());
    const play=loc('#loading_screen_play_button');
    if(await play.isVisible())await play.click();
    await session.page.evaluate(()=>document.fonts.ready);
    if(!enterDay)return;
    await entry().waitFor({state:'visible'});
    await hit(entry(),'Today in Tingen');
    await press(entry());await active();
}
async function leadArrival(){
    if(from)return resume('be-arrival');
    await session.open();
    await session.page.getByRole('button',{name:'Cross to another world: Tingen',exact:true}).click();
    await button('pick_be').click();
    await session.page.getByRole('button',{name:'Start this new life',exact:true}).click();
    await session.page.waitForFunction(id=>window.simulationTestHooks?.snapshot()?.expansion?.lotm?.entryProfile===id,pack.leadLife.profile.id);
    await ready(false);
    if(!await panel().isVisible())await loc('#workspace_navigation select').first().selectOption('lotm');
    const here=panel().getByRole('tab',{name:'Here',exact:true});
    if(await here.getAttribute('aria-selected')!=='true')await here.click();
    async function expose(id){
        const b=button(id);assert.equal(await b.count(),1,id);
        const folded=b.locator('xpath=ancestor::details[not(@open)][last()]');
        for(let n=await b.locator('xpath=ancestor::details[not(@open)]').count();n>0;n--)
            await folded.locator(':scope > summary').click();
        await b.scrollIntoViewIfNeeded();return b;
    }
    async function travel(to){
        if((await snap()).expansion.simulation.people.player.location===to)return;
        await press(await expose('lotm.move.'+to));
        const {clock,simulation}= (await snap()).expansion;
        const job=simulation.jobs.find(j=>j.commandId.startsWith('book.lotm.cast_walk_'));
        assert.ok(job?.due>clock);await session.step(job.due-clock);
        assert.equal((await snap()).expansion.simulation.people.player.location,to);
    }
    const {acts,sequences}=pack.householdActs;
    const depart=sequences.flatMap(s=>s.stages).find(a=>a.commandId==='book.lotm.excursion.depart');
    const opening=sequences.find(s=>s.id==='opening_household');
    for(const stage of [...opening.stages,depart,{commandId:'book.lotm.excursion.bread'}]){
        if(stage.readyOffset!=null)await until(stage.readyOffset);
        const a=acts.find(o=>o.id===stage.commandId);
        await travel(a.place);await expose(a.id);await finish(a.id,a.minutes);
    }
    await travel(data.place);await until(TENT.open);
    await ready();await remember('be-arrival');
}
async function resume(name,directory=from){
    let save=states.get(name);
    if(!save){
        const dir=resolve(directory),bytes=await readFile(join(dir,name+'.json'));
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
    if(lead||mode==='direct-shop')assert.equal(await picker().count(),0,'no borrowed directory');
    else assert.equal(await picker().inputValue(),'','clear stale destination after arrival');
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
    if(mode==='type'||mode==='lead-type')await typography();
    if(mode==='direct-shop')await directShop();
    if(lead)await compareLead();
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
async function retained(leadProof){
    const after=await snap(),prior=account(after),knowledge=s=>s.expansion.simulation.knowledge.player;
    const check=async phase=>{
        const s=await snap();assert.deepEqual(account(s),prior,phase);
        for(const id of [N.visit,N.spare,N.post,A.clarify,A.referral,A.flyers,A.inquire,TENT_READING,TENT_REFUSAL,TENT_DECLINE])
            assert.deepEqual(knowledge(s)[id+'.seen'],knowledge(after)[id+'.seen'],phase+' observation '+id);
        assert.equal(await button(N.post).count(),0);
        if(leadProof)await leadProof(s);
        else assert.match(await desc(day()),/still beside the window/);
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
    const cases=mode==='type'?[['arrived'],['bakery-late']]:[['be-arrival'],['klein-response'],
        ...(process.argv[6]?[['bought',process.argv[6]]]:[]),...(process.argv[7]?[['close-call',process.argv[7]]]:[])];
    for(const [name,directory] of cases){
        await resume(name,directory);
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
                if(name==='be-arrival'){
                    await hit(button(TENT_READING),'free reading');
                    await hit(button(TENT_REFUSAL),'skip reading');
                    await hit(day().locator('[data-lotm-task-alternative] button'),'walk to market');
                }else if(name==='klein-response'){
                    const openAt=(await snap()).expansion.lotm.initializedAt+TENT.nextDay;
                    await hit(button('wait.until.'+openAt),'next shift');
                    await hit(day().locator('.lotm-day-plan'),'tomorrow');
                }else if(name==='bought'){
                    await hit(button('lotm.move.'+data.place),'return');
                    await hit(day().locator('.lotm-day-plan'),'arrival estimate');
                    await hit(day().locator('[data-lotm-arc] button[data-lotm]'),'home');
                }else if(name==='arrived'||name==='close-call'){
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

// Spend the same ten minutes two ways. No state, time or inventory edits.
// Walk, ask, earn and transfer through the existing browser controls.
async function compareLead(){
    const help=mode.startsWith('lead-help');
    const sale=pack.householdActs.acts.find(a=>a.id==='book.lotm.excursion.market');
    const plan=()=>day().locator('.lotm-day-plan');
    const report=()=>day().locator('[data-lotm-tent-incident]');
    const proof=s=>{
        const a=s.expansion.actors.player,k=s.expansion.simulation.knowledge.player;
        assert.equal(!!a.completed[TENT_READING],help);
        assert.equal(!!k[TENT_READING+'.seen'],help);
        assert.equal(!!a.completed[TENT_REFUSAL],!help);
        assert.equal(!!a.completed[sale.id],!help);
        assert.equal(account(s).trust,Number(help));
        assert.equal(!!a.completed[N.visit],false);
    };
    if(!mode.endsWith('-opens')){
        await leadArrival();
        assert.equal(await now(),520);assert.equal(account(await snap()).pence,16);
        await hit(button(TENT_READING),'reading');await hit(button(TENT_REFUSAL),'decline the free offer');
        await hit(button('lotm.move.'+sale.place),'market alternative');
        assert.doesNotMatch(await desc(day()),/the fool|animal trainer|referral|introduction|Wendy/i);
        assert.equal(await button(A.referral).count(),0);
        await frame('arrival');
        await press(loc('#center_mode_back'));await hit(entry(),'after Back');await frame('back');
        await press(entry());await active();
        if(help){
            await finish(TENT_READING,5);await frame('read');
            await finish(A.clarify,3);await frame('clarified');
            await finish(TENT_DECLINE,2);
        }else{
            await finish(TENT_REFUSAL,1);await frame('declined');
            await walk(sale.place);await hit(button(sale.id),'purchase');
            assert.equal(await button(DIRECT_GROCERIES).count(),0,'only one purchase');
            await frame('shop');await finish(sale.id,sale.minutes);
            assert.equal(account(await snap()).pence,0);
            await hit(button('lotm.move.'+data.place),'return from market');
            assert.match(await desc(plan()),/Arrive 08:50/);
            await frame('bought');await remember('bought');await walk(data.place);
            assert.match(await desc(report()),/bought the groceries/);
            assert.doesNotMatch(await desc(report()),/next stop/);
        }
        assert.equal(await now(),530);proof(await snap());
        assert.equal(await button(A.referral).count(),Number(help));
        await hit(plan(),'work estimate');await frame('same-time');await remember('same-time');
        const openAt=(await snap()).expansion.lotm.initializedAt+TENT.nextDay;
        const wait=button('wait.until.'+openAt);
        assert.match(await desc(wait),/circus work.*23 h 50 min/);
        // The visible overnight wait is also exercised in the entry test.
        // Step actual game minutes here so the two branches reach the same time.
        for(const at of [1250,TENT.nextDay]){
            await until(at);console.log('Reached',at);
        }
        await remember('opens');
    }else await resume('opens');
    proof(await snap());assert.equal(await now(),TENT.nextDay);
    assert.equal(await button(A.referral).count(),Number(help));
    await frame('opens');await hit(button(A.inquire),'ordinary work');
    await until(2425);await remember('close-call');await frame('close-call');
    proof(await snap());await hit(plan(),'finish time');
    assert.match(await desc(plan()),/Inquiry 20 \+ 15 min 17:00 Too late/);
    assert.equal(await button(A.referral).count(),Number(help));
    if(help){
        assert.match(await desc(plan()),/Introduction 5 \+ 15 min 16:45 In time/);
        await hit(button(A.referral),'earned introduction');
        await finish(A.referral,5);
    }else{
        assert.doesNotMatch(await desc(day()),/Introduction|market is your next stop|work tomorrow/i);
        await finish(A.inquire,20);
        assert.ok(await button(A.flyers).isDisabled());
        assert.equal(account(await snap()).pence,0);await frame('missed');
        await until(TENT.workClose);await frame('closed');
        assert.match(await desc(report()),/ended/);
        assert.equal(account(await snap()).purse,2);
        // Explore the earlier choice on a separate copy. This is not a rewind in play.
        await resume('opens');proof(await snap());
        await finish(A.inquire,20);
    }
    const before=account(await snap());assert.equal(before.purse,2);
    await frame('hired');await hit(button(A.flyers),'flyer round');
    await start(A.flyers,15);assert.equal(account(await snap()).purse,0);
    await frame('working');await session.step(15);
    const check=async s=>{
        proof(s);
        assert.deepEqual(account(s),{...before,purse:0,pence:before.pence+2,round:1,at:help?2445:1995});
        assert.equal(await day().locator('[data-day-finish]').count(),0);
        assert.match(await desc(report()),/paid two pence/i);
        assert.equal(await button(A.flyers).count(),0);
    };
    await check(await snap());await frame('paid');await remember('paid');
    await retained(check);
}

// A walk straight to the market costs two minutes and does not also spend
// the minute for an explicit refusal. The optional free offer can still wait.
async function directShop(){
    const sale=pack.householdActs.acts.find(a=>a.id==='book.lotm.excursion.market');
    await leadArrival();
    await hit(button('lotm.move.'+sale.place),'direct market option');
    await frame('start');await walk(sale.place);
    assert.equal(await now(),522);
    await hit(button(DIRECT_GROCERIES),'shop first');
    assert.equal(await button(sale.id).count(),0,'only one purchase');
    await frame('direct');
    await finish(DIRECT_GROCERIES,sale.minutes);
    await frame('bought');
    await hit(button('lotm.move.'+data.place),'return after direct purchase');
    await walk(data.place);await frame('returned');
    const s=await snap(),done=s.expansion.actors.player.completed;
    assert.equal(elapsed(s),529);assert.equal(account(s).pence,0);assert.equal(account(s).trust,0);
    assert.equal(done[DIRECT_GROCERIES],1);
    for(const id of [sale.id,TENT_REFUSAL,TENT_READING])assert.ok(!done[id],id+' never ran');
    assert.ok(await button(TENT_READING).isEnabled());
    assert.equal(await button(TENT_DECLINE).count(),0,'no interpretation before a reading');
    assert.equal(await button(A.referral).count(),0);
    assert.doesNotMatch(await desc(day()),/bought the groceries.*declin|skipped the reading|the fool|animal trainer/i);
    await finish(TENT_READING,5);
    assert.ok(await button(TENT_DECLINE).isEnabled());
    assert.equal(await button(A.referral).count(),0);
    await frame('reading');
    await finish(A.clarify,3);await finish(TENT_DECLINE,2);
    const both=await snap();
    assert.equal(elapsed(both),539);assert.equal(account(both).trust,1);
    assert.equal(account(both).pence,0);assert.equal(both.expansion.actors.player.completed[DIRECT_GROCERIES],1);
    assert.ok(!both.expansion.actors.player.completed[sale.id]);
    assert.equal(await button(A.referral).count(),1);
    await frame('both');
}
