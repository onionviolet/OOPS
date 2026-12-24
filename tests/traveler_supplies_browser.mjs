// node tests/traveler_supplies_browser.mjs BUILD OUT EARNED_OIL_SAVE [journey|direct|reserve|late|type]
// For crowd / transfer checks append an unchanged checkpoint path and its SHA-256.
// Continue the earned Village life just before oiling ten independently
// harvested pelts. Only the opening save and the game's own exports enter
// each fresh context. The simulation clock runs via ordinary ticks.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {serve} from '../scripts/perf/lib.mjs';
import {Session} from '../scripts/playtest/lib.mjs';

const [bundle,out,input,mode='journey',point,digest]=process.argv.slice(2);
assert.ok(bundle&&out&&input&&['journey','direct','reserve','late','type','transfer','crowd'].includes(mode));
const build=resolve(bundle),bytes=await readFile(input),initial=JSON.parse(bytes);
const hash=b=>createHash('sha256').update(b).digest('hex');
const expected=new Map(),actual=new Map(),pending=[],frames=[];
for(const file of ['/dist/bundle.js','/style.css','/styles/ui_tokens.css','/styles/nearby_context_view.css'])expected.set(file,hash(await readFile(join(build,file))));
await mkdir(out,{recursive:true});
const server=await serve(build),session=new Session({url:server.url+'?test_hooks=1',seed:87,wall:Date.UTC(2026,10,25,15),opTimeout:18000,
    hooks:{beforeOpen:async context=>context.on('response',r=>{
        const path=new URL(r.url()).pathname;
        if(expected.has(path)&&r.status()===200)pending.push(r.body().then(b=>actual.set(path,hash(b))).catch(e=>actual.set(path,e.message)));
    })}});
const sel=s=>session.page.locator(s),nav=()=>sel('#workspace_navigation select').first();
const panel=()=>sel('#generated_people_panel'),back=()=>sel('#center_mode_back');
const person=()=>panel().locator('[data-generated-person=traveler_2]');
const summary=()=>person().locator(':scope > summary');
const picker=()=>person().getByRole('combobox',{name:'Rat pelt for Dessa Harrow'});
const command=(name,root=panel())=>root.locator('[data-generated-action="'+name+'"],[data-story-request="'+name+'"]');
const here=()=>sel('[data-nearby-verb="talk:traveler_2"]');
const snap=()=>session.page.evaluate(()=>simulationTestHooks.snapshot());
const press=b=>b.press('Enter'),focused=b=>b.evaluate(n=>document.activeElement===n);
const wait=ms=>session.page.waitForTimeout(ms);
const bag=s=>s.inventories.person.main_character;
const keys=(s,id)=>Object.keys(bag(s)).filter(k=>JSON.parse(k).id===id).sort();
const pelts=s=>keys(s,'Rat pelt');
const mender=s=>s.generated_people.people.find(p=>p.id==='traveler_2');
const request=s=>s.generated_people.storyRequests?.requests.at(-1);
const tool=s=>mender(s).possessions.toolRoll;
const chosen=pelts(initial).find(k=>JSON.parse(k).lineage.history.at(-1).at===518011901);
// Enabling encounters also enables an independent one-coin ambient event.
// Count witnessed occurrences at each tick window before old records retire.
const gifts=new Set();
function countGifts(s){
    for(const e of Object.values(s.expansion.simulation.events)){
        if(e.definitionId==='village.cow_on_the_road'&&e.status==='resolved'&&e.at>initial.expansion.clock)gifts.add(e.id);
    }
}
function checkStock(s,paid){
    assert.deepEqual(pelts(s),pelts(initial).filter(k=>!paid||k!==chosen));
    for(const k of pelts(s))assert.equal(bag(s)[k].count,1);
    for(const id of ['Portable leatherworking kit','Lamp oil']){
        assert.deepEqual(keys(s,id),keys(initial,id));
        for(const k of keys(s,id))assert.equal(bag(s)[k].count,bag(initial)[k].count);
    }
    assert.deepEqual(s.expansion.actors.player.facts['mender.method.fold'],initial.expansion.actors.player.facts['mender.method.fold']);
    assert.equal(s.character.money,(paid?166:70)+gifts.size);
    assert.equal(mender(s).possessions.coins,paid||request(s)?.held?3:99);
    assert.equal(mender(s).goal.fulfilled,paid);
    assert.equal(mender(s).relationship,paid?'helped with supplies':null);
    if(paid){
        assert.equal(tool(s).key,chosen);
        assert.equal(mender(s).possessions.supplies['Rat pelt'],tool(s).patchedAt===null?1:undefined);
        assert.equal(tool(s).requestId,request(s)?.id??null);
    }else assert.equal(tool(s),undefined);
}
async function hit(b,name){
    assert.equal(await b.count(),1,name);
    const box=await b.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return {y:Math.round(r.y),h:Math.round(r.height),visible:r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)))};
    });
    assert.ok(box.visible,name+' accessible without scrolling '+JSON.stringify(box));
}
async function frame(name,{check=true,save=false}={}){
    await session.page.mouse.move(8,6);await wait(275);
    await session.page.screenshot({path:join(out,name+'.png')});
    const s=save?await session.save():await snap();
    if(save)await writeFile(join(out,name+'.json'),JSON.stringify(s));
    const p=s.generated_people&&mender(s);
    const entry={name,at:s.expansion.clock,money:s.character.money,pelts:pelts(s).length,status:p?.status,
        held:p&&request(s)?.held,fee:p?.possessions.coins,use:p?.possessions.toolRoll?.patchedAt,ambient:gifts.size};
    frames.push(entry);console.log(JSON.stringify(entry));
    if(check){
        const exit=sel('[data-nearby-verb="go:Wild willow stand"]');
        await hit(await exit.isVisible()?exit:sel('#current_focus [data-nearby-group=exits]'),'Ways out');
        await hit(sel('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first(),'quest');
        if(await panel().isVisible())await hit(back(),'Back');
        assert.equal((await session.uiCheck()).pageOverflow,0);
    }
    return s;
}
async function show(){
    await nav().selectOption('village-travelers');
    await panel().waitFor({state:'visible'});
    if(!await panel().evaluate(n=>n.open))await press(panel().locator(':scope > summary'));
}
async function meet(){
    await session.open(initial);await session.page.evaluate(()=>document.fonts.ready);
    await show();await frame('welcome');
    await press(command('enroll'));await frame('visitors');
    assert.doesNotMatch(await panel().innerText(),/Dessa|tool roll/i);
    await press(back());
    if(!await here().isVisible())await press(sel('#current_focus [data-board-group=people]'));
    await frame('here');await hit(here(),'Here meet');
    await press(here());await wait(180);
    assert.ok(await focused(command('meet',person())));
    await session.page.keyboard.press('Enter');await picker().waitFor({state:'visible'});
    const s=await frame('met',{save:true});
    assert.equal(mender(s).name,'Dessa Harrow');assert.equal(mender(s).goal.askId,'mender.patch');
    checkStock(s,false);
    assert.ok(await focused(picker()),'meeting leaves focus on the pelt chooser');
    await press(back());await press(here());await wait(180);
    assert.ok(await focused(picker()),'Here restores the supply decision');
}
async function choose(reserved){
    const before=await snap();
    const give=command(reserved?'deliver':'help',person());
    assert.ok(await give.isDisabled());assert.equal(await picker().inputValue(),'');
    const labels=await picker().locator('option').allTextContents();
    assert.equal(labels.length,11);assert.equal(new Set(labels).size,11);
    assert.equal(labels.filter(x=>x.includes('damaged, 75%')).length,4);
    assert.ok(labels.every(x=>!x.includes('5180')));
    assert.equal(labels.find(x=>x.startsWith('scraps')),'scraps, 70% · 01/04 11:41');
    await picker().press('s');
    assert.equal(await picker().inputValue(),chosen);
    assert.match(await person().innerText(),/Give 1 of 10 · Keep 9/);
    assert.match(await person().innerText(),reserved?/96 wood coins reserved/:/96 wood coins from Dessa/);
    await frame('chosen');await hit(picker(),'pelt chooser');await hit(give,'spend');
    await press(person().getByText('Pelt history',{exact:true}));
    assert.match(await person().innerText(),/batch 518011901/);
    await frame('origin');await press(person().getByText('Pelt history',{exact:true}));
    await picker().focus();await session.page.keyboard.press('Tab');
    assert.ok(await focused(give),'one tab to the reviewed spend');
    await session.page.keyboard.press('Enter');await wait(280);
    const after=await frame('paid',{save:true});checkStock(after,true);
    assert.equal(after.character.money-before.character.money,96);
    assert.equal(tool(after).patchedAt,null);assert.equal(tool(after).receivedAt,after.generated_people.lastMinute);
    assert.equal(await give.count(),0);assert.equal(await person().locator('[data-tool-roll=packed]').count(),1);
    assert.match(await person().innerText(),/11:41/);assert.ok(await focused(summary()));
}
async function pass(minutes){
    const base=(await snap()).expansion.clock;
    let elapsed=0;
    while(elapsed<minutes){
        const step=Math.min(720,minutes-elapsed);
        await session.step(step);elapsed+=step;
        const s=await snap();
        assert.equal(s.expansion.clock,base+elapsed,'ordinary played time');
        countGifts(s);checkStock(s,mode==='journey');
        console.log('Played',elapsed,'of',minutes,'minutes',mender(s).status,'separate gifts',gifts.size);
        if(minutes===4320&&elapsed===2880){
            await wait(1300);
            await frame('all-visitors',{save:true});
        }
    }
    await wait(1300);
}
async function journey(paid){
    const before=await snap(),time=before.generated_people.lastMinute;
    await pass(4320);
    const away=await frame('away',{save:true});checkStock(away,paid);
    assert.equal(mender(away).status,'on_road');
    assert.equal(await person().locator('[data-tool-roll]').count(),0);
    assert.doesNotMatch(await person().innerText(),/Tool roll patched/);
    assert.match(await person().innerText(),/Expected back 07\/04 11:34/);
    if(paid)assert.equal(tool(away).patchedAt,time+4320);
    else {
        assert.equal(request(away).held,96);assert.ok(await command('deliver',person()).isDisabled());
        assert.ok(await command('decline',person()).isDisabled());
    }
    await pass(2880);
    const returned=await frame('return',{save:true});checkStock(returned,paid);
    assert.equal(mender(returned).status,'visiting');
    if(paid){
        assert.deepEqual(tool(returned),tool(away));
        assert.match(await person().innerText(),/Tool roll patched/);
        assert.match(await person().innerText(),/11:41/);
        await hit(person().locator('[data-tool-roll=patched]'),'use');
        assert.equal(await command('help',person()).count(),0);
    }else{
        assert.equal(request(returned).held,96);assert.ok(await picker().isEnabled());
        assert.equal(await picker().inputValue(),'');assert.doesNotMatch(await person().innerText(),/Tool roll patched/);
    }
}
async function ready(){
    await session.page.waitForFunction(()=>!!window.simulationTestHooks,null,{timeout:120000});
    await session.page.evaluate(()=>simulationTestHooks.pause());
    const play=sel('#loading_screen_play_button');if(await play.isVisible())await play.click();
    await session.page.evaluate(()=>document.fonts.ready);
    await show();
}
async function retained(){
    const before=await snap();
    const check=async label=>{
        if(!await person().evaluate(n=>n.open))await press(summary());
        const s=await frame(label);checkStock(s,true);
        assert.deepEqual(mender(s),mender(before),label+' owner and exact provenance');
        assert.deepEqual(s.generated_people.storyRequests,before.generated_people.storyRequests);
        assert.deepEqual(s.expansion.loreHistory,before.expansion.loreHistory);
        assert.match(await person().innerText(),tool(before).patchedAt===null?/One pelt set aside/:/Tool roll patched/);
        assert.equal(await command('help',person()).count(),0);
    };
    await sel('#save_button').click();await session.page.reload();await ready();await check('reload');
    const download=session.page.waitForEvent('download');
    await sel('#save_to_file_button').click();
    const file=join(out,'saved-export.txt');await (await download).saveAs(file);
    console.log('Export SHA-256',hash(await readFile(file)));
    const other=await serve(build);
    try{
        assert.notEqual(new URL(server.url).origin,new URL(other.url).origin);
        session.url=other.url+'?test_hooks=1';
        await session.open();assert.ok(!(await snap()).generated_people);
        const loaded=session.page.waitForEvent('domcontentloaded');
        await sel('#saved_file_input').setInputFiles(file);await loaded;await ready();await check('import');
    }finally{await other.close();}
}
try{
    console.log('Input SHA-256',hash(bytes),mode);
    assert.equal(pelts(initial).length,10);assert.ok(chosen);
    await session.start();
    if(mode==='crowd'||mode==='transfer'){
        const b=await readFile(point);assert.equal(hash(b),digest);
        const s=JSON.parse(b);countGifts(s);checkStock(s,mode==='transfer');
        await session.open(s);await session.page.evaluate(()=>document.fonts.ready);
        const loaded=await snap();assert.deepEqual(mender(loaded),mender(s));
        checkStock(loaded,mode==='transfer');
    }else await meet();
    if(mode==='transfer')await retained();
    else if(mode==='journey'||mode==='direct'){
        await press(command('review'));assert.ok(await focused(picker()));
        await choose(false);
        if(mode==='journey')await journey(true);
        await retained();
    }else if(mode==='type'||mode==='crowd')await typography();
    else await reserve();
    await Promise.all(pending);assert.deepEqual(actual,expected);
    assert.deepEqual(session.errors,[]);
    await writeFile(join(out,'result.json'),JSON.stringify({mode,source:hash(bytes),checkpoint:digest,build:Object.fromEntries(expected),gifts:[...gifts],frames},null,2));
    console.log('PASS',mode,frames.length,'screens');
}catch(e){
    if(session.page)await session.page.screenshot({path:join(out,'failed.png')}).catch(()=>{});
    console.error(e.stack?.slice(0,1336),session.errors.slice(0,1));process.exitCode=1;
}finally{await session.close();await server.close();}
async function reserve(){
    const hint=/start Village encounters in Notebook/;
    assert.match(await panel().textContent(),hint);
    await nav().selectOption('notebook');
    await press(sel('#notebook_tab_people'));
    const notebook=sel('#storylet_panel');
    if(!await notebook.evaluate(n=>n.open))await press(notebook.locator(':scope > summary'));
    await press(notebook.getByRole('button',{name:'Begin Village encounters'}));
    await show();
    assert.doesNotMatch(await panel().textContent(),hint);
    await press(command('enable'));
    await press(command('raise',panel().locator('[data-patch-lead=traveler_2]')));
    const offer=await frame('offer');checkStock(offer,false);
    assert.equal(request(offer).issuer,mender(offer).id);assert.equal(request(offer).held,96);
    await press(command('take',person()));
    const pending=await frame('taken',{save:true});
    assert.equal(request(pending).status,'accepted');checkStock(pending,false);
    await sel('#save_button').click();await session.page.reload();await ready();
    assert.ok(await picker().isVisible(),'accepted request reopens on reload');
    assert.equal(await picker().inputValue(),'');
    await frame('pending');
    if(mode==='late')await journey(false);
    else {
        await picker().press('s');assert.equal(await picker().inputValue(),chosen);
        await press(command('decline',person()));
        const keep=await frame('kept');checkStock(keep,false);
        assert.equal(request(keep).held,0);assert.equal(request(keep).status,'declined');
        assert.equal(mender(keep).possessions.coins,99);
        await press(command('raise',person()));await press(command('take',person()));
        assert.notEqual(request(await snap()).id,request(keep).id);
    }
    await choose(true);
    const after=await snap(),r=request(after);
    assert.equal(r.status,'delivered');assert.equal(r.held,0);
    const receipt=after.expansion.loreHistory.receipts.find(v=>v.id===r.receiptId);
    assert.equal(receipt.applied.filter(d=>d.kind==='item').length,2);
    assert.equal(receipt.applied[0].key,receipt.applied[1].key);
    assert.deepEqual(receipt.applied.map(d=>d.delta),[-1,1,96,-96]);
    assert.doesNotMatch(await panel().innerText(),/story[.]outcome|Supply reach:/);
    await press(person().getByText('Request history',{exact:true}));
    assert.match(await person().innerText(),/delivered one Rat pelt to Dessa Harrow/);
    await frame('history');await press(person().getByText('Request history',{exact:true}));
    await press(command('settle',person()));
    const resident=await frame('settled',{save:true});checkStock(resident,true);
    assert.equal(mender(resident).status,'resident');assert.equal(tool(resident).patchedAt,resident.generated_people.lastMinute);
    assert.equal(await command('settle',person()).count(),0);
    await retained();
}
async function typography(){
    for(const size of [17,21]){
        await nav().selectOption('customization');
        await sel('[data-text-size-preset="'+size+'"]').click();
        await session.page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,size);
        if(await back().isVisible())await press(back());
        for(const [width,height] of [[1920,1080],[1366,768],[1280,800]]){
            await session.page.setViewportSize({width,height});await wait(300);
            if(!await here().isVisible())await press(sel('#current_focus [data-board-group=people]'));
            const people=sel('#current_focus [data-nearby-group=people]');
            const all=people.locator('.nearby-row button:visible');
            assert.equal(await all.count(),mode==='crowd'?16:12);
            for(const b of await all.all())await hit(b,'all visible names and direct actions');
            if(mode==='crowd'){
                for(const n of [1,2])await hit(people.getByRole('button',{name:'Meet hill courier '+n,exact:true}),'courier '+n);
            }
            const wend=people.getByRole('button',{name:'Wend, the old craftsman',exact:true});
            assert.match(await wend.innerText(),/Wend\s*craftsman/);
            await frame('here-'+size+'-'+width);
            await hit(here(),'Here');
            await press(here());await wait(250);assert.ok(await focused(picker()));
            const options=await picker().locator('option').allTextContents();
            for(const index of [1,3]){
                const label=options.filter(l=>l.includes('damaged, 75%'))[index];
                await picker().selectOption({label});
                assert.equal(await picker().evaluate(n=>n.selectedOptions[0].textContent),label);
                await frame('fit-'+size+'-'+width+'-'+index);
                await hit(picker(),'harvest picker');await hit(command(mode==='crowd'?'deliver':'help',person()),'one spend');
                if(mode==='crowd')await hit(command('decline',person()),'keep the pelt');
                assert.match(await person().innerText(),/Keep 9/);
                checkStock(await snap(),false);
            }
            await press(back());await wait(300);
        }
    }
}
