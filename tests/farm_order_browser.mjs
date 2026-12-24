// node tests/farm_order_browser.mjs BUILD SAVE PREFIX [deliver|trade|road|local|quill|bargain|dunstan|coupon] [width height px]
// Input is an isolated copy. This replay never changes the starting count.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';
import {purchaseVest} from './vest_passage_browser.mjs';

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
const title=qid=>q('#quest_list [data-quest_id="'+qid+'"] .quest_name_div');
const current=()=>q('#journal_div [data-quest_id="Lost memory"] .quest_task_div:not(.task_finished)').first();
const farm=()=>title('Bonemeal delivery');
const verb=action=>q('[data-nearby-verb="'+action+'"]');
const lead=()=>q('#reports_dock [data-dock-row=next]');
async function inReach(name){
    const links=q('[data-nearby-verb],[data-inspect-nearby]');
    for(const b of await links.all())assert.ok(await hit(b),name+' '+(await b.innerText()).split('\n')[0]);
    const growth=q('[data-skill-growth-queue] > summary').first();
    if(await growth.isVisible())assert.ok(await hit(growth),name+' Growth');
    assert.ok(await hit(current()),name+' current task');
    const dims=await q('#current_focus').evaluate(n=>[n.parentElement.scrollTop,n.clientHeight,n.scrollHeight]);
    assert.equal(dims[0],0,name+' stays at the start');
    console.log(name,await links.count(),'controls in reach',dims.join('/'));
}
async function point(name,hint,target){
    const show=p.getByRole('button',{name:/^Show me: Deliver 50 Bonemeal for 6S/});
    await lead().filter({hasText:hint}).waitFor({timeout:15000});
    await show.waitFor({timeout:15000});
    await snap(name+'-before');
    if(name!=='village')await inReach(name);
    assert.ok(await hit(show),name+' Show me');
    const before=await snapshot();
    await key(show);
    await snap(name);
    assert.ok(await hit(target)&&await target.evaluate(n=>n===document.activeElement&&!n.disabled),name+' visible focus');
    const after=await snapshot();
    assert.deepEqual(state(after),state(before),name+' only points');
    assert.deepEqual(after['current time'],before['current time'],name+' free to inspect');
    assert.ok(await hit(current()),name+' current task');
    console.log(name,(await lead().innerText()).replaceAll('\n',' '),await target.getAttribute('aria-label')||await target.innerText());
}
// A dropdown or a speaker can take over Actions. Keep the same native Go
// with its time, title and handler, then hand it back without taking a trip.
async function local(){
    const before=await snapshot();
    const town=before['current location']==='Town outskirts';
    assert.ok(town||before['current location']==='Slums');
    const route=verb(town?'go:Town farms':'go:Town outskirts');
    const button=await route.elementHandle();
    const toggle=p.getByRole('button',{name:'Road board',exact:true});
    const center=q('#center_mode_content [data-nearby-group=exits]');
    const here=q('#current_focus [data-nearby-group=exits]');
    const travel=q('[data-choice-key="Fast travel"]');
    const same=async(name,at)=>{
        await at.waitFor({timeout:12000});
        await snap(name);await inReach(name);
        assert.ok(await route.evaluate((el,original)=>el===original,button),name+' native control');
        assert.equal(await q('[data-nearby-group=exits]').count(),1);
        const after=await snapshot();
        assert.deepEqual(state(after),state(before));
        assert.deepEqual(after['current time'],before['current time']);
    };
    await same('idle',center);
    await key(toggle);await snap('list');
    assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    await key(toggle);await same('restored',center);
    await key(travel);await same('fast',here);
    await key(travel);await same('closed',center);
    if(town){
        const talk=verb('talk:gateGuard');
        await key(talk);await same('speaker',here);
        assert.equal(await talk.innerText(),'Talking');
        assert.ok(await hit(q('#center_mode_back')));
        await p.keyboard.press('Escape');await same('back',center);
        assert.ok(await talk.evaluate(n=>n===document.activeElement&&!n.disabled));
    }
}
async function road(){
    const start=await proof('ready');
    assert.equal(start.where,'Village');
    assert.ok(start.order.is_active&&start.packs>=50);
    if(!await verb('crafting').isVisible())await key('[data-board-group=services]');
    await key(verb('crafting'));
    await q('#crafting_detail [data-craft-order]').waitFor();
    assert.equal(await q('#crafting_detail [data-craft-order]').innerText(),'Town farms '+start.packs+'/50');
    assert.ok(await hit(q('#crafting_detail [data-craft-order]')),'the workshop shows where to go');
    for(const [name,to] of [['village','Forest road'],['road','Town outskirts'],['outskirts','Town farms']]){
        const target=verb('go:'+to);
        await point(name,to,target);
        await p.keyboard.press('Enter');
        await p.waitForFunction(place=>document.querySelector('#current_focus [data-place]')?.dataset.place===place,to);
        const reached=await proof(name+'-arrived');
        assert.equal(reached.where,to);
        for(const k of ['packs','money','order','method','receipts','wear','attempts'])assert.deepEqual(reached[k],start[k],k);
    }
    await handoff(true);
}
async function farmOverview(){
    for(const verb of ['talk:farmSupervisor','go:Town outskirts'])
        assert.ok(await hit(q('[data-nearby-verb="'+verb+'"]')),verb+' without scrolling');
    assert.ok(await hit(current()),'current task beside the route');
}
async function terms(n,have){
    const b=give(n),fee=n===1?'6S':'2S 50C';
    assert.equal(await b.evaluate(el=>el.tagName),'BUTTON');
    const receipt=have<50?(50-have)+' short':'→ '+(have-50)+' left';
    assert.equal(await b.innerText(),'Deliver 50 Bonemeal for '+fee+'\n'+have+' in pack'+(have<50?' · ':' ')+receipt);
    assert.ok(await hit(b),'both edges of handover '+n);
    assert.ok(await hit(q('#center_mode_back')),'Back to Town farms');
    assert.match(await q('#center_mode_back').innerText(),/Back to Town farms/);
    assert.ok(await hit(current()),'active quest during handover');
}
async function leaveFarm(){
    await key('#center_mode_back');
    await snap('back');
    assert.ok(!await q('#center_mode_back').isVisible(),'one Back leaves the conversation');
    assert.ok(!await q('#talk_view_host').isVisible());
    assert.equal((await snapshot())['current location'],'Town farms');
    await farmOverview();
}
const talk=async()=>{
    const who=q('[data-nearby-verb="talk:farmSupervisor"]');
    if(!await who.isVisible()&&await q('[data-board-group=people]').isVisible())await key('[data-board-group=people]');
    await key(who);
};
async function handoff(guided=false){
    const before=await proof('before');
    assert.equal(before.where,'Town farms');
    assert.ok(before.order.is_active);
    await farmOverview();
    if(guided)await point('hesper','Talk to Hesper',verb('talk:farmSupervisor'));
    await talk();await snap('talk');
    await terms(1,before.packs);
    assert.equal(await farm().innerText(),'Bonemeal delivery · '+before.packs+'/50');
    if(guided)await point('hand-over',before.packs===50?'This uses all':'You’ll keep',give(1));
    await key(give(1));await snap('first');
    const first=await proof('first');
    if(before.packs<50){
        assert.deepEqual(first,before,'a short order leaves everything in hand');
        await terms(1,first.packs);
        await leaveFarm();
        return;
    }
    assert.equal(first.packs,before.packs-50);
    assert.equal(first.money,before.money+6000);
    assert.equal(first.town,before.town+40);
    assert.ok(first.xp>before.xp);
    assert.ok(first.order.is_finished&&!first.order.is_active);
    if(guided)await lead().filter({hasText:'Journal'}).waitFor({timeout:15000});
    for(const k of ['other','wear','method','skill','attempts','receipts'])assert.deepEqual(first[k],before[k],k);
    assert.equal(await give(1).count(),0,'first order is settled');
    await key('[data-topic-id="more bonemeal"]');await snap('repeat');
    let last=await proof('asked');
    assert.equal(last.packs,first.packs);
    assert.equal(last.money,first.money);
    await terms(2,last.packs);
    if(last.packs>=50){
        await key(give(2));await snap('second');
        const second=await proof('second');
        assert.deepEqual(second,{...last,packs:last.packs-50,money:last.money+2500},'the next order has its own price');
        last=second;
    }
    assert.ok(last.packs<50);
    await terms(2,last.packs);
    await key(give(2));await snap('short');
    assert.deepEqual(await proof('short'),last,'a repeat needs a fresh fifty');
    await leaveFarm();
    await returned(last);
    await talk();await snap('revisit');
    assert.equal(await give(1).count(),0,'no initial reward replay');
    await terms(2,last.packs);
    await key(give(2));
    assert.deepEqual(await proof('revisit'),last,'cannot pay with the spent packs after return');
}
const merchant=s=>s.inventories.trader.villageTrader[JSON.stringify({id:'Bonemeal'})]?.count||0;
const quote=async()=>{
    const value=await q('#trade_price_value').innerText();
    return [...value.matchAll(/(\d+)\s*([SCW])/g)].reduce((n,[,amount,coin])=>n+amount*({S:1000,C:10,W:1}[coin]),0);
};
async function deal(){
    const start=await snapshot(),before=await proof('before');
    assert.ok(before.packs>0&&before.order.is_active&&before.where==='Village');
    assert.equal(merchant(start),0);
    const held=q('#inventory_content_div > [data-character_item*="Bonemeal"]:not(.item_to_trade)');
    const stall=q('#trader_inventory_div > [data-trader_item*="Bonemeal"]');
    const accept=q('#accept_trade_button'),cancel=q('#cancel_trade_button'),exit=q('#exit_trade_button');
    const pending=q('#trade_pending_counts');
    const edit=q('#trade_edit_pick');
    const counterScroll=()=>p.evaluate(()=>['trader_inventory_div','inventory_content_div'].map(id=>document.getElementById(id).scrollTop));
    async function open(){
        const who=q('[data-nearby-verb="talk:villageTrader"]');
        if(!await who.isVisible()&&await q('[data-board-group=people]').isVisible())await key('[data-board-group=people]');
        await key(who);await key('[data-trader=villageTrader]');
    }
    async function view(have,after){
        assert.equal(await farm().textContent(),'Bonemeal delivery · '+have+'/50','Journal only counts owned packs');
        if(after==null){
            assert.ok(!await pending.isVisible());
            assert.ok(!await edit.isVisible());
        }
        else {
            assert.ok(await hit(edit),'Undo beside the quote, before any focus or scrolling');
            assert.equal(await edit.innerText(),'Undo 1');
            assert.equal((await pending.innerText()).replace(/\s+/g,' '),(after<have?'Offer':'Buy')+' 1 Bonemeal '+have+' → '+after+'/50');
            assert.ok(await hit(pending),'both edges of a quote');
            const row=q((after<have?'#trader_inventory_div':'#inventory_content_div')+' > .item_to_trade');
            assert.equal(await row.locator('.item_value').innerText(),'Undo');
            assert.match(await row.locator('.item_tooltip').textContent(),after<have?/Pending sale/:/Pending purchase/);
        }
        for(const b of [accept,cancel,exit])assert.ok(await hit(b),String(b));
        assert.ok(!await q('#proto23_item_detail').isVisible(),'trade does not open an inspection');
    }
    const have=before.packs;
    assert.ok(await hit(current()),'first active task');
    await open();
    await key(held);
    await view(have,have-1);
    const credit=await quote();
    assert.ok(credit>0);
    assert.deepEqual(await proof('staged'),before);
    await snap('offer');
    const scroll=await counterScroll();
    await key(edit);await view(have);
    assert.deepEqual(await counterScroll(),scroll,'undo sale in place');
    assert.deepEqual(await proof('undone'),before);
    await snap('undone');
    await held.locator('.item_name').click();
    await p.waitForTimeout(300);
    await view(have,have-1);
    assert.ok(!await q('#shell_item_preview').isVisible(),'moving stock does not preview a different item');
    await p.screenshot({path:out+'-pointer.png'});
    await key(cancel);await view(have);
    assert.deepEqual(await proof('cancel'),before);
    await key(held);await key(exit);
    assert.deepEqual(await proof('exit'),before);
    if(await q('#center_mode_back').isVisible())await key('#center_mode_back');
    await open();await view(have);
    await key(held);await key(accept);await view(have-1);
    const sold=await proof('sold');
    assert.deepEqual(sold,{...before,packs:have-1,money:before.money+credit});
    assert.equal(merchant(await snapshot()),1);
    await snap('sold');
    await key(stall);
    await view(have-1,have);
    assert.ok(await pending.evaluate(n=>n===document.activeElement),'review the offer when a row sells out');
    const cost=await quote();
    assert.equal(await stall.getAttribute('data-vendor-state'),'in-basket');
    assert.ok(!await stall.locator('.item_value').isVisible(),'only the active price when all are in the basket');
    assert.ok(cost>credit);
    assert.deepEqual(await proof('bid'),sold);
    await snap('bid');
    const buying=await counterScroll();
    await edit.click();await view(have-1);
    assert.equal(await stall.count(),1,'Undo restores exactly one shelf row');
    assert.ok(await stall.locator('.item_value').isVisible(),'the stock price returns');
    assert.deepEqual(await counterScroll(),buying,'undo purchase in place');
    assert.deepEqual(await proof('unbid'),sold);
    await snap('unbid');
    await key(stall);await view(have-1,have);
    assert.equal(await quote(),cost);
    console.log('prices',credit,cost);
    const afford=cost<=sold.money;
    if(afford)await key(accept);
    else {
        assert.equal(await accept.getAttribute('aria-disabled'),'true','cannot afford the pack');
        assert.equal(cost-sold.money,76);
        assert.equal(await q('#trade_price_text').innerText(),'You pay · 7C 6W short');
        await key(accept);
        await snap('refused');
        assert.deepEqual(await proof('refused'),sold);
        assert.equal(merchant(await snapshot()),1);
        await key(cancel);
        assert.equal(await accept.getAttribute('aria-disabled'),'false');
        assert.doesNotMatch(await q('#trade_price_text').innerText(),/short/);
    }
    const final=await proof('done');
    assert.deepEqual(final,afford?{...before,money:sold.money-cost}:sold);
    await view(final.packs);
    await key(exit);
    if(await q('#center_mode_back').isVisible())await key('#center_mode_back');
    assert.ok(await hit(current()));
    assert.ok(await hit(q('[data-nearby-group=exits]')));
    await snap('home');
    await returned(final);
    assert.equal(merchant(await snapshot()),afford?0:1);
    assert.equal(await farm().textContent(),'Bonemeal delivery · '+final.packs+'/50');
    await key(farm());await snap('journal');
    assert.equal(await farm().getAttribute('aria-expanded'),'true');
    assert.ok(await hit(farm())&&await hit(q('#journal_show_quests')),'list scroll leaves title and tabs in view');
    await key(farm());
    assert.equal(await farm().getAttribute('aria-expanded'),'false');
    assert.ok(await hit(farm())&&await hit(q('#journal_show_quests')));
}
try{
    await start(raw);await snap('start');
    if(mode==='deliver')await handoff();
    else if(mode==='road')await road();
    else if(mode==='local')await local();
    else if(mode==='trade')await deal();
    else if(['quill','bargain','dunstan','coupon'].includes(mode)){
        await purchaseVest({mode,q,key,hit,snapshot,snap,proof,quote,returned,bag});
    }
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
