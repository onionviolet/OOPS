// node tests/kit_use_browser.mjs BUILD SAVE SCREENSHOT_PREFIX [loose|sound|transfer|vest|lining|practice|grades|sale|cuts|pelts|rollback] [width height px]
// Continue the named Village life on an isolated origin. Use the game's own
// purchases, receipts, inventory, equipment, travel, Save, Export and Import.
// Vest needs the day-five trader branch. Lining needs the separate Tinkering
// 5 comparison with oil. Practice starts before the pen, grades after
// 31 fleeces and sale after 76 fleeces, paid practice and the oil purchase.
// No game state is inserted after the initial save.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';
import {playGarments,inspectWornGarment} from './garment_browser.mjs';

const [build,input,prefix,mode='sound']=process.argv.slice(2);
const clothing=['cuts','pelts','rollback'].includes(mode);
assert.ok(build&&input&&prefix&&(clothing||['loose','sound','transfer','vest','lining','practice','grades','sale'].includes(mode)),'Pass a build, save, prefix and mode');
const base=await serve(build),browser=await launchChrome();
const errors=[],bad=[],timeout=300000;
const vest=mode==='vest',tool='Portable leatherworking kit';
const leather=vest?'Piece of wolf leather':'Piece of wolf rat leather';
const garment=vest?'Leather vest':'Cheap leather pants',shoes=vest?'Leather shoes':'Cheap leather shoes';
const read=page=>page.evaluate(()=>simulationTestHooks.snapshot());
const stock=s=>s.inventories.person.main_character;
const keys=(s,id)=>Object.keys(stock(s)).filter(k=>JSON.parse(k).id===id).sort();
const xp=s=>s.levels.person.main_character.skill_xp.Crafting;
const method=s=>s.expansion.actors.player.facts['mender.method.fold'];
const step=k=>JSON.parse(k).lineage.history.at(-1);
const active=target=>target.evaluate(node=>node===document.activeElement);
const visible=target=>target.evaluate(node=>{
    const r=node.getBoundingClientRect();
    return r.height>0&&[r.top+2,r.bottom-2].every(y=>node.contains(document.elementFromPoint(r.left+r.width/2,y)));
});
const controls=page=>({
    exit:page.locator('[data-nearby-verb="go:Wild willow stand"]'),
    ways:page.locator('#current_focus [data-nearby-group=exits]'),
    quest:page.locator('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first(),
    back:page.locator('#center_mode_back'),
});
const enter=async page=>{
    await page.waitForFunction(()=>window.simulationTestHooks,null,{timeout});
    for(const id of ['#loading_screen_play_button','#hero_creation_panel_confirmation'])
        if(await page.locator(id).isVisible())await page.locator(id).click();
    await page.locator('[data-village-board=true]').waitFor({timeout});
    await page.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
};
const press=async target=>{await target.press('Enter');};
async function pageAt(server,save) {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    page.setDefaultTimeout(30000);
    page.on('pageerror',e=>{errors.push(e.message);console.error('page error',e.message);});
    page.on('response',r=>{if(r.status()>=400)bad.push([r.status(),r.url().split('/').at(-1)]);});
    if(save)await page.addInitScript(data=>{
        if(!localStorage.getItem('save data'))localStorage.setItem('save data',data);
    },save);
    await page.goto(server.url+'?test_hooks=1',{timeout});await enter(page);
    console.log('PLAY',server.url,mode);
    return page;
}
async function screen(page,name,{desk=false,check=true}={}) {
    await page.mouse.move(4,4);await page.waitForTimeout(320);
    await page.screenshot({path:prefix+'-'+name+'.png'});
    if(!check)return;
    const {exit,ways,quest,back}=controls(page);
    assert.ok(await visible(quest),name+' active quest');
    assert.ok(await visible(await exit.isVisible()?exit:ways),name+' Ways out');
    if(desk)assert.ok(await visible(back),name+' back');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' screen width');
    console.log(name,page.viewportSize().width,'quest / exits',desk?' / back':'');
}
function checkpoint(s) {
    const ids=[tool,'Leather vest','Cheap leather pants','Prepared survey kit',shoes,leather,'Lamp oil','Processed rat pelt','Rat pelt','Rough wood log','Wool','Wool cloth'];
    return {
        ...(clothing?{bag:createHash('sha256').update(JSON.stringify(Object.entries(stock(s)).map(([k,v])=>[k,v.count]).sort())).digest('hex'),
            torso:s.character.equipment.torso?.inventory_key,stats:s.character.equipment.torso?.stats}:{}),
        inventory:ids.flatMap(id=>keys(s,id).map(k=>[k,stock(s)[k].count])),
        money:s.character.money,method:method(s),work:s.p23_salvage,feet:s.character.equipment.feet?.inventory_key,
        bonuses:s.character.equipment.feet?.stats,xp:xp(s),attempts:s.total_crafting_attempts,successes:s.total_crafting_successes,
    };
}
async function persist(page,earned) {
    await page.getByRole('button',{name:'Save',exact:true}).click();
    const expected=checkpoint(earned),agility=await page.locator('#agility_slot').textContent();
    const same=async (other,phase)=>{
        const reloaded=await read(other);
        // Compare every retained key, including embedded parent lots, without
        // dumping the whole inventory if one field changes.
        for(const [key,value] of Object.entries(checkpoint(reloaded)))
            assert.ok(JSON.stringify(value)===JSON.stringify(expected[key]),phase+' retained '+key);
        if(expected.feet)assert.equal(await other.locator('#agility_slot').textContent(),agility);
        console.log(phase,'stock, kit, receipt, stats, XP and saved method retained');
    };
    await page.reload({timeout});await enter(page);
    await same(page,'reload');await screen(page,'reload');
    if(vest)await resumeMethod(page);
    if(!clothing&&mode!=='transfer'&&mode!=='sale')return;
    const pending=page.waitForEvent('download',{timeout});
    await page.locator('#save_to_file_button').click();
    const file=prefix+'-export.txt';await (await pending).saveAs(file);
    const bytes=await readFile(file);
    console.log('Export',bytes.length,createHash('sha256').update(bytes).digest('hex'));
    const otherHost=await serve(build);
    try {
        const other=await pageAt(otherHost);
        assert.notEqual(new URL(other.url()).origin,new URL(page.url()).origin);
        const fresh=await read(other);
        assert.ok(!method(fresh)&&!fresh.p23_salvage&&!fresh.character.equipment.feet);
        const nav=other.waitForEvent('domcontentloaded',{timeout});
        await other.locator('#saved_file_input').setInputFiles(file);
        await nav;await enter(other);await same(other,'import');
        await screen(other,'import');
        if(clothing)return await inspectWornGarment(other,{screen,press,visible});
        if(mode==='sale')return await sellLining(other);
        await press(other.locator('.village-work button'));
        await press(other.locator('[data-workshop-section=kit-use]>summary'));
        const receipt=other.locator('[data-workshop-section=kit-receipt]');
        await press(receipt.locator('summary'));
        assert.match(await receipt.innerText(),/Cheap leather pants/);
        assert.match(await receipt.innerText(),/Quality 65/);
        for(const time of ['14:37','15:34','17:46'])assert.ok((await receipt.innerText()).includes(time));
        await screen(other,'history',{desk:true});
        await other.close();
    }finally{await otherHost.close();}
}
// Continue the trader branch after equipping its product. A paid order
// must still respect the method, the two exact lots, the shoes and the
// old tool, even with several indistinguishable kits in the pack.
async function resumeMethod(page) {
    const before=await read(page),panel=page.locator('#gear_workshop');
    const repeat=panel.locator('[data-workshop-section=order-fold]');
    const picker=panel.getByLabel('Raw hide for binding');
    await press(page.locator('.village-work button'));
    const matches=await picker.locator('optgroup').first().locator('option').evaluateAll(opts=>opts.map(o=>o.value));
    assert.ok(matches.length>=2);assert.equal(await picker.inputValue(),'');
    const chosen=matches[1],next=matches.filter(k=>k!==chosen).sort()[0];
    await picker.selectOption(chosen);
    await press(repeat.locator('summary'));
    await repeat.getByLabel('Kits').fill('2');
    await repeat.getByLabel('Minutes').fill('10');
    await repeat.getByLabel('Keep hides').fill('0');
    await press(repeat.getByRole('button',{name:'Start order'}));
    const progress=panel.locator('[data-binding-order]');
    assert.ok(await active(progress));
    await press(progress.getByRole('button',{name:'Pause'}));
    const tick=n=>page.evaluate(n=>advanceTicks(n,{render:true}),n);
    await tick(2);
    assert.deepEqual(checkpoint(await read(page)),checkpoint(before));
    await screen(page,'paused',{desk:true});
    await press(progress.getByRole('button',{name:'Resume'}));
    let previous=before;
    for(const key of [chosen,next]) {
        await tick(5);
        const now=await read(page);
        const made=keys(now,tool).filter(k=>!keys(previous,tool).includes(k));
        assert.equal(made.length,1);assert.ok(step(made[0]).inputs[0].item_key===key);
        assert.deepEqual(keys(now,'Rat pelt'),keys(previous,'Rat pelt').filter(k=>k!==key));
        const logs=s=>stock(s)['{"id":"Rough wood log"}'].count;
        assert.equal(logs(now),logs(previous)-1);
        assert.equal(method(now),method(before));
        assert.equal(now.character.equipment.feet.inventory_key,before.character.equipment.feet.inventory_key);
        assert.deepEqual(now.p23_salvage,before.p23_salvage);
        previous=now;
        console.log('order',step(key).at,'kit',step(made[0]).at,'remaining logs',logs(now));
        await screen(page,key===chosen?'refill':'filled',{desk:true});
    }
    assert.match(await progress.innerText(),/2 of 2 kits.*Order filled/s);
    const facts=s=>s.expansion.actors.player.facts;
    assert.equal(facts(previous)['mender.practice.fold'],facts(before)['mender.practice.fold']+2);
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.reload({timeout});await enter(page);
    assert.deepEqual(checkpoint(await read(page)),checkpoint(previous));
    await press(page.locator('.village-work button'));
    await press(panel.locator('[data-workshop-section=kit-use]>summary'));
    const tools=panel.locator('[data-binding-field=kit-tool]');
    assert.equal(await tools.inputValue(),'');
    const labels=await tools.locator('option').evaluateAll(opts=>opts.map(o=>o.textContent));
    assert.equal(labels.length,4);assert.equal(new Set(labels).size,4);
    await screen(page,'three-kits',{desk:true});
}
async function lining(page) {
    const original=await read(page),tools=keys(original,tool),product='Processed rat pelt';
    assert.equal(tools.length,2);
    assert.equal(keys(original,'Lamp oil').length,1);
    const panel=page.locator('#gear_workshop'),lot=panel.getByLabel('Treated pelt lot');
    const picker=panel.getByLabel('Kit for lining'),cut=panel.locator('[data-mender-action="fine:oiled"]');
    await press(page.locator('.village-work button'));
    await press(panel.locator('[data-workshop-section=hides]>summary'));
    await press(panel.locator('[data-hide-treatment=oiled]'));
    const dressed=await read(page),batch=await lot.inputValue();
    assert.equal(keys(dressed,'Lamp oil').length,0);
    assert.equal(stock(dressed)[batch].count,3);
    const parents=step(batch).inputs.filter(r=>JSON.parse(r.item_key).id==='Rat pelt');
    assert.equal(new Set(parents.map(r=>r.item_key)).size,3);
    for(const r of parents)assert.ok(stock(original)[r.item_key]&&!stock(dressed)[r.item_key]);
    assert.equal(await picker.inputValue(),'');assert.ok(await cut.isDisabled());
    assert.doesNotMatch(await lot.locator('option:checked').innerText(),/batch \d+/);
    const history=panel.locator('[data-workshop-section=treated-history]');
    await press(history.locator('summary'));
    for(const parent of parents)assert.ok((await history.innerText()).includes('batch '+step(parent.item_key).at));
    await screen(page,'dressed',{desk:true});
    await press(history.locator('summary'));
    const pick=async (q,expected)=>{
        const exact=tools.find(k=>JSON.parse(k).quality===q);
        await picker.focus();await picker.selectOption(exact);
        assert.ok(await active(picker));assert.ok(await visible(cut));
        assert.ok((await cut.innerText()).includes('quality '+expected));
        return exact;
    };
    await pick(40,65);await screen(page,'weak',{desk:true});
    for(const [q,quality,left] of [[65,75,2],[40,65,1]]) {
        const exact=await pick(q,quality);
        if(q===65)await screen(page,'sound',{desk:true});
        await press(cut);
        const after=await read(page),key=keys(after,product).find(k=>JSON.parse(k).quality===quality);
        assert.equal(step(key).parameters.tool,exact);
        assert.ok(step(key).inputs[0].item_key===batch);
        assert.equal(stock(after)[batch].count,left);
        assert.deepEqual(keys(after,tool),tools);
        console.log('lining',q,'→',quality,'batch',step(batch).at,'left',left);
    }
    const cutBoth=await read(page);
    await press(controls(page).back);
    await press(controls(page).exit);
    await press(page.locator('[data-nearby-verb="go:Village"]'));
    await page.locator('[data-village-board=true]').waitFor();
    assert.deepEqual(checkpoint(await read(page)),checkpoint(cutBoth));
    await persist(page,cutBoth);
}
// Learn, pay and come back twice. Opening a pattern costs nothing, a
// failed attempt costs the exact fleece, and the pen stays on one Back path.
async function practice(page){
    const initial=await read(page),pen=page.locator('#meadow_pen_panel'),recipe=page.locator('#crafting_detail');
    const help=page.locator('[data-workshop-section=cloth-practice]'),link=pen.locator('[data-known-recipe]');
    const act=id=>press(pen.locator('[data-habitat="'+id+'"]'));
    const at=name=>screen(page,name,{desk:true});
    await press(page.locator('[data-nearby-verb=gear-workshop]'));
    await help.waitFor();await at('start');
    await press(help.locator('summary'));await at('learn');
    const visit=help.getByRole('button',{name:'Visit Meadow pen'});
    await page.keyboard.press('Tab');assert.ok(await active(visit));
    await press(visit);await at('meadow');
    assert.deepEqual(checkpoint(await read(page)),checkpoint(initial));
    assert.ok(await pen.evaluate(n=>n.open));
    assert.ok(await active(pen.locator(':scope > summary')));
    assert.equal(await link.isVisible(),false);
    await act('build');await act('adopt');
    for(const first of [true,false]){
        for(const id of ['buy_feed','feed','attend'])await act(id);
        if(first)await at('fed');
        await page.evaluate(()=>advanceTicks(6,{render:true}));
        await act('collect');
        const collected=await read(page),lots=keys(collected,'Wool');
        assert.equal(collected.character.money,first?70:68);
        assert.equal(lots.length,1);assert.equal(stock(collected)[lots[0]].count,5);
        assert.equal(JSON.parse(lots[0]).quality||100,first?100:115);
        assert.deepEqual(keys(collected,tool),keys(initial,tool));
        if(first)await at('fleece');
        assert.ok(await active(link));assert.ok(await visible(link));await press(link);
        await at(first?'review':'again');
        assert.deepEqual(checkpoint(await read(page)),checkpoint(collected));
        assert.equal(await recipe.locator('[data-craft-title]').innerText(),'Wool cloth');
        assert.match(await recipe.locator('[data-glance=practice]').innerText(),/\+10 if made · \+2.5 on miss/);
        if(!first)assert.match(await recipe.locator('.craft_batch_proposal').innerText(),/115%/);
        await press(recipe.locator('[data-craft-commit]'));await at(first?'miss':'second');
        const after=await read(page);
        assert.equal(keys(after,'Wool').length,0);assert.equal(xp(after),first?2.5:5);
        assert.equal(after.total_crafting_successes,0);assert.equal(after.total_crafting_attempts,first?1:2);
        assert.match(await recipe.locator('[data-craft-receipt]').innerText(),/Failed.*\+2.5 XP/);
        const back=recipe.locator('[data-craft-source=Wool]');
        assert.ok(await visible(back));assert.doesNotMatch(await recipe.innerText(),/No source met yet/);
        await press(back);await at(first?'back':'pen-again');
        assert.ok(await active(pen.locator(':scope > summary')));assert.equal(await link.isVisible(),false);
        assert.match(await controls(page).back.innerText(),/Gear workshop/);
        console.log('Fleeces',after.meadow_pen.collected,'money',after.character.money,'XP',xp(after));
    }
    await press(controls(page).back);await at('bench');
    assert.match(await controls(page).back.innerText(),/Village/);
    assert.ok(await help.evaluate(n=>n.open));
}

// Same life, 31 fleeces earned. One success among four, then eight misses.
// The second batch finishes one grade and uses all of another.
async function grades(page){
    const before=await read(page),panel=page.locator('#crafting_detail');
    const one=panel.locator('[data-craft-commit]'),all=panel.locator('[data-craft-amount=Infinity]');
    const preview=panel.locator('.craft_batch_proposal'),receipt=panel.locator('[data-craft-receipt]');
    const carry=s=>Object.fromEntries(keys(s,'Wool').map(k=>[JSON.parse(k).quality||100,stock(s)[k].count]));
    const at=async(name,width,height)=>{
        if(width)await page.setViewportSize({width,height});
        await screen(page,name,{desk:true});
        for(const control of [preview,one,all,receipt])if(await control.isVisible())assert.ok(await visible(control),name+' '+await control.innerText());
        assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth));
        console.log(name,await preview.innerText(),await receipt.innerText());
    };
    assert.equal(before.meadow_pen.collected,31);assert.equal(xp(before),15);
    await press(page.locator('[data-nearby-verb=crafting]'));
    await page.locator('#crafting_mainpage_buttons [data-crafting_category=crafting]').click();
    await page.locator('[data-crafting_category=crafting][data-crafting_subcategory=items] [data-recipe_id="Wool cloth"] .recipe_item_name').click();
    await at('before');
    assert.match(await preview.innerText(),/^Next · 5 Wool \(120%\).*133 Wool left/);
    await one.focus();
    for(let i=0;i<3;i++)await page.keyboard.press('Tab');
    assert.ok(await active(all));await at('all');
    assert.match(await preview.innerText(),/All · up to 4 · 20 Wool \(120%\)/);
    assert.deepEqual(checkpoint(before),checkpoint(await read(page)));
    await press(all);
    const after=await read(page);
    assert.equal(xp(after),32.5);
    assert.deepEqual(carry(after),{120:2,125:38,130:34,135:42,140:17});
    assert.equal(after.total_crafting_attempts-before.total_crafting_attempts,4);
    assert.equal(after.total_crafting_successes-before.total_crafting_successes,1);
    assert.ok(await active(all));await at('refill');
    assert.match(await receipt.innerText(),/1\/4 succeeded.*\+17.5 XP/);
    await one.focus();await at('mixed');
    assert.match(await preview.innerText(),/2 Wool \(120%\) \+ 3 Wool \(125%\)/);
    await at('mix-1366',1366,768);await at('mix-1280',1280,800);
    await all.focus();await at('all-1280');
    assert.match(await preview.innerText(),/2 Wool \(120%\) \+ 38 Wool \(125%\).*93 Wool left/);
    await press(all);
    const second=await read(page);
    assert.equal(xp(second),52.5);
    assert.deepEqual(carry(second),{130:34,135:42,140:17});
    assert.equal(second.total_crafting_attempts-after.total_crafting_attempts,8);
    assert.equal(second.total_crafting_successes,after.total_crafting_successes);
    assert.match(await receipt.innerText(),/0\/8 succeeded.*\+20 XP.*2 Wool \(120%\), 38 Wool \(125%\)/);
    await at('spent-1280');await at('spent-1366',1366,768);
    const goal=panel.locator('[data-craft-goal-summary]');
    await press(goal);assert.ok(await active(goal));await screen(page,'expanded',{desk:true});await press(goal);
    await at('spent-1536',1536,864);await at('spent',1920,1080);
    await page.keyboard.press('Escape');await persist(page,second);
}

async function sellLining(other){
    const imported=await read(other),before=imported.character.money;
    const product=q=>other.locator('#inventory_content_div .inventory_item_control').filter({has:other.locator('.item_name').filter({hasText:'Processed rat pelt'})}).filter({hasText:new RegExp(q+'% quality')});
    const quote=async(q,price)=>{
        const row=product(q);
        assert.equal(await row.count(),1);
        await row.locator('.item_name').click();
        await other.waitForTimeout(250);
        const purse=await other.locator('#accept_trade_button').evaluate(n=>n.parentElement.innerText.split('Purse change:').at(-1).trim().split('\n')[0]);
        console.log('Dunstan',q,purse);
        await screen(other,'quote'+q,{check:false});
        assert.equal(purse,price);
    };
    const key=q=>keys(imported,'Processed rat pelt').find(k=>JSON.parse(k).quality===q);
    const low=key(65),high=key(75);
    assert.ok(low&&high);assert.equal(xp(imported),694.51);
    assert.equal(imported.meadow_pen.collected,76);
    assert.equal(before,70);
    await press(other.locator('[data-nearby-verb="talk:villageTrader"]'));
    await other.locator('.dialogue_trade').click();
    await quote(65,'1C 4W');await other.locator('#cancel_trade_button').click();
    assert.equal((await read(other)).character.money,before);
    await quote(75,'1C 6W');await other.locator('#accept_trade_button').click();
    await other.locator('#exit_trade_button').click();
    const sold=await read(other);
    const retained=s=>{
        assert.equal(s.character.money,before+16);
        assert.equal(stock(s)[low].count,1);assert.ok(!(high in stock(s)));
        assert.deepEqual(keys(s,tool),keys(imported,tool));
        assert.equal(xp(s),xp(imported));assert.deepEqual(method(s),method(imported));
        assert.equal(s.meadow_pen.collected,imported.meadow_pen.collected);
        const original=JSON.parse(step(low).parameters.tool);
        assert.equal(original.quality,40);
    };
    retained(sold);
    await other.getByRole('button',{name:'Save',exact:true}).click();
    await other.reload({timeout});await enter(other);retained(await read(other));
    console.log('sale retained money',before,'→',before+16,'and exact grade 65 unsold with original kit 40');
    await screen(other,'retained');
}

async function run(page) {
    if(clothing)return playGarments(page,{mode,read,keys,step,stock,press,screen,persist,controls,visible,active,xp,checkpoint});
    if(mode==='practice')return practice(page);
    if(mode==='grades')return grades(page);
    if(mode==='lining'||mode==='sale')return lining(page);
    const l=selector=>page.locator(selector);
    const panel=l('#gear_workshop'),part=id=>panel.locator('[data-workshop-section="'+id+'"]');
    const use=part('kit-use'),summary=use.locator(':scope>summary'),picker=use.locator('[data-binding-field=kit-tool]');
    const commit=use.locator('[data-quoted-action=kit-reclaim]'),inspect=use.locator('[data-quoted-action=kit-inspect]');
    const initial=await read(page);
    const carried=keys(initial,tool),kit=q=>carried.find(key=>JSON.parse(key).quality===q);
    assert.ok(kit(40)&&(vest||kit(65))&&method(initial),'Start with the earned kits and method');
    assert.equal(keys(initial,garment).length,1);
    assert.ok(!keys(initial,leather).length&&!keys(initial,shoes).length&&!initial.character.equipment.feet);
    await screen(page,'start');
    if(mode==='loose') {
        await press(l('[data-nearby-verb=gear-workshop]'));
        await summary.waitFor();
        for (const [width,height] of [[1366,768],[1280,800],[1920,1080]]) {
            await page.setViewportSize({width,height});
            await screen(page,'door-'+width,{desk:true});
            assert.ok(await visible(summary),'Here opens Gear workshop with kit use in reach at '+width);
            assert.equal(await l('#gear_workshop [data-gear-commit]').count(),1);
        }
    } else await press(l('.village-work button'));
    await summary.waitFor();
    await screen(page,'work',{desk:true});
    if(!vest)assert.match(await part('repairer').innerText(),/Tinkering 5 before buying lamp oil/);
    assert.ok(await visible(summary));
    await press(summary);await picker.waitFor();assert.ok(await active(summary));
    if(vest) {
        assert.ok(await picker.inputValue()===kit(40));
        const select=use.locator('[data-binding-field=kit-item]');
        assert.equal(await select.inputValue(),'');
        await select.selectOption(keys(initial,garment)[0]);
    } else assert.equal(await picker.inputValue(),'');
    assert.equal(await commit.count(),0);
    const pick=async quality=>{
        await picker.focus();
        await picker.selectOption(kit(quality));
        assert.ok(await active(picker));
        assert.ok(await picker.inputValue()===kit(quality));
    };
    if(!vest)await pick(40);
    await screen(page,'inspect',{desk:true});
    await press(inspect);await commit.waitFor();
    assert.ok(await active(summary));
    const checked=await read(page),copy=keys(checked,garment)[0];
    assert.ok(JSON.parse(copy).e2_instance);
    assert.equal(checked.expansion.clock,initial.expansion.clock);
    assert.equal(xp(checked),xp(initial));
    assert.equal(checked.character.money,initial.character.money);
    assert.deepEqual(keys(checked,tool),carried);
    if(vest) {
        const terms=await use.innerText();
        assert.match(terms,/2 × Piece of wolf leather/);
        assert.match(terms,/\+5W/);assert.match(terms,/Learn to make a survey kit/);
        await screen(page,'preview',{desk:true});
    } else {
        assert.match(await use.innerText(),/1 × Piece of wolf rat leather/);
        assert.match(await use.innerText(),/One short of Shoes/);
        await screen(page,'loose',{desk:true});
        await pick(65);
        assert.match(await use.innerText(),/2 × Piece of wolf rat leather/);
        assert.match(await use.innerText(),/Enough for Shoes/);
        await screen(page,'sound',{desk:true});
        const history=part('kit-history');
        await press(history.locator('summary'));
        for(const time of ['14:37','15:34','17:46'])assert.ok((await history.innerText()).includes(time));
        await screen(page,'sources',{desk:true});
        await press(history.locator('summary'));
    }
    if(mode==='sound') {
        for(const [width,height] of [[1366,768],[1280,800],[1920,1080]]) {
            await page.setViewportSize({width,height});await page.waitForTimeout(480);
            await press(summary);await picker.waitFor({state:'hidden'});
            await press(summary);await picker.waitFor();
            await screen(page,'fit-'+width,{desk:true});
            assert.ok(await visible(commit),'Reclaim fits '+width);
            assert.ok(await visible(picker),'kit selection fits '+width);
            assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth));
        }
    }
    const loose=mode==='loose',grade=loose||vest?40:65;
    if(loose)await pick(40);
    assert.equal((await read(page)).expansion.clock,checked.expansion.clock);
    await press(commit);
    const failure=use.locator('[role=alert]');
    await part('kit-receipt').or(failure).waitFor();
    if(await failure.count())assert.fail(await failure.innerText());
    assert.ok(await active(summary));
    const after=await read(page),receipt=Object.values(after.p23_salvage.receipts).at(-1);
    assert.equal(after.expansion.clock-checked.expansion.clock,1);
    assert.equal(after.character.money,initial.character.money+(vest?5:0));
    assert.equal(after.total_crafting_attempts,initial.total_crafting_attempts+1);
    assert.ok(xp(after)>xp(initial));assert.equal(after.p23_salvage.learned,vest);
    if(vest) {
        assert.deepEqual(keys(after,'Cheap leather pants'),keys(initial,'Cheap leather pants'));
        assert.equal(keys(after,'Prepared survey kit').length,0);
        await press(part('kit-receipt').locator('summary'));
        assert.match(await part('kit-receipt').innerText(),/Survey kit learned/);
    }
    assert.equal(receipt.consumedKey,copy);assert.ok(receipt.toolKey===kit(grade));
    assert.equal(receipt.outputCount,loose?1:2);
    assert.equal(step(receipt.outputKey).parameters.receipt,receipt.id);
    assert.equal(stock(after)[receipt.outputKey].count,receipt.outputCount);
    assert.deepEqual(keys(after,garment),[]);
    assert.deepEqual(keys(after,tool),carried);assert.equal(method(after),method(initial));
    console.log('reclaim',grade,step(kit(grade)).at,receipt.id,receipt.outputCount,'pieces',xp(after),'XP');
    await screen(page,'leather',{desk:true});
    const link=use.locator('[data-known-recipe]');
    if(loose) {
        assert.equal(await link.count(),0);assert.match(await use.innerText(),/You have 1/);
        await controls(page).back.press('Enter');
        return persist(page,after);
    }
    await press(link);
    const recipe=l('#crafting_window .selected_recipe[data-recipe_id=Shoes]');
    const one=recipe.locator('[data-material-craft="1"]');
    await one.waitFor();assert.ok(await active(recipe));
    const detail=l('#crafting_detail');
    assert.ok((await detail.innerText()).includes(leather+' ×2/2'));
    assert.ok((await detail.innerText()).includes('2 from '+garment+' · copy '));
    const expectedXP=Number((await detail.innerText()).match(/Craft 1 · \+([\d.]+) XP/)?.[1]);
    assert.ok(expectedXP>0,'the maker sees the actual gain for one pair');
    assert.match(await detail.innerText(),/Quality:/);
    assert.doesNotMatch(await detail.innerText(),/each role|Select a material/);
    assert.equal(await recipe.locator('.selected_material').getAttribute('data-item_key'),receipt.outputKey);
    assert.match(await l('#crafting_window').innerText(),/Filter:\s*Equipment/);
    assert.equal(stock(await read(page))[receipt.outputKey].count,2);
    await screen(page,'shoes',{desk:true});
    assert.ok(await visible(one));await press(one);
    const made=await read(page),pair=keys(made,shoes)[0];
    assert.ok(pair,'Shoes made');
    assert.equal(keys(made,leather).length,0);assert.equal(stock(made)[pair].count,1);
    assert.equal(step(pair).inputs[0].item_key,receipt.outputKey);
    assert.equal(step(pair).inputs[0].count,2);assert.ok(xp(made)>xp(after));
    assert.equal(Math.round((xp(made)-xp(after))*100)/100,expectedXP);
    console.log('Tinkering XP as shown',expectedXP);
    await screen(page,'made',{desk:true});await press(controls(page).back);
    assert.equal(await link.count(),0,'spent stock is not offered a second time');
    if(mode==='transfer'||vest) {
        const direct=use.locator('[data-inspect-carried]');
        await direct.waitFor();
        assert.ok(await direct.getAttribute('data-inspect-carried')===pair);
        await screen(page,'product',{desk:true});
        assert.ok(await visible(direct));await press(direct);
    } else {
        await press(l('button[data-inventory-kind=equipment]'));
        const carriedShoes=l('#inventory_content_div > [data-character_item*="Cheap leather shoes"]');
        await carriedShoes.waitFor();await press(carriedShoes);
    }
    const card=l('#proto23_item_detail'),equip=card.locator('[data-shell-item-action=equip]');
    await equip.waitFor();
    assert.ok((await card.innerText()).includes('2 pieces from '+garment+' · copy '+JSON.parse(copy).e2_instance.slice(3)+' · quality '+grade+' kit'));
    assert.ok(await visible(equip));
    const agility=()=>l('#agility_slot').textContent();
    const speed=()=>l('#attack_speed_slot').textContent();
    const beforeAgility=Number(await agility());
    console.log('before wear',beforeAgility,await speed());
    await screen(page,'wear',{desk:true});await press(equip);
    const worn=await read(page);
    assert.ok(worn.character.equipment.feet.inventory_key===pair);
    assert.deepEqual(keys(worn,shoes),[]);
    const equippedAgility=await agility();
    assert.equal(equippedAgility,(beforeAgility*(vest?1.1:1.05)).toFixed(1));
    assert.equal(worn.character.equipment.feet.stats.cold_tolerance.flat,0.5);
    assert.ok(await active(card.locator('.shell-item-title')));
    console.log('worn',JSON.parse(pair).quality,await agility(),await speed(),xp(worn),'XP');
    await screen(page,'worn',{desk:true});
    await press(controls(page).back);
    let minutes=0;
    const trip=async destination=>{
        const road=l('[data-nearby-verb="go:'+destination+'"]');
        if(!await road.isVisible())await press(controls(page).ways);
        const quote=await l('[data-inspect-nearby="go:'+destination+'"]').locator('..').innerText();
        const travel=Number(quote.match(/(\d+) min away/)?.[1]);
        assert.ok(travel>0);minutes+=travel;
        assert.ok(await visible(road));await press(road);
    };
    await trip('Wild willow stand');await l('[data-nearby-verb="go:Village"]').waitFor();
    await screen(page,'out',{check:false});await trip('Village');
    await l('[data-village-board=true]').waitFor();
    const returned=await read(page);
    assert.equal(returned.expansion.clock-worn.expansion.clock,minutes);
    console.log('trip',minutes,'quoted minutes');
    assert.deepEqual(checkpoint(returned),checkpoint(worn));
    assert.equal(await agility(),equippedAgility);
    await screen(page,'return');
    await persist(page,returned);
}

try {
    const page=await pageAt(base,await readFile(input,'utf8'));
    try {await run(page);} catch(error) {
        await page.screenshot({path:prefix+'-failure.png'}).catch(()=>{});
        throw error;
    }
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
    console.log('PASS',mode);
} finally {await browser.close();await base.close();}
