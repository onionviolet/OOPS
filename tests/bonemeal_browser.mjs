// node tests/bonemeal_browser.mjs BUILD EARNED_VILLAGE_SAVE OUTPUT_PREFIX [run|file|cancel|live|short|refill] [width height px]
// The day-nine character returned with 528 teeth in distinct pairs. No grant or outcome override.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';

const [build,input,out,mode='run',w='1920',h='1080',px]=process.argv.slice(2);
assert.ok(build&&input&&out&&['run','file','cancel','live','short','refill'].includes(mode));
const raw=await readFile(input,'utf8'),live=mode==='live',short=mode==='short'||mode==='refill';
const hosts=[],errors=[],browser=await launchChrome(),timeout=120000;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const bag=s=>s.inventories.person.main_character;
const entries=(s,id)=>Object.entries(bag(s)).filter(([k])=>JSON.parse(k).id===id);
const count=(s,id)=>entries(s,id).reduce((n,[,v])=>n+v.count,0);
const xp=s=>s.levels.person.main_character.skill_xp.Crafting;
const unchanged=s=>({
    other:hash(Object.entries(bag(s)).filter(([k])=>!['Rat fang','Bonemeal'].includes(JSON.parse(k).id))
        .map(([k,v])=>[k,v.count]).sort()),favorites:hash(s.favourite_items),money:s.character.money,
    worn:hash(Object.entries(s.character.equipment).map(([slot,v])=>[slot,v?.inventory_key])),
    method:hash(s.expansion.actors.player.facts['mender.method.fold']),
    location:s['current location'],order:s.quests['Bonemeal delivery'],stop:s.options.stop_crafting_on_material_change
});
const proof=s=>({...unchanged(s),stock:hash(entries(s,'Rat fang').map(([k,v])=>[k,v.count]).sort()),
    fangs:count(s,'Rat fang'),packs:count(s,'Bonemeal'),xp:xp(s),attempts:s.total_crafting_attempts,
    wins:s.total_crafting_successes,receipts:hash(s.work_ledger.receipts),sequence:s.work_ledger.sequence});
let p;
const q=s=>p.locator(s),detail=s=>q('#crafting_detail '+s);
const snapshot=()=>p.evaluate(()=>simulationTestHooks.snapshot());
const key=async b=>{assert.ok(await b.isVisible(),b.toString());await b.press('Enter');};
const active=b=>b.evaluate(n=>document.activeElement===n);
const hit=b=>b.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const beat=()=>p.waitForTimeout(325);
async function snap(name){
    await p.mouse.move(2,2);await beat();
    await p.screenshot({path:out+'-'+name+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' fits');
}
async function enter(){
    if(!live){
        await p.waitForFunction(()=>window.simulationTestHooks,null,{timeout});
        await p.evaluate(()=>simulationTestHooks.pause());
    }
    const play=q('#loading_screen_play_button:not(.none_display)');
    if(live)await play.waitFor({state:'visible'});
    if(await play.isVisible())await key(play);
    if(await q('#hero_creation_panel_confirmation').isVisible())await q('#hero_creation_panel_confirmation').click();
    await q('#main_content.workspace-active').waitFor();await p.evaluate(()=>document.fonts.ready);await beat();
    if(live)assert.ok(await p.evaluate(()=>typeof simulationTestHooks==='undefined'));
    if(px){
        await q('#workspace_navigation select').first().selectOption('customization');
        await key(q('[data-text-size-preset="'+px+'"]'));
        await p.waitForFunction(size=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===size,+px);
        if(await q('#center_mode_back').isVisible())await key(q('#center_mode_back'));
    }
    console.log('PLAY',p.url(),mode,w,h,px||'default');
}
async function start(data){
    const host=await serve(build);hosts.push(host);
    p=await browser.newPage({viewport:{width:+w,height:+h}});
    p.setDefaultTimeout(timeout);
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,160));});
    if(data)await p.addInitScript(bytes=>{if(!localStorage.getItem('save data'))localStorage.setItem('save data',bytes);},data);
    await p.goto(host.url+(live?'':'?test_hooks=1'),{timeout});await enter();
}
const row=id=>q('#crafting_window .recipe_div[role=option][data-recipe_id="'+id+'"]:visible');
async function workshop(expected='Bonemeal'){
    const open=q('[data-nearby-verb=crafting]');
    if(!await open.isVisible())await key(q('[data-board-group=services]'));
    await key(open);
    await detail('[data-craft-commit]').waitFor();
    assert.equal(await detail('[data-craft-title]').innerText(),expected);
    assert.equal(await q('#crafting_window .recipe_div[role=option][aria-selected=true]:visible').count(),1);
    assert.equal(await row(expected).getAttribute('aria-selected'),'true');
    await beat();
    assert.ok(await hit(row(expected)),expected+' selection in the list on open');
}
const amounts=['.craft_batch_proposal','[data-craft-commit]','[data-craft-amount="5"]','[data-craft-amount="10"]','[data-craft-amount=Infinity]'];
const goals=['[data-craft-goal-summary]','[data-craft-continue]','[data-craft-cancel-goal]','[data-craft-spent-summary]'];
const goal=()=>detail(goals[0]),resume=()=>detail(goals[1]),cancel=()=>detail(goals[2]),spent=()=>detail(goals[3]);
async function orderStock(s) {
    const badge=detail('[data-craft-order]');
    if(!s.quests['Bonemeal delivery']?.is_active){
        assert.equal(await badge.count(),0,'no hint before learning about the order');
        return;
    }
    const stock=count(s,'Bonemeal')+'/50';
    assert.ok(await hit(badge),'delivery progress fits beside the recipe');
    assert.equal(await badge.innerText(),(count(s,'Bonemeal')>=50?'Town farms ':'Farm order ')+stock);
    assert.equal(await q('[data-quest_id="Bonemeal delivery"] .quest_name_div').textContent(),'Bonemeal delivery · '+stock);
}
async function board(name){
    const route=q('[data-nearby-verb="go:'+(short?'Nearby cave':'Forest road')+'"]');
    const ways=await route.isVisible()?route:q('#current_focus [data-nearby-group=exits]');
    assert.ok(await hit(ways),name+' Ways out');
    assert.ok(await hit(q('#journal_div [data-quest_id="Lost memory"] .quest_task_div:not(.task_finished)').first()),name+' current task');
    assert.ok(await hit(q('#center_mode_back')),name+' Back');
}
async function check(name){
    await snap(name);
    await board(name);
    // Take one sample. The running clock can change the DOM between driver calls.
    const {bad,dims,quote,progress,receipt}=await q('#crafting_detail').evaluate((root,{amounts,goals})=>{
        const get=s=>root.querySelector(s);
        const bad=[...amounts,...goals,'[data-craft-chance]','[data-glance=cost] .craft_detail_value'].filter(s=>{
            const n=get(s);
            if(!n)return !goals.includes(s);
            const r=n.getBoundingClientRect();
            return !(r.width&&r.height&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y))));
        });
        const n=get('.craft_detail_actions');
        return {bad,dims:[n.scrollTop,n.scrollWidth,n.clientWidth,n.scrollHeight,n.clientHeight],
            quote:get(amounts[0])?.innerText,progress:get(goals[0])?.getAttribute('aria-label')||'',receipt:get(goals[3])?.innerText||''};
    },{amounts,goals});
    assert.deepEqual(bad,[],name+' both edges '+bad.join(', '));
    assert.ok(!dims[0]&&dims[1]<=dims[2]&&dims[3]<=dims[4]+1,name+' without scrolling '+dims);
    console.log(name,quote,progress,receipt);
}
const batchIds=text=>[...text.matchAll(/batch (\d+)/g)].map(m=>+m[1]);
function paid(before,after,offered,shown){
    const changed=entries(before,'Rat fang').filter(([k,v])=>v.count!==(bag(after)[k]?.count??0));
    assert.equal(changed.length,10);
    assert.ok(changed.every(([k,v])=>v.count===2&&!bag(after)[k]),'ten whole pairs');
    const gone=changed.map(([k])=>JSON.parse(k).lineage.history.at(-1).at);
    assert.deepEqual(shown,offered,'spent lots in the order quoted');
    assert.deepEqual(gone.sort(),offered.slice().sort(),'all quoted lots removed');
    assert.equal(count(before,'Rat fang')-count(after,'Rat fang'),20);
    const made=count(after,'Bonemeal')-count(before,'Bonemeal');
    assert.ok(made===1||made===0);
    assert.equal(after.total_crafting_attempts-before.total_crafting_attempts,1);
    assert.equal(after.total_crafting_successes-before.total_crafting_successes,made);
    assert.equal(after.work_ledger.sequence-before.work_ledger.sequence,1);
    assert.equal(after.work_ledger.receipts.at(-1).type,made?'native-craft':'native-craft-failed');
    assert.ok(xp(after)>xp(before));
    assert.deepEqual(unchanged(after),unchanged(before));
    console.log('paid',gone.join(' '),'made',made,'XP',xp(after));
}
async function returned(s){
    const url=p.url(),saved=proof(s);
    await key(q('#center_mode_back'));
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.reload({timeout});await enter();
    assert.deepEqual(proof(await snapshot()),saved,'reload');
    await workshop();await check('reload');
    assert.equal(await goal().count(),0,'session goal cleared on reload');
    const down=p.waitForEvent('download',{timeout}),file=out+'-export.txt';
    await q('#save_to_file_button').click();await (await down).saveAs(file);
    await p.close();await start();
    assert.notEqual(new URL(p.url()).origin,new URL(url).origin);
    assert.equal(count(await snapshot(),'Rat fang'),0,'fresh origin empty');
    const nav=p.waitForEvent('domcontentloaded',{timeout});
    await q('#saved_file_input').setInputFiles(file);
    await nav;await enter();
    assert.deepEqual(proof(await snapshot()),saved,'import');
    await workshop();await check('import');
    assert.equal(await goal().count(),0,'no automatic repeat');
    assert.equal(await spent().count(),0,'no stale session receipt');
    console.log('reload and file return',saved);
}
// The earlier return has 132 fangs and already processes whole carcasses.
// Refill without leaving the current life or editing its pack.
async function refill(start){
    assert.ok(start.harvest.auto);
    const go=async id=>{
        const route=q('[data-nearby-verb="go:'+id+'"]');
        if(!await route.isVisible()&&await q('[data-nearby-group=exits]').isVisible())await key(q('[data-nearby-group=exits]'));
        await key(route);await beat();
        assert.equal((await snapshot())['current location'],id);
    };
    const tick=n=>p.evaluate(n=>advanceTicks(n,{render:true}),n);
    const earned=s=>s.enemy_killcount['Wolf rat']-start.enemy_killcount['Wolf rat'];
    await key(q('#center_mode_back'));
    await go('Nearby cave');await snap('outside');
    await go('Cave room');await snap('room');
    let here=await snapshot();
    for(let i=0;i<40&&here['current location']==='Cave room'&&earned(here)<4;i++){
        await tick(3);here=await snapshot();
    }
    console.log('room',here['current time'],here['current location'],earned(here),'encountered',here.harvest.processed-start.harvest.processed,'processed');
    if(here['current location']==='Cave room')await key(q('[data-fight-option=leave]:visible').first());
    assert.equal((await snapshot())['current location'],'Nearby cave');
    await go('Village');await snap('home-again');
    for(let i=0;i<12&&count(await snapshot(),'Rat fang')<20;i++)await tick(5);
    const stock=await snapshot();
    const gained=entries(stock,'Rat fang').filter(([k])=>!bag(start)[k]);
    const processed=stock.harvest.processed-start.harvest.processed;
    console.log('refill',stock['current time'],gained.length,'new pairs',processed,'processed');
    assert.ok(gained.length>=4&&gained.length===processed);
    assert.ok(gained.every(([k,v])=>v.count===2&&JSON.parse(k).lineage.history.at(-1).process_id==='harvest.fang'));
    for(const [k,v] of entries(start,'Rat fang'))assert.equal(bag(stock)[k]?.count,v.count,'held through travel');
    assert.equal(stock.total_crafting_attempts,start.total_crafting_attempts);
    await workshop();await check('refilled');
    assert.match(await goal().getAttribute('aria-label'),/^6 of 10 attempts/);
    const offered=batchIds(await detail('.craft_req_variants').textContent());
    await key(resume());await snap('seventh');
    assert.match(await goal().getAttribute('aria-label'),/^7 of 10 attempts/);
    const after=await snapshot();
    paid(stock,after,offered,batchIds(await detail('.craft_spent_lots').textContent()));
    assert.equal(after.total_crafting_attempts-start.total_crafting_attempts,1);
    assert.equal(after.work_ledger.sequence-start.work_ledger.sequence,1);
    await key(row('Forager pendant'));
    assert.equal(await goal().count(),0,'the pendant has no goal');
    await key(q('#center_mode_back'));
    await workshop('Forager pendant');await snap('chosen');
    await key(row('Bonemeal'));
    assert.match(await goal().getAttribute('aria-label'),/^7 of 10 attempts/);
    assert.ok(await resume().isDisabled());
    await key(cancel());await snap('stop');
    assert.deepEqual(proof(await snapshot()),proof(after));
    await writeFile(out+'-after.json',JSON.stringify(after));
}
async function run(){
    await start(raw);await snap('home');await workshop();
    const before=live?JSON.parse(raw):await snapshot(),initial=count(before,'Rat fang');
    await orderStock(before);
    if(!short)assert.ok(before.quests['Bonemeal delivery'].is_active);
    assert.equal(before.options.stop_crafting_on_material_change,true);
    assert.match(await detail('[data-glance=needs]').innerText(),new RegExp('Any animal tooth ×20 · '+initial+' in pack'));
    await check('quote');
    const stock=detail('[data-craft-stock-summary]');
    if(!live){
        await key(stock);await snap('stock');
        assert.ok(await hit(stock));
        assert.match(await detail('.craft_req_count').innerText(),new RegExp(initial+' carried · 20 per attempt · 20 usable in this group'));
        await key(stock);
        await detail('.craft_detail_body').evaluate(n=>n.scrollTop=0);
    }
    const target=short?10:5,startGoal=detail(amounts[short?3:2]);
    await startGoal.focus();
    const held=await startGoal.elementHandle();
    if(live)await p.waitForTimeout(2300);
    await check(short?'ten':'five');
    assert.ok(await held.evaluate(n=>n.isConnected&&n===document.activeElement),'unchanged quote retains the actual focused button');
    assert.match(await detail(amounts[0]).innerText(),new RegExp('Goal '+target+' · 1 now · Rat fang ×20 from 10 lots'));
    if(!live)assert.deepEqual(proof(await snapshot()),proof(before),'inspection reserves nothing');
    let last=before;
    const steps=short?6:mode==='cancel'||live?2:5;
    for(let i=1;i<=steps;i++){
        const offered=batchIds(await detail('.craft_req_variants').textContent());
        assert.equal(offered.length,10);
        if(i===2){
            await p.keyboard.press('Tab');
            assert.ok(await active(resume()),'one Tab to Continue');
        }
        assert.ok(await active(i===1?startGoal:resume()),'next control already focused');
        await p.keyboard.press('Enter');
        assert.ok(!await q('#crafting_window > .work-ledger-effect').isVisible(),'no duplicate over controls');
        const blocked=short&&i===steps;
        if(blocked){
            await snap('depleted');
            await board('depleted');
            assert.ok(await hit(row('Bonemeal')),'selection follows the move from Ready to One short');
            assert.ok(await resume().isDisabled());
            for(const b of [goal(),resume(),cancel(),spent(),detail('[data-craft-commit-reason]')])
                assert.ok(await hit(b),'depleted '+b.toString());
            assert.match(await detail('[data-craft-commit-reason]').innerText(),/missing 8/i);
            assert.equal(await resume().getAttribute('aria-describedby'),await detail('[data-craft-commit-reason]').getAttribute('id'));
            assert.equal(await detail('.craft_detail_actions .ui-disabled-reason:visible').count(),0);
            assert.match(await detail('[data-craft-blocked-reason]').innerText(),/Paused · 12\/20/);
        }else await check('paid'+i);
        assert.ok(await active(i===1||i===target||blocked?goal():resume()),'stable focus after attempt '+i);
        assert.match(await goal().getAttribute('aria-label'),new RegExp('^'+i+' of '+target+' attempts'));
        if(i<target&&!blocked)assert.equal(await resume().innerText(),'Continue ×1');
        const remaining=initial-20*i;
        if(!blocked)assert.match(await detail(amounts[0]).innerText(),new RegExp(remaining+' → '+(remaining-20)));
        const shown=batchIds(await detail('.craft_spent_lots').textContent());
        assert.deepEqual(shown,offered);
        if(!live){
            const after=await snapshot();
            await orderStock(after);
            paid(last,after,offered,shown);
            const made=count(after,'Bonemeal')-count(last,'Bonemeal');
            const gain=Math.round((xp(after)-xp(last))*100)/100;
            assert.equal(await spent().innerText(),(made?'Made 1':'Failed')+' · 20 spent · +'+gain+' XP');
            last=after;
        }
    }
    if(short){
        assert.equal(count(last,'Rat fang'),12);
        await key(detail('[data-craft-commit]'));await snap('why');
        const how=detail('[data-craft-recovery]');
        assert.ok(await active(how));
        assert.match(await how.innerText(),/4 carcasses.*Rat fang ×2.*Wolf rat/s);
        assert.doesNotMatch(await how.innerText(),/Dropped by|Elite wolf rat|Wall rat/);
        assert.ok(await hit(how),'where to recover the missing eight');
        assert.deepEqual(proof(await snapshot()),proof(last),'blocked Enter cannot take the last twelve');
        if(mode==='refill')return refill(last);
        await key(cancel());await snap('cancel');
        assert.equal(await goal().count(),0);
        assert.deepEqual(proof(await snapshot()),proof(last));
        return;
    }
    if(live){
        await key(cancel());await check('cancel');
        return;
    }
    await key(spent());await snap('history');
    assert.ok(await hit(spent())&&await hit(detail('.craft_spent_lots li').first()),'first spent pair in view');
    await board('lots');
    await key(spent());await beat();
    await key(goal());await snap('progress');
    assert.ok(await hit(goal())&&await hit(cancel()),'can close or cancel from progress');
    await key(goal());await check('back');
    assert.deepEqual(proof(await snapshot()),proof(last),'no extra try from opening a receipt');
    if(mode==='cancel'){
        await key(cancel());await check('cancel');
        assert.equal(await goal().count(),0);
        assert.deepEqual(proof(await snapshot()),proof(last),'no refund or extra charge on cancel');
    }else{
        assert.equal(await resume().count(),0);
        assert.ok(count(last,'Bonemeal')>0&&count(last,'Bonemeal')<5,'observed both outcomes');
    }
    await writeFile(out+'-after.json',JSON.stringify(last));
    if(mode==='file'||mode==='cancel')await returned(last);
}
try{
    await run();assert.deepEqual(errors,[]);console.log('PASS',mode);
}catch(error){
    if(p&&!p.isClosed())await snap('failure').catch(()=>{});
    throw error;
}finally{
    await browser.close();
    for(const host of hosts)await host.close();
}
