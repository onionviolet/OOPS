// node tests/harvest_sale_browser.mjs BUILD EARNED_SAVE ORDINARY_SALE PREFIX [sale|grade|guard|exchange|fit] [width height px]
// The reference is a separate run of the same visit, picking each lot by hand.
// Only the starting save is supplied. Exercise the rest through player controls.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {launchChrome,serve} from '../scripts/perf/lib.mjs';
const [build,save,receipt,prefix,mode='sale',w='1920',h='1080',size]=process.argv.slice(2);
assert.ok(build&&save&&receipt&&prefix&&['sale','grade','guard','exchange','fit'].includes(mode));
const original=await readFile(save,'utf8'),reference=JSON.parse(await readFile(receipt,'utf8'));
const base=await serve(build),browser=await launchChrome(),errors=[],timeout=180000;
const bag=s=>s.inventories.person.main_character,merchant=s=>s.inventories.trader.villageTrader;
const pairs=stock=>Object.keys(stock).sort().map(k=>[k,stock[k].count]);
const quantity=(stock,key)=>stock[key]?.count??0;
const hash=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const checkStock=s=>({
    player:hash(pairs(bag(s))),merchant:hash(pairs(merchant(s))),market:hash(s.loot_sold_count),
    purse:s.character.money,xp:s.levels.person.main_character.skill_xp.Haggling,
    method:hash(s.expansion.actors.player.facts['mender.method.fold']),
    worn:hash(Object.entries(s.character.equipment).map(([slot,item])=>[slot,item?.inventory_key])),
    favorites:hash(s.favourite_items)
});
const byKind=(s,id)=>pairs(bag(s)).filter(([key])=>JSON.parse(key).id===id);
const snapshot=p=>p.evaluate(()=>simulationTestHooks.snapshot());
const shown=n=>n.evaluate(e=>{
    const r=e.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>e.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const focused=n=>n.evaluate(e=>e===document.activeElement);
const pause=p=>p.waitForTimeout(310);
async function enter(p){
    await p.waitForFunction(()=>window.simulationTestHooks,null,{timeout});
    for(const id of ['#loading_screen_play_button','#hero_creation_panel_confirmation'])
        if(await p.locator(id).isVisible())await p.locator(id).click();
    await p.locator('[data-village-board=true]').waitFor({timeout});
    await p.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
}
async function start(host,source){
    const p=await browser.newPage({viewport:{width:+w,height:+h}});
    p.setDefaultTimeout(45000);
    p.on('pageerror',e=>{console.log('page error',e.message);errors.push(e.message);});
    p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url().split('/').at(-1)]);});
    if(source)await p.addInitScript(data=>{if(!localStorage.getItem('save data'))localStorage.setItem('save data',data);},source);
    await p.goto(host.url+'?test_hooks=1',{timeout});
    await enter(p);
    if(size&&source){
        await p.locator('#workspace_navigation select').first().selectOption('customization');
        await p.locator('[data-text-size-preset="'+size+'"]').click();
        await p.waitForFunction(v=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===v,+size);
        if(await p.locator('#center_mode_back').isVisible())await p.locator('#center_mode_back').click();
    }
    await pause(p);
    console.log('PLAY',host.url,w,h,size||'default',mode);
    return p;
}
async function screen(p,name,controls=false){
    await p.mouse.move(4,4);await pause(p);
    await p.screenshot({path:prefix+'-'+name+'.png'});
    const q=s=>p.locator(s);
    if(controls)for(const s of ['#accept_trade_button','#cancel_trade_button','#exit_trade_button','#center_mode_back','#trade_price_value']){
        assert.ok(await shown(q(s)),name+' '+s+' in reach');
    }
    const way=q('[data-nearby-verb="go:Wild willow stand"]');
    assert.ok(await shown(await way.isVisible()?way:q('#current_focus [data-nearby-group=exits]')),name+' Ways out');
    assert.ok(await shown(q('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first()),name+' active quest');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' no horizontal overflow');
    console.log(name,'quest and exits',controls?'with full offer controls':'');
}
async function persist(p,s){
    const expected=checkStock(s);
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.reload({timeout});await enter(p);
    assert.deepEqual(checkStock(await snapshot(p)),expected,'reload');
    await screen(p,'reload');
    const download=p.waitForEvent('download',{timeout});
    await p.locator('#save_to_file_button').click();
    const exported=prefix+'-export.txt';
    await (await download).saveAs(exported);
    const host=await serve(build);
    try{
        const other=await start(host);
        assert.notEqual(new URL(other.url()).origin,new URL(p.url()).origin);
        assert.equal(byKind(await snapshot(other),'Portable leatherworking kit').length,0);
        const nav=other.waitForEvent('domcontentloaded',{timeout});
        await other.locator('#saved_file_input').setInputFiles(exported);
        await nav;await enter(other);
        assert.deepEqual(checkStock(await snapshot(other)),expected,'import');
        await screen(other,'import');
        console.log('reload, export, import',expected.purse,expected.xp,expected.player,expected.merchant);
    }finally{await host.close();}
}

async function run(p){
    const q=s=>p.locator(s),read=()=>snapshot(p),key=n=>n.press('Enter');
    const at=name=>screen(p,name,true),list=q('#trade_harvest_list'),toggle=q('#trade_harvest_toggle');
    const action=(name,grade='')=>q('[data-harvest-pick="Rat '+name+'|'+grade+'"]');
    const summary=name=>q('[data-harvest-kind="Rat '+name+'"] summary');
    const price=q('#trade_price_value'),cancel=q('#cancel_trade_button'),exit=q('#exit_trade_button');
    const edit=q('#trade_edit_pick'),review=q('#trade_pick_list');
    const openReview=async()=>{
        assert.ok(await shown(edit),'Review beside the quote');
        assert.equal(await edit.innerText(),'Review');
        await key(edit);await pause(p);
        assert.ok(await shown(review.locator('button:visible,summary:visible').first()));
        assert.ok(await review.evaluate(n=>n.contains(document.activeElement)));
        assert.ok(!await q('#trader_inventory_div').isVisible());
    };
    const pendingRows=q('#trader_inventory_div .item_to_trade');
    const current=async()=>pendingRows.evaluateAll(ns=>ns.map(n=>[n.dataset.trader_item,Number(n.dataset.item_count)]));
    const carried='#inventory_content_div > [data-character_item*="Rat fang"]';
    const visit=async()=>{
        const trader=q('[data-trader=villageTrader]');
        if(!await trader.isVisible()){
            const talk=q('[data-nearby-verb="talk:villageTrader"]');
            if(!await talk.isVisible())await key(q('[data-board-group=people]'));
            await key(talk);
        }
        await key(trader);await toggle.waitFor({state:'visible'});await pause(p);
        assert.ok(await shown(toggle),'grouped view from the carried heading');
    };
    const close=async()=>{
        await key(exit);await list.waitFor({state:'hidden'});
        assert.ok(await q('#inventory_content_div').isVisible(),'regular rows return');
    };
    const stage=async(n,mouse=false)=>{
        assert.ok(await shown(n),'can reach '+await n.getAttribute('aria-label'));
        const time=Date.now();
        if(mouse)await n.click();else await key(n);
        console.log('pick',await n.getAttribute('aria-label'),Date.now()-time,'ms');
        assert.ok(await focused(n),'focus follows the same row');
    };
    await screen(p,'start');
    let star=null;
    if(mode==='guard'){
        const row=q(carried).first();
        if(!await row.isVisible())await key(q('[data-harvest-group="Rat fang"] button'));
        star=await row.getAttribute('data-character_item');
        await row.click();
        await q('#proto23_item_detail .shell-item-more summary').click();
        await key(q('#proto23_item_detail [data-shell-favorite]'));
        assert.ok((await read()).favourite_items[star],'starred through the inventory');
        await screen(p,'favorite');
        await key(q('#center_mode_back'));
    }
    await visit();
    const start=await read(),initial=checkStock(start),quote0=await price.innerText();
    const fangs=byKind(start,'Rat fang'),tails=byKind(start,'Rat tail');
    assert.equal(fangs.length,66);assert.equal(tails.length,66);
    assert.equal(byKind(start,'Portable leatherworking kit').length,2);
    assert.equal(byKind(start,'Lamp oil').length,1);
    const unchanged=async()=>assert.deepEqual(checkStock(await read()),initial,'pending changes do not alter either owner');
    await at('goods');
    const exchange=mode==='exchange',hit=q('#accept_trade_button');
    const hat='{"id":"Leather hat","quality":112}';
    if(exchange){
        assert.equal(quantity(merchant(start),hat),1);
        await key(q('#trader_category_equipment'));
        await q(`#trader_inventory_div [data-trader_item='${hat}'] .item_name`).click();
        await at('hat');
        assert.match(await price.innerText(),/^-/);
        await key(hit);await at('short');await unchanged();
        assert.match(await q('#trade_stock_notice').innerText(),/short/);
    }
    await key(toggle);await pause(p);
    assert.ok(!await q('#inventory_content_div').isVisible());
    for(const name of ['fang','pelt','tail'])assert.ok(await shown(action(name)),name+' visible without scrolling');
    await at('harvests');
    if(mode==='guard'){
        await stage(action('fang'));
        assert.equal((await current()).length,65);
        assert.ok(!(await current()).some(([k])=>k===star));
        await at('held');
        await stage(action('fang'),true);
        assert.deepEqual(await current(),[]);
        await key(toggle);
        const piece=q(carried+':not(.character_item_faved)').first();
        const selected=await piece.getAttribute('data-character_item');
        assert.ok(selected!==star);
        await piece.locator('.item_name').click();
        assert.ok(hash(await current())===hash([[selected,1]]),'one individual fang');
        await key(toggle);
        await stage(action('fang'));
        assert.equal((await current()).length,65);
        await key(summary('fang'));
        await at('mixed');
        await stage(action('fang'));
        assert.ok(hash(await current())===hash([[selected,1]]),'undo leaves earlier hand pick');
        await at('hand');
        await close();await unchanged();
        await visit();await key(toggle);
        await stage(action('fang'));
        await key(cancel);await unchanged();assert.equal(await price.innerText(),quote0);
        await at('cleared');
    }
    if(mode==='grade'){
        await key(summary('fang'));
        await at('grades');
        await stage(action('fang','75% damaged'),true);
        await at('damaged');
        const match=fangs.filter(([k])=>JSON.parse(k).quality===75&&JSON.parse(k).completeness==='damaged');
        assert.ok(match.length>0&&match.length<fangs.length);
        assert.equal(hash((await current()).sort()),hash(match),'only that grade and condition');
        await unchanged();
        assert.equal(match.length,2);
        await openReview();
        await p.keyboard.press('Enter');
        await at('two-lots');
        const pick=review.locator('button').nth(1);
        assert.ok(await shown(pick),'second exact lot without scrolling');
        const label=await pick.getAttribute('aria-label');
        assert.match(label,/75% damaged/);
        assert.match(label,/\d\d\/\d\d \d\d:\d\d/);
        assert.doesNotMatch(label,/batch/);
        const full=await review.locator('.trade-pick span[title]').nth(1).getAttribute('title');
        const keyAt=Number(full.match(/batch (\d+)/)[1]);
        const chosen=match.find(([k])=>JSON.parse(k).lineage.history.at(-1).at===keyAt);
        assert.ok(chosen);
        await key(pick);await at('one-back');
        const less=match.map(([k,n])=>[k,k===chosen[0]?n-1:n]);
        assert.equal(hash((await current()).sort()),hash(less),'only the named sibling lost one');
        assert.ok(await focused(edit),'do not move to payment or a different lot');
        await p.keyboard.press('Escape');await pause(p);
        assert.ok(!await review.isVisible());assert.ok(await focused(edit));
        await unchanged();
        await stage(action('fang','75% damaged'));
        assert.deepEqual(await current(),[]);
        await key(summary('fang'));
        await stage(action('tail'));
        await key(cancel);await unchanged();assert.equal(await price.innerText(),quote0);
        await at('cancel');
        await stage(action('fang'));
        await close();await unchanged();
        await visit();assert.deepEqual(await current(),[]);
        await key(toggle);
    }
    await stage(action('fang'),true);
    await at('fangs');
    await stage(action('tail'));
    await at('quote');
    const picked=await current(),all=[...fangs,...tails].filter(([k])=>k!==star);
    assert.equal(hash(picked.sort()),hash(all.sort()),'same exact lots and quantities as individual selection');
    await unchanged();
    const parseCoins=text=>[...text.matchAll(/(\d+)\s*([SCW])/g)].reduce((n,[,qty,unit])=>n+qty*({S:1000,C:10,W:1})[unit],0);
    let net;
    if(exchange){
        await openReview();
        await at('mixed');
        const undoHat=review.getByRole('button',{name:/Undo 1.*Buy.*Leather hat/});
        assert.ok(await shown(undoHat),'purchase above the grouped sale lots');
        await undoHat.click();await at('keep-sale');
        assert.equal(hash((await current()).sort()),hash(all.sort()));
        assert.equal(await q('#inventory_content_div > .item_to_trade').count(),0);
        assert.equal(await q('#trade_price_text').innerText(),'You receive');
        await key(edit);await pause(p);
        assert.equal(await q('#trader_category_equipment').evaluate(n=>n.classList.contains('active_selection_button')),true);
        await q(`#trader_inventory_div [data-trader_item='${hat}'] .item_name`).click();
        await unchanged();
        await at('reoffer');
        assert.equal(await q('#trade_price_text').innerText(),'You pay');
        assert.match(await q('#trade_pending_counts').innerText(),/Buy Leather hat ×1/);
        assert.match(await price.innerText(),/^-/);
        net=parseCoins(await price.innerText());
        console.log('exchange net cost',net,'W');
        assert.ok(net>0&&net<=initial.purse);
    }else if(mode!=='guard'){
        const expected=reference.character.money-start.character.money;
        console.log('awaiting',await price.innerText(),'expected',expected);
        assert.equal((await price.innerText()).replaceAll(' ',''),Math.floor(expected/10)+'C'+expected%10+'W');
    }
    if(['fit','grade'].includes(mode)){
        for(const id of ['trade_stock_options','trade_quote_details']){
            const tab=q('#'+id+' > summary');
            assert.ok(await shown(tab),'open '+id);
            await key(tab);await at(id);
            assert.ok(await shown(tab),'close '+id);
            await key(tab);await pause(p);
        }
        if(mode==='fit'){
            await key(q('#center_mode_back'));await unchanged();
            await screen(p,'back');return;
        }
    }
    assert.ok(await shown(hit));
    await key(hit);await at('settled');
    const paid=await read();
    if(exchange){
        assert.equal(paid.character.money,initial.purse-net);
        assert.equal(quantity(bag(paid),hat),1);
        assert.equal(quantity(merchant(paid),hat),0);
        const receipt=await q('#trade_stock_notice').innerText();
        console.log('exchange receipt',receipt);
        assert.match(receipt,/Sold 198 · Bought 1 · Paid/);
        assert.equal(parseCoins(receipt),net);
    }else assert.ok(paid.character.money>initial.purse);
    assert.equal(await price.innerText(),quote0,'settlement clears the empty offer');
    assert.match(await q('#trade_stock_notice').innerText(),/Sold /);
    assert.equal(await pendingRows.count(),0);
    assert.equal(hash(paid.character.equipment),hash(start.character.equipment));
    const transferred=new Map(all);
    for(const [k,n] of pairs(bag(start))){
        const qty=transferred.get(k)??0;
        assert.ok(quantity(bag(paid),k)===n-qty,'the player kept exactly the rest');
        assert.ok(quantity(merchant(paid),k)===quantity(merchant(start),k)+qty,'each sold key is on the shelf');
    }
    if(star){
        assert.ok(paid.favourite_items[star]);
        assert.equal(quantity(bag(paid),star),quantity(bag(start),star));
    }else if(!exchange){
        assert.deepEqual(checkStock(paid),checkStock(reference),'ordinary and grouped payouts, skills, market, equipment and both owners');
    }
    console.log('transferred',all.length,'lots',all.reduce((n,[,qty])=>n+qty,0),'goods',initial.purse,'to',paid.character.money,'W');
    await key(hit);
    assert.deepEqual(checkStock(await read()),checkStock(paid),'no second settlement');
    await close();
    for(let i=0;i<3&&await q('#center_mode_back').isVisible();i++)await key(q('#center_mode_back'));
    await screen(p,'return');
    await persist(p,paid);
}
let p;
try{
    p=await start(base,original);await run(p);
    assert.deepEqual(errors,[]);
    console.log('PASS',mode);
}catch(error){
    if(p)await p.screenshot({path:prefix+'-failure.png'}).catch(()=>{});
    console.error(error.stack?.slice(0,630));process.exitCode=1;
}finally{await browser.close();await base.close();}
