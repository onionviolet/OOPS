import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {openPanel} from '../fixture_browser.cjs';
import {serve} from '../perf/lib.mjs';
import {Session} from './lib.mjs';

const hostRoot=resolve(process.argv[2]||'.local/headline/throwaway-host');
const hostSnapshot=JSON.parse(await readFile(join(hostRoot,'builds/latest.json'),'utf8'));
const build=join(hostRoot,'builds',hostSnapshot.id),out=resolve(process.argv[3]||'.local/headline/proof');
await mkdir(out,{recursive:true});
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
const source={hostSnapshot:hostSnapshot.id,hostFiles:hostSnapshot.files,commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
    tracked:git('ls-files').split('\n').length,bundleSha256:hash(await readFile(join(build,'dist/bundle.js'))),
    cssSha256:hash(await readFile(join(build,'style.css')))};
assert.equal(source.commit,process.env.HEADLINE_SOURCE_SHA||'2470e8171b6a37707454410878ff138cfec2dfa3');
assert.ok(!existsSync('private_packs')&&!existsSync(join(build,'private_packs')));
assert.equal(git('status','--porcelain','--untracked-files=no'),'');
const origins=await Promise.all([serve(build),serve(build)]);
const sessions=[],bundleRequests=[],manifestStatus=[],pageErrors=[],journey=[],selections=[];
const pack='book.ri.lead', id=name=>pack+'.'+name;
const panel=p=>p.locator('#structured_pack_panel');
const button=(p,name)=>p.locator(`[data-structured-action="${id(name)}"]`);
const get=p=>p.evaluate(()=>simulationTestHooks.snapshot());
const items={
    stone:id('refinement.primeval_stone'),partial:id('refinement.drawn_stone'),
    moon:id('selection.moonlight_gu'),bamboo:id('vital.bamboo_wine'),petals:id('dorm.petals'),
    worm:id('vital.liquor_worm'),refinedMoon:id('vital.refined_moonlight')
};
function state(s){
    const {clock,actors,simulation}=s.expansion;
    return {clock,place:s['current location'],personPlace:simulation?.people.player.location,
        reserve:simulation?.energies?.player?.[id('primeval')]?.reserve??null,
        aperture:simulation?.faculties?.player?.[id('aperture')]?.active??false,
        sources:Object.keys(actors.player.sources).filter(n=>n.startsWith(pack)).sort(),
        bag:Object.fromEntries(Object.entries(items).map(([name,k])=>[name,s.inventories.person.main_character[JSON.stringify({id:k})]?.count??0])),
        allGu:Object.entries(s.inventories.person.main_character).filter(([k])=>k.includes(pack)),
        completed:Object.fromEntries(Object.entries(actors.player.completed).filter(([k])=>k.startsWith(pack))),
        facts:Object.fromEntries(Object.entries(actors.player.facts).filter(([k])=>k.startsWith(pack))),
        knowledge:Object.fromEntries(Object.entries(simulation?.knowledge.player||{}).filter(([k])=>k.startsWith(pack)).map(([k,v])=>[k,v.value])),
        jobs:(simulation?.jobs||[]).filter(j=>j.actorId==='player').map(({commandId,due})=>({commandId,due})),
        pin:s.content_packs.structured};
}
const inspect=async p=>state(await get(p));
async function ready(p){
    await p.waitForFunction(()=>!!window.simulationTestHooks);
    await p.evaluate(()=>simulationTestHooks.pause());
    const play=p.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click({force:true});
    await p.waitForFunction(()=>document.documentElement.dataset.startScreen==='closed');
}
async function start(origin){
    const session=new Session({url:origin.url+'?test_hooks=1',seed:29,wall:new Date(2026,11,3,9).getTime(),
        opTimeout:60000,hooks:{beforeOpen:context=>context.on('response',r=>{
            const path=new URL(r.url()).pathname;
            if(path==='/dist/bundle.js')bundleRequests.push(r.body().then(hash));
            if(path==='/private_packs/manifest.json')manifestStatus.push(r.status());
        })}});
    sessions.push(session);
    await session.start();await session.open();
    const p=session.page;p.on('dialog',d=>d.accept());
    p.on('pageerror',e=>pageErrors.push(e.message));
    await ready(p);return p;
}
async function click(el){
    await el.waitFor({state:'attached'});
    await el.evaluate(node=>{for(let p=node.parentElement;p?.id!=='structured_pack_panel'&&p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
    assert.ok(await el.isEnabled(),await el.evaluate(n=>n.parentElement.innerText));
    await el.click();
}
async function pick(p,name){
    await openPanel(p,'beginning');
    const el=p.locator(`[data-structured-extension="${id(name)}"]`);
    await click(el);selections.push(name);
}
async function act(p,name){
    await openPanel(p,'beginning');
    const before=await inspect(p);
    console.log('Action',name,before.clock);
    await click(button(p,name));
    let now=await inspect(p);
    for(let i=0;now.jobs.length&&i<160;i++){
        const previous=now.clock;
        await p.evaluate(n=>simulationTestHooks.workTicks(n),Math.min(160,now.jobs[0].due-now.clock));
        now=await inspect(p);
        assert.ok(now.clock>previous||!now.jobs.length,name+' stayed pending');
    }
    assert.equal(now.jobs.length,0,name);
    assert.equal(now.completed[id(name)],(before.completed[id(name)]||0)+1,name);
    assert.equal(now.place,now.personPlace,name+' native location');
    journey.push({action:name,minutes:now.clock-before.clock,place:now.place,reserve:now.reserve,stones:now.bag.stone});
    return now;
}
async function screenshot(p,name,width,height,px,selector){
    await p.setViewportSize({width,height});
    await p.locator(`[data-text-size-preset="${px}"]`).evaluate(n=>n.click());
    await openPanel(p,'beginning');
    if(selector){
        await panel(p).locator('details.structured-status-details').evaluateAll(nodes=>nodes.forEach(node=>{node.open=true;}));
        const el=panel(p).getByText(selector).filter({visible:true}).first();
        await el.scrollIntoViewIfNeeded();
        assert.equal(await el.evaluate(n=>getComputedStyle(n).fontSize),px+'px');
    }
    await p.screenshot({path:join(out,name)});
}
async function exportFile(p){
    const wait=p.waitForEvent('download');
    await p.locator('#save_to_file_button').click();
    const bytes=await readFile(await(await wait).path());
    assert.match(bytes.toString(),/^YAIR-UTF8-1:/);return bytes;
}
async function importFile(p,bytes,expected,label){
    const load=p.waitForEvent('domcontentloaded',{timeout:50000});
    await p.locator('#saved_file_input').setInputFiles({name:label+'.txt',mimeType:'text/plain',buffer:bytes});
    await load;await ready(p);assert.deepEqual(await inspect(p),expected,label);
}
async function saveReload(p,expected,label){
    await p.locator('#save_button').click();await p.reload({waitUntil:'domcontentloaded'});await ready(p);
    assert.deepEqual(await inspect(p),expected,label);
}

async function playToDorm(p,{capture=false}={}){
    for(const n of ['buy_wine','lure','follow','take_worm','search_crevice','return_inn','first_night','brother','press_again','refine_worm','refine_moonlight','go_academy','show_elder'])await act(p,'vital.'+n);
    const approved=await inspect(p);
    await pick(p,'moonblade');
    const prize=await act(p,'moonblade.collect_prize');assert.equal(prize.bag.stone-approved.bag.stone,20);
    await act(p,'moonblade.wait_for_lesson');await act(p,'moonblade.watch_elder');
    const used=await act(p,'moonblade.throw_left');assert.equal(used.reserve,34);
    await act(p,'moonblade.hear_homework');
    if(capture)await screenshot(p,'moonblade-payoff-1920.png',1920,1080,14,/grass knits together again/i);
    await pick(p,'dorm');
    for(const n of ['buy_petals','retrieve_worm','buy_wine_meal','stock_wine','first_meal'])await act(p,'dorm.'+n);
    const fed=await inspect(p);
    assert.equal(fed.bag.petals,8);assert.match(fed.knowledge[id('dorm.care')],/first meal/);
    if(capture)await screenshot(p,'dorm-next-1536.png',1536,864,21,/Buy a second bag of petals/);
    return {fed,prize:prize.bag.stone-approved.bag.stone,reserveAfterThrow:used.reserve};
}
async function restock(p,fed){
    const more=await act(p,'dorm.top_up_petals');
    assert.equal(more.bag.petals,18);assert.equal(more.bag.stone,fed.bag.stone-1);
    assert.equal(more.completed[id('vital.leave')],1);
    assert.equal(more.completed[id('moonblade.collect_prize')],1);
    assert.equal(more.completed[id('dorm.top_up_petals')],1);
    return {petals:more.bag.petals,stones:more.bag.stone};
}

try {
    const p=await start(origins[0]);
    assert.equal((await get(p))['current location'],'Village');
    const manifest=await p.request.get(origins[0].url+'/private_packs/manifest.json');
    assert.equal(manifest.status(),404);
    const privatePaths=['lotm-cast/cast.json','hp-cast/cast.json'].map(path=>'/private_packs/'+path);
    const castChecks=Object.fromEntries(await Promise.all(privatePaths.map(async path=>{
        const response=await p.request.get(origins[0].url+path);
        assert.equal(response.status(),404);
        return [path,response.status()];
    })));
    await openPanel(p,'lotm');
    const lotm=await p.evaluate(()=>simulationTestHooks.project('lotm'));
    assert.ok(lotm.profiles.some(profile=>profile.key!=='be'));
    assert.ok(!lotm.profiles.some(profile=>['be','beside'].includes(profile.key)));
    const lotmPanel=p.locator('#lotm_panel');
    assert.ok(await lotmPanel.isVisible());
    assert.equal(await lotmPanel.getByText(/Developer playthrough|Cast unavailable/).count(),0);
    await p.screenshot({path:join(out,'public-tingen-1920.png')});
    const publicTingen={manifestStatus:manifest.status(),profileKeys:lotm.profiles.map(pr=>pr.key),leadAvailable:false,bundledCastRoutes:castChecks};

    await openPanel(p,'beginning');
    const choices=p.getByRole('combobox',{name:'Optional world and life'});
    assert.ok(await choices.locator(`option[value="${pack}"]`).count());
    const laterPractice=choices.locator('option[value="book.lotm_borrowing"]');
    assert.equal(await laterPractice.textContent(),'Lord of the Mysteries · a borrowed moment');
    publicTingen.separateBeginning=await laterPractice.textContent();
    await choices.selectOption(pack);
    await p.locator('[data-structured-begin="begin"]').click();
    await p.waitForFunction(world=>simulationTestHooks.snapshot().expansion.actors.player.worldId===world,id('world'));
    await ready(p);
    const opening=await inspect(p);
    assert.equal(opening.place,id('home'));assert.equal(opening.aperture,false);
    assert.equal(opening.reserve,null);assert.equal(opening.bag.moon,0);
    await screenshot(p,'fresh-fang-1920.png',1920,1080,14,/Answer the morning roll/);

    await act(p,'muster');
    const awakened=await act(p,'cross');
    assert.equal(awakened.aperture,true);assert.equal(awakened.reserve,44);
    await act(p,'circulate');
    await pick(p,'selection');
    await act(p,'selection.week');
    await act(p,'selection.take_moonlight');
    await pick(p,'refinement');
    for(const n of ['go_home','search','storm_wait','infuse'])await act(p,'refinement.'+n);
    const firstNight=await inspect(p);
    assert.equal(firstNight.reserve,14);assert.equal(firstNight.bag.stone,6);assert.equal(firstNight.bag.moon,1);
    await pick(p,'first_night_choice');
    const choice=await inspect(p);
    await screenshot(p,'recovery-choice-1920.png',1920,1080,14,/Fill the remaining sea from a stone/);
    const other=await start(origins[1]);
    await importFile(other,await exportFile(p),choice,'night-choice');
    await openPanel(other,'beginning');
    await button(other,'first_night_choice.begin_sleep').click();
    const sleeping=await get(other);assert.equal(sleeping.is_sleeping,true);
    await other.evaluate(()=>advanceTicks(75,{render:true}));
    const recovered=await inspect(other);
    assert.equal(recovered.reserve,44);assert.equal(recovered.bag.stone,6);
    await other.locator('#action_end_div').click();
    await act(other,'first_night_choice.set_out');
    await pick(other,'vital');
    const sleepInn=await act(other,'vital.leave');assert.equal(sleepInn.bag.stone,4);
    await saveReload(other,sleepInn,'sleep branch inn reload');

    const fastRefill=await act(p,'first_night_choice.stone');
    assert.equal(fastRefill.reserve,44);assert.equal(fastRefill.bag.stone,5);assert.equal(fastRefill.bag.partial,1);
    await pick(p,'vital');
    const fastInn=await act(p,'vital.leave');assert.equal(fastInn.bag.stone,3);
    assert.ok(fastInn.clock<sleepInn.clock);
    const stonePayoff=await playToDorm(p,{capture:true});
    await saveReload(p,stonePayoff.fed,'stone recovery dorm reload');
    const stoneExport=await exportFile(p);
    const sleepPayoff=await playToDorm(other);
    await saveReload(other,sleepPayoff.fed,'sleep recovery dorm reload');
    const sleepExport=await exportFile(other);
    assert.equal(sleepPayoff.fed.bag.stone-stonePayoff.fed.bag.stone,1);
    assert.equal(sleepPayoff.fed.clock-stonePayoff.fed.clock,420);
    await importFile(other,stoneExport,stonePayoff.fed,'stone-recovery-dorm');
    const stoneRestocked=await restock(other,stonePayoff.fed);
    await importFile(p,sleepExport,sleepPayoff.fed,'sleep-recovery-dorm');
    const sleepRestocked=await restock(p,sleepPayoff.fed);
    assert.deepEqual(pageErrors,[]);
    assert.deepEqual([...new Set(await Promise.all(bundleRequests))],[source.bundleSha256]);
    assert.ok(manifestStatus.length>0&&manifestStatus.every(s=>s===404));
    const result={source,publicTingen,opening:{place:opening.place,aperture:opening.aperture,reserve:opening.reserve,moonlight:opening.bag.moon},
        selections,journey,recovery:{start:firstNight.clock,stoneInn:{at:fastInn.clock,stones:fastInn.bag.stone},sleepInn:{at:sleepInn.clock,stones:sleepInn.bag.stone}},
        payoff:{stone:{earned:stonePayoff.prize,afterThrow:stonePayoff.reserveAfterThrow},sleep:{earned:sleepPayoff.prize,afterThrow:sleepPayoff.reserveAfterThrow}},
        followon:{
            stone:{fed:{petals:stonePayoff.fed.bag.petals,stones:stonePayoff.fed.bag.stone},restocked:stoneRestocked},
            sleep:{fed:{petals:sleepPayoff.fed.bag.petals,stones:sleepPayoff.fed.bag.stone},restocked:sleepRestocked}},
        durability:['ordinary branch point exported to fresh sibling origin','sleep branch paid inn reloaded',
            'both earned dorm states reloaded and imported across origins before the separate restock payments'],
        start:'normal fresh Village with no save or fixture; browser installs no private files',
        timing:'read-only state queries and native engine ticks, no clock mutation or author grants',pageErrors};
    await writeFile(join(out,'proof.json'),JSON.stringify(result,null,2)+'\n');console.log('Proof complete',result.payoff,result.followon);
}catch(e){console.error(e,'Page errors',pageErrors);for(const {page}of sessions)if(page&&!page.isClosed())await page.screenshot({path:join(out,`failure-${sessions.indexOf(sessions.find(s=>s.page===page))}.png`)}).catch(()=>{});throw e;}
finally{await Promise.all(sessions.map(s=>s.close()));await Promise.all(origins.map(o=>o.close()));}
