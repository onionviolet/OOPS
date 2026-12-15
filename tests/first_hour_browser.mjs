// node tests/first_hour_browser.mjs BUILD EARNED_SAVE OUTPUT_PREFIX STAGE [width height textSize]
// Check the visible Reports button. The source card under the top strip can be hidden.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';

const [build,save,out,stage,w='1920',h='1080',size]=process.argv.slice(2);
assert.ok(build&&save&&out&&['start','room','deeper','almost','return','report','live'].includes(stage));
const raw=await readFile(save,'utf8'),original=JSON.parse(raw),live=stage==='live';
const server=await serve(build),browser=await launchChrome(),errors=[];
const p=await browser.newPage({viewport:{width:+w,height:+h}});
const q=s=>p.locator(s),wait=()=>p.waitForTimeout(350);
const next=q('[data-dock-row="next"]');
const verb=id=>q('[data-nearby-verb="'+id+'"]');
const hit=b=>b.evaluate(n=>{
    const r=n.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>n.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const key=async b=>{await b.waitFor({state:'visible'});await b.press('Enter');};
const snap=async name=>{
    await p.mouse.move(2,2);await wait();
    await p.screenshot({path:out+'-'+name+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' page width');
};
const proof=()=>p.evaluate(()=>{
    const s=simulationTestHooks.snapshot();
    return [simulationTestHooks.clock(),s['current location'],s.character.money,s.total_deaths,
        s.locations['Cave room']?.enemy_groups_killed,s.locations['Cave depths']?.enemy_groups_killed,
        s.locations['Forest road'],s.quests?.['Lost memory'],s.expansion.actors.player.facts['mender.method.fold']];
});
async function guide(name,pattern,target){
    const show=p.getByRole('button',{name:pattern});
    await show.waitFor({state:'visible',timeout:16000});
    // Finish the board transition without moving the pointer, focus or scroll.
    // This also rejects a detached copy of the button from the previous step.
    await show.evaluate(async n=>{await Promise.all(n.getAnimations({subtree:true})
        .filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{})));});
    await wait();
    assert.ok(await hit(show),name+' visible Show me before scrolling');
    assert.ok(await show.evaluate(n=>{
        const r=n.getBoundingClientRect(),tip=document.getElementById('ui_locked_reason');
        if(!tip||tip.hidden)return true;
        const b=tip.getBoundingClientRect();
        return b.top>=r.bottom||b.bottom<=r.top||b.left>=r.right||b.right<=r.left;
    }),name+' previous confirmation clear of the button');
    const line=await next.innerText(),before=live?null:await proof();
    await key(show);await wait();
    const focused=await target.evaluate(n=>document.activeElement===n&&!n.disabled);
    console.log(name,line.replaceAll('\n',' '),'→',await p.evaluate(()=>document.activeElement.outerHTML.slice(0,155).replaceAll('\0','/')));
    assert.ok(focused,name+' selected control');
    assert.ok(await hit(target),name+' both edges');
    if(!live)assert.deepEqual(await proof(),before,name+' only points');
    await snap(name);
}
async function here(){
    const deeper=stage!=='room'&&stage!=='start';
    const id=deeper?'Cave depths':'Cave room';
    const done=original.locations[id]?.enemy_groups_killed||0;
    if(stage==='start'){
        const route=verb('go:Nearby cave');
        await guide('village',/^Show me: Clear the Nearby cave/,route);
        assert.doesNotMatch(await next.innerText(),/Cave depths|Cave room/);
        await key(route);
    }
    const action=verb('go:'+id);
    await guide('entrance',new RegExp('^Show me: '+id+' .*'+done+'/'+(deeper?40:25)),action);
    assert.equal((await action.innerText()).trim(),'Enter');
    assert.doesNotMatch(await next.innerText(),/Go beside Nearby cave/);
    if(!deeper)assert.doesNotMatch(await next.innerText(),/Cave depths/);
    if(stage!=='almost')return;
    assert.match(await next.innerText(),/39\/40.*One left/);
    await key(action);
    const leave=q('[data-fight-option="leave"]:visible').first();
    await leave.waitFor();await next.waitFor({state:'hidden'});
    await snap('entered');
    await key(leave);
    await guide('withdrew',/^Show me: Cave depths .*39\/40/,action);
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.reload();await enter();
    await guide('reload',/^Show me: Cave depths .*39\/40/,action);
}
async function checkJournal(label){
    const task=q('#journal_div [data-quest_id="Lost memory"] .quest_task_div:not(.task_finished)');
    await task.waitFor({state:'visible',timeout:5000});
    assert.match(await task.innerText(),/Continue your search/);
    assert.deepEqual(await task.evaluate(n=>[n===n.parentElement.firstElementChild,
        ...[...n.parentElement.querySelectorAll('.task_finished .task_description_div')].map(row=>row.textContent)]),
        [true,'Find out what happened','Help with the wolf rat infestation']);
    console.log(label,await task.evaluate(n=>{
        const bounds=node=>{const {top,bottom}=node.getBoundingClientRect();return [Math.round(top),Math.round(bottom)];};
        return {current:bounds(n),journal:bounds(n.closest('[data-module]')),prior:n.parentElement.querySelectorAll('.task_finished').length};
    }));
    assert.ok(await hit(task),label+' full unfinished task without scrolling');
}
async function report(){
    if(stage==='return'){
        const village=verb('go:Village');
        await guide('home',/^Show me: Return to the Village\./,village);
        assert.match(await next.innerText(),/cave is clear/i);
        await key(village);
    }
    const talk=verb('talk:villageElder'),road=verb('go:Forest road');
    await q('[data-village-board=true]').waitFor({state:'visible'});
    assert.equal(await road.count(),0);
    await guide('elder',/^Show me: The cave is clear/,talk);
    await key(talk);
    const reply=q('#talk_view_host button[data-topic-id="cleared cave"]');
    await reply.waitFor({state:'visible'});
    await p.waitForFunction(()=>document.querySelector('[data-dock-row="next"]')?.innerText.includes('I cleared the cave'));
    await guide('reply',/^Show me: The cave is clear/,reply);
    assert.equal(await road.count(),0,'the player has not given the reply yet');
    await key(reply);
    await p.waitForFunction(()=>document.querySelector('#dialogue_answer_div')?.innerText.includes('guard'));
    await snap('told');
    await key(q('#center_mode_back'));
    await p.waitForFunction(()=>document.querySelector('[data-dock-row="next"]')?.innerText.includes('guard'));
    await guide('road',/^Show me: Forest road is open/,road);
    await checkJournal('road');
    assert.match(await next.innerText(),/guard/);
    assert.equal((await road.innerText()).trim(),'Go');
    if(!live){
        await p.getByRole('button',{name:'Save',exact:true}).click();
        await p.reload();await enter();
        await guide('resume',/^Show me: Forest road is open/,road);
        await checkJournal('reload');
        assert.equal((await proof())[1],'Village');
    }
}
async function enter(){
    if(!live){
        await p.waitForFunction(()=>window.simulationTestHooks);
        await p.evaluate(()=>simulationTestHooks.pause());
    }else assert.ok(await p.evaluate(()=>typeof simulationTestHooks==='undefined'));
    const play=q('#loading_screen_play_button:not(.none_display)');
    if(live||await play.isVisible())await key(play);
    await q('#main_content.workspace-active').waitFor();
    await p.evaluate(()=>document.fonts.ready);await wait();
}
try{
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(90000);
    await p.addInitScript(data=>{if(!localStorage.getItem('save data'))localStorage.setItem('save data',data);},raw);
    await p.goto(server.url+(live?'':'?test_hooks=1'));await enter();
    console.log('PLAY',p.url(),stage,w,h,size||'default');
    if(size){
        await q('#workspace_navigation select').first().selectOption('customization');
        await q('[data-text-size-preset="'+size+'"]').click();
        await p.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,+size);
        if(await q('#center_mode_back').isVisible())await key(q('#center_mode_back'));
    }
    if(stage==='return'||stage==='report')await report();else await here();
    assert.deepEqual(errors,[]);
    console.log('PASS',stage);
}catch(e){await p.screenshot({path:out+'-failure.png'}).catch(()=>{});console.error(e);process.exitCode=1;}
finally{await browser.close();await server.close();}
