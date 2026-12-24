// node tests/harvest_return_browser.mjs BUILD EARNED_DAY_NINE PREFIX [pack|chest|fit|live] [width height px]
// PLAY starts with the same single-life return, including automatic processing.
// Guided checks pause time and read snapshots. Commands always use player controls.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';

const [build,input,out,mode='pack',w='1920',h='1080',px]=process.argv.slice(2);
assert.ok(build&&input&&out&&['pack','chest','fit','live'].includes(mode));
const source=await readFile(input,'utf8'),original=JSON.parse(source);
const hosts=[],errors=[],browser=await launchChrome(),timeout=120000;
const began=Date.now(),log=(...args)=>console.log(Date.now()-began,...args);
const bag=s=>s.inventories.person.main_character,stored=s=>s.inventories.storage?.player||{};
const stock=(s,k)=>s[k]?.count??0;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const keys=s=>Object.keys(s).sort().map(k=>[k,s[k].count]);
const proof=s=>({
    pack:hash(keys(bag(s))),chest:hash(keys(stored(s))),
    // A first browser paint fills in a derived rarity label. Keys include the entire cut history.
    worn:hash(Object.entries(s.character.equipment).map(([slot,item])=>[slot,item?.inventory_key])),
    favorites:hash(s.favourite_items),money:s.character.money,
    learned:hash(s.expansion.actors.player.facts['mender.method.fold'])
});
const harvestFolded='[data-harvest-part][data-harvest-folded]';
const snapshot=p=>p.evaluate(()=>simulationTestHooks.snapshot());
const key=async n=>{assert.ok(await n.isVisible(),n.toString()+' must be visible');await n.press('Enter');};
const frame=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
const hit=n=>n.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const focus=n=>n.evaluate(el=>document.activeElement===el);
const settle=async p=>{await p.waitForTimeout(330);await frame(p);};
const parts='[data-harvest-part]',heading='[data-harvest-group="Rat fang"]',picker='[aria-label="Compare carried and chest item"]',receipt='[data-storage-comparison]';
const travel=id=>'[data-nearby-verb="go:'+id+'"]';
async function shot(p,label){
    await p.mouse.move(2,2);await settle(p);
    await p.screenshot({path:out+'-'+label+'.png'});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' fits horizontally');
    log(label,await p.locator('[data-harvest-group] button').allTextContents());
}
async function enter(p){
    if(mode!=='live'){
        await p.waitForFunction(()=>window.simulationTestHooks,null,{timeout});
        await p.evaluate(()=>simulationTestHooks.pause());
    }
    const play=p.locator('#loading_screen_play_button:not(.none_display)');
    if(mode==='live')await play.waitFor({state:'visible'});
    if(await play.isVisible())await key(play);
    const hero=p.locator('#hero_creation_panel_confirmation');
    if(await hero.isVisible())await hero.click();
    await p.locator('#main_content.workspace-active').waitFor();
    await p.evaluate(()=>document.fonts.ready);await settle(p);
    if(mode==='live')assert.ok(await p.evaluate(()=>typeof simulationTestHooks==='undefined'));
    log('PLAY',p.url(),mode,w,h,px||'default');
}
async function start(data){
    const host=await serve(build);hosts.push(host);
    const p=await browser.newPage({viewport:{width:+w,height:+h}});
    p.setDefaultTimeout(timeout);
    p.on('pageerror',e=>{errors.push(e.message);log('page error',e.message.slice(0,240));});
    if(data)await p.addInitScript(bytes=>{if(!localStorage.getItem('save data'))localStorage.setItem('save data',bytes);},data);
    await p.goto(host.url+(mode==='live'?'':'?test_hooks=1'),{timeout});
    await enter(p);
    if(px&&data){
        await p.locator('#workspace_navigation select').first().selectOption('customization');
        await p.locator('[data-text-size-preset="'+px+'"]').click();
        await p.waitForFunction(size=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===size,+px);
        if(await p.locator('#center_mode_back').isVisible())await key(p.locator('#center_mode_back'));
    }
    return p;
}
async function checkBoard(p,label){
    const q=s=>p.locator(s);
    await p.locator('[data-village-board=true]').waitFor();await shot(p,label);
    const ways=await q(travel('Shack')).isVisible()?q(travel('Shack')):q('#current_focus [data-nearby-group=exits]');
    assert.ok(await hit(ways),label+' Ways out');
    assert.ok(await hit(q('#journal_show_quests')),label+' Journal');
}
async function ordinary(p){
    const q=s=>p.locator(s);
    await checkBoard(p,'board');
    assert.equal(await q('[data-harvest-group]').count(),5);
    if(!await q('[data-nearby-verb=gear-workshop]').isVisible())await key(q('[data-board-group=services]'));
    await key(q('[data-nearby-verb=gear-workshop]'));
    await q('#gear_workshop').waitFor({state:'visible'});
    await checkBoard(p,'workshop');
    await checkWays(p,'working');
    await key(q('#center_mode_back'));await checkBoard(p,'back');
    await checkWays(p,'idle');
}

async function checkWays(p,label){
    const ways=p.locator('[data-nearby-group=exits]');
    if(!await ways.isVisible())await key(p.locator('[data-village-board=true] [data-nearby-group=exits]'));
    await shot(p,label+'-routes');
    const buttons=ways.locator('button[data-nearby-kind=exit],button[data-nearby-verb]');
    const rects=await buttons.evaluateAll(items=>items.map(el=>{
        const r=el.getBoundingClientRect();
        return [el.dataset.nearbyVerb||el.querySelector('strong')?.textContent,Math.round(r.top),Math.round(r.bottom),
            r.width>0&&r.height>0&&[r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)))];
    }));
    const task=p.locator('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
    log(label,'all routes',JSON.stringify(rects),'task',await hit(task));
    assert.ok(rects.some(r=>r[0]==='go:Forest road'));
    assert.ok(rects.length>=14);
    assert.ok(rects.every(r=>r[3]),label+' every exit name and action fits');
    assert.ok(await hit(task),label+' readable active quest');
}

async function pickPair(p){
    const q=s=>p.locator(s);
    const first=await snapshot(p);
    assert.deepEqual(proof(first),proof(original),'the pack and methods at PLAY');
    const findPair=Object.keys(bag(first)).filter(k=>{
        const x=JSON.parse(k);return x.id==='Rat fang'&&x.quality===85&&x.completeness==='damaged';
    });
    assert.equal(findPair.length,2);
    const carried=q('#inventory_content_div');
    // Worn gear and the two matching leather lots fold too, so count the harvest parts on their own.
    assert.equal(await carried.locator(harvestFolded).count(),892);
    assert.deepEqual((await q('[data-harvest-group] button').allTextContents()).sort(),
        ['Piece of wolf rat leather 75% ×2 1C 5W','Rat fang ×528 · 264 lots','Rat pelt ×364 · 364 lots','Rat tail ×264 · 264 lots','Worn 5 pieces']);
    assert.equal(await q('#storage_comparison option').count(),0);
    assert.equal(await q(parts+' .known-item-binding').count(),0);
    const folder=q(heading+' button'),grade=q(heading+' select');
    await key(folder);assert.ok(await focus(folder));
    assert.equal(await q('[data-harvest-part="Rat fang"]:visible').count(),264);
    await grade.selectOption('85% damaged');
    const found=q('[data-harvest-part="Rat fang"]:visible');
    assert.equal(await found.count(),2);
    const [a,b]=await found.evaluateAll(rows=>rows.map(r=>r.dataset.character_item));
    assert.deepEqual([a,b].sort(),findPair.sort());
    const names=await found.locator('.item_name').allTextContents();
    for(const name of names)assert.doesNotMatch(name,/batch \d+/);
    assert.notEqual(names[0],names[1]);
    // Chest search still uses the original batch identity.
    const lotNumbers=[a,b].map(key=>String(JSON.parse(key).lineage.history.at(-1).at));
    assert.notEqual(lotNumbers[0],lotNumbers[1]);
    const lotName=names[1];
    await shot(p,'twins');
    await key(found.nth(1));await shot(p,'cut');
    assert.equal(await q('#proto23_item_detail .shell-item-title').textContent(),lotName);
    assert.deepEqual(proof(await snapshot(p)),proof(first),'looking at a lot spends nothing');
    log('same grade',lotNumbers,'inspect',lotNumbers[1],names);
    return {a,b,lotNumbers,lotName};
}

let active;
try{
    active=await start(source);
    if(mode==='live'||mode==='fit')await ordinary(active);
    else{
        await checkBoard(active,'board');
        const pair=await pickPair(active);
        if(mode==='pack')await checkPack(active,pair);
        if(mode==='chest')await checkChest(active,pair);
    }
    assert.deepEqual(errors,[]);
    log('PASS',mode);
}catch(error){
    if(active&&!active.isClosed())await active.screenshot({path:out+'-failure.png'}).catch(()=>{});
    console.error(error);process.exitCode=1;
}finally{
    await browser.close();for(const host of hosts)await host.close();
}

async function checkPack(p,{b,lotName}){
    const q=s=>p.locator(s);
    const folder=q(heading+' button');
    await key(folder);
    assert.equal(await q(harvestFolded).count(),892);
    await p.keyboard.press('Control+k');
    const search=q('#command_palette input');
    await search.fill(lotName);await shot(p,'find');
    log('Find offers',(await q('#command_palette_list [role=option]').allTextContents()).slice(0,4));
    await search.press('Enter');await settle(p);
    const actual=await p.evaluate(()=>document.activeElement.closest('[data-character_item]')?.dataset.character_item);
    log('Find target',await p.evaluate(()=>[document.activeElement.tagName,document.activeElement.className,document.activeElement.querySelector('.item_name')?.textContent]));
    assert.ok(actual===b,'Find focuses the exact folded lot');
    await key(q('[data-character_item*="Fresh bread"]').first());
    await key(q('#proto23_item_detail .shell-item-more summary'));
    await key(p.getByRole('button',{name:'Hotkey…',exact:true}));
    const input=p.getByLabel('Hotkey for Fresh bread');
    await input.fill('9');await input.press('Enter');
    await shot(p,'bound');
    const readKey=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('yairpg.known-item-hotkeys.v1'))?.bindings[9]);
    const binding=await readKey();assert.match(binding,/Fresh bread/);
    await key(q('#center_mode_back'));
    await p.getByRole('button',{name:'Save',exact:true}).click();await p.reload();await enter(p);
    assert.equal(await readKey(),binding);
    assert.deepEqual(proof(await snapshot(p)),proof(original),'hotkey and inspection leave stock alone');
    await checkBoard(p,'return');
    // A closed panel reads only the life label. Opening it must still show
    // the full, current inventory options, without changing lives or stock.
    await p.getByRole('combobox',{name:'Other known panels'}).selectOption('continuation');
    await q('#continuation_view').waitFor({state:'visible'});
    await key(q('#continuation_view [data-connection-tab="return"]'));
    await shot(p,'connection');
    assert.equal(await q('#continuation_view [data-continuation-action="initial"]').isVisible(),true);
    assert.match(await q('#continuation_view').innerText(),/Connected baggage/);
    await key(q('#center_mode_back'));
    assert.deepEqual(proof(await snapshot(p)),proof(original));

    // Last, on the disposable copy only. A visible control that leaves a
    // tool equipped is the same failure as an absent one.
    await key(q('[data-harvest-group="Worn"] button'));
    for(const [slot,item] of Object.entries(original.character.equipment)){
        if(!item)continue;
        const row=q('#inventory_content_div > .equipped_item_control[data-item_slot="'+slot+'"]');
        const key=await row.getAttribute('data-character_item');
        const count=stock(bag(await snapshot(p)),key);
        await row.locator('.unequip_item_button').click();
        await settle(p);
        const after=await snapshot(p);
        assert.ok(!after.character.equipment[slot],slot+' came off');
        assert.equal(stock(bag(after),key),count+1,slot+' returned to the pack');
    }
}

async function checkChest(p,{a,b,lotNumbers,lotName}){
    const q=s=>p.locator(s);
    const route=q(travel('Shack'));
    if(!await route.isVisible())await key(q('[data-nearby-group=exits]'));
    await key(route);await q('#open_storage_div').waitFor({state:'visible'});
    await shot(p,'shack');
    const before=await snapshot(p);
    assert.equal(before['current location'],'Shack');
    assert.equal(stock(bag(before),a),2);assert.equal(stock(bag(before),b),2);
    await key(q('#open_storage_div'));await q(picker).waitFor();
    await shot(p,'chest');
    const deposit=q('[data-storage-compare=deposit]'),withdraw=q('[data-storage-compare=withdraw]');
    const match=q('[aria-label="Find a stack to compare"]');
    assert.ok((await q(picker).inputValue())===b,'chest follows the inspected pair');
    assert.ok((await q(picker).getAttribute('title')).includes(lotNumbers[1]));
    assert.ok(await hit(q(picker))&&await hit(match),'chest filters are in reach');
    assert.ok(await hit(deposit),'deposit is in reach');
    assert.ok(await hit(withdraw),'withdraw is in reach');
    assert.ok(await hit(q('#proto23_item_detail').getByRole('button',{name:/^Full item/})));
    assert.equal(await q('.storage-batch-list input').count(),0,'closed batch holds no inputs');
    assert.equal(await q(picker+' option').count(),Object.keys(bag(before)).length+1,'one option per exact key plus the prompt');
    assert.equal(await q(picker+' option').filter({hasText:'Leather hat'}).count(),0);
    await match.fill('85 dam fang');
    assert.equal(await q(picker+' option').count(),3);
    assert.ok((await q(picker).inputValue())===b);
    await shot(p,'narrow');
    await match.fill(lotNumbers[0]);
    assert.equal(await q(picker).inputValue(),'');
    assert.ok(await deposit.isDisabled()&&await withdraw.isDisabled());
    assert.deepEqual(proof(await snapshot(p)),proof(before),'editing search does not spend or transfer');
    await shot(p,'clear');
    await match.fill('85 dam fang');await q(picker).selectOption(b);
    await key(deposit);await shot(p,'stored');
    const saved=await snapshot(p);
    assert.equal(stock(bag(saved),a),2);
    assert.equal(stock(bag(saved),b),1);
    assert.deepEqual(keys(stored(saved)),[[b,1]]);
    assert.match(await q(receipt).innerText(),/Carried: 1 · In this chest: 1/);
    const expected=structuredClone(before);bag(expected)[b].count=1;
    assert.equal(proof(saved).pack,proof(expected).pack);
    await key(q('.storage-batch summary'));await settle(p);
    assert.equal(await q('.storage-batch-list [type=checkbox]').count(),Object.keys(bag(saved)).length);
    assert.equal(await q('.storage-batch-list [max="0"]').count(),0);
    await key(q('.storage-batch summary'));
    await key(q('#center_mode_back'));await settle(p);
    assert.equal(await q('#open_storage_div').isVisible(),true);
    assert.equal(await q('#proto23_item_detail .shell-item-description').isVisible(),true);
    assert.equal(await q('#proto23_item_detail .shell-item-title').textContent(),lotName);
    await p.getByRole('button',{name:'Save',exact:true}).click();
    await p.reload({timeout});await enter(p);
    assert.deepEqual(proof(await snapshot(p)),proof(saved),'saved and reloaded');
    await shot(p,'reload');
    const downloading=p.waitForEvent('download',{timeout});
    await q('#save_to_file_button').click();
    const exported=out+'-export.txt';
    await (await downloading).saveAs(exported);
    await p.close();
    active=await start();
    const other=active.locator.bind(active);
    assert.notEqual(new URL(active.url()).origin,new URL(p.url()).origin);
    assert.equal(stock(bag(await snapshot(active)),a),0,'second origin began empty');
    const nav=active.waitForEvent('domcontentloaded',{timeout});
    await other('#saved_file_input').setInputFiles(exported);
    await nav;await enter(active);
    assert.deepEqual(proof(await snapshot(active)),proof(saved),'export and import');
    await shot(active,'import');
    await key(other('#open_storage_div'));await other(picker).waitFor();
    await other('[aria-label="Find a stack to compare"]').fill(lotNumbers[1]+' fang');
    await other(picker).selectOption(b);
    assert.match(await other(receipt).innerText(),/Carried: 1 · In this chest: 1/);
    await shot(active,'again');
    assert.ok(await hit(other('[data-storage-compare=withdraw]')));
    await key(other('[data-storage-compare=withdraw]'));await shot(active,'taken');
    assert.deepEqual(proof(await snapshot(active)),proof(before),'taking one back restores all keys and counts');
    await key(other('#center_mode_back'));
    await key(other(travel('Village')));await checkBoard(active,'home');
    const end=await snapshot(active);
    assert.equal(stock(bag(end),a),2);assert.equal(stock(bag(end),b),2);
    assert.equal(stock(stored(end),b),0);
    log('matched transfer, reload, export, import, take and return',lotNumbers,proof(before));
}
