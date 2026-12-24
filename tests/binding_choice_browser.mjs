// node tests/binding_choice_browser.mjs BUILD EARNED_VILLAGE_SAVE [SCREENSHOT_PREFIX] [order|tear]
// Use a disposable copy of the B5.9 named save. No inventory or lessons are granted.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serve,launchChrome} from '../scripts/perf/lib.mjs';

const [build,input,prefix,mode]=process.argv.slice(2);
assert.ok(build&&input,'Pass a build and the named Village save');
const host=await serve(build),browser=await launchChrome();
try {await walk();} finally {await browser.close();await host.close();}

async function walk() {
    const page=await browser.newPage({viewport:{width:1920,height:1080}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(save=>{
        if(!localStorage.getItem('save data'))localStorage.setItem('save data',save);
    },await readFile(input,'utf8'));
    await page.goto(host.url+'?test_hooks=1',{timeout:180000});
    await page.waitForFunction(()=>window.simulationTestHooks,null,{timeout:180000});
    const play=page.locator('#loading_screen_play_button');
    if(await play.isVisible())await play.click();
    await page.locator('[data-village-board=true]').waitFor();
    await page.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
    const panel=page.locator('#gear_workshop');
    const part=id=>panel.locator('[data-workshop-section="'+id+'"]');
    const method=part('method-fold'),heading=method.locator(':scope > summary');
    const picker=panel.getByLabel('Raw hide for binding');
    const repeat=method.locator('[data-quoted-action=repeat-fold]');
    const toggle=panel.getByLabel('Focus on Repeat');
    const focus=n=>n.evaluate(b=>b===document.activeElement);
    const seen=n=>n.evaluate(b=>{
        const r=b.getBoundingClientRect();
        return r.height>0&&[r.top+2,r.bottom-2].every(y=>b.contains(document.elementFromPoint(r.left+r.width/2,y)));
    });
    const snap=async name=>{
        await page.mouse.move(3,4);
        await page.waitForTimeout(250);
        const here=page.locator('#current_focus'),ways=here.locator('[data-nearby-verb="go:Wild willow stand"]');
        const quest=page.locator('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
        assert.ok(await seen(quest),name+' shows the active quest');
        assert.ok(await seen(await ways.isVisible()?ways:here.locator('[data-nearby-group=exits]')),name+' keeps Ways out');
        assert.ok(await seen(page.locator('#center_mode_back')),name+' keeps Back');
        assert.ok(await seen(picker),name+' shows the selected hide');
        assert.ok(await seen(repeat),name+' shows Repeat');
        assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth),name+' fits its dock');
        console.log(name,await picker.evaluate(n=>n.selectedOptions[0]?.textContent),(await method.innerText()).replace(/\s+/g,' '));
        const box=await part('binding').boundingBox();
        console.log('binding',name,Math.round(box.y),Math.round(box.height),
            'center scroll',await page.locator('#center_mode_content').evaluate(n=>[n.scrollTop,n.scrollHeight-n.clientHeight]));
        if(prefix)await page.screenshot({path:prefix+'-'+name+'.png'});
    };
    const read=()=>page.evaluate(()=>{
        const state=simulationTestHooks.snapshot(),facts=state.expansion.actors.player.facts;
        const pack=state.inventories.person.main_character;
        const keys=id=>Object.keys(pack).filter(k=>JSON.parse(k).id===id);
        return {time:simulationTestHooks.clock(),hides:keys('Rat pelt'),kits:keys('Portable leatherworking kit'),
            logs:pack['{"id":"Rough wood log"}']?.count||0,pack,practice:facts['mender.practice.fold'],
            saved:facts['mender.method.fold'],last:facts['mender.lastBindingKind']};
    });
    const initial=await read(),original=JSON.parse(initial.saved).key;
    const batch=key=>JSON.parse(key).lineage.history.at(-1).at;
    const hides=(condition,grade)=>initial.hides.filter(k=>{
        const i=JSON.parse(k);return i.completeness===condition&&i.quality===grade;
    });
    const twins=hides('damaged',80),better=hides('damaged',85)[0],scraps=hides('scraps',80)[0],rest=hides('scraps',70)[0];
    assert.ok(twins.length>=2&&better&&scraps&&rest&&initial.logs>=2&&!initial.hides.includes(original),
        'Need the earned 80% method, separate similar hides, better hide, untried scraps and two logs');
    await page.locator('.village-work button[data-review-work=method-fold]').press('Enter');
    await heading.waitFor();
    assert.ok(await focus(heading));
    await page.keyboard.press('Shift+Tab');
    assert.ok(await focus(picker));
    assert.equal(await picker.inputValue(),'','Matching a grade must not choose a hide');
    assert.ok(await repeat.isDisabled());
    await snap('review');
    const matches=await picker.locator('optgroup').first().locator('option').evaluateAll(list=>list.map(n=>[n.value,n.textContent]));
    assert.deepEqual(new Set(matches.map(([key])=>key)),new Set(twins));
    assert.equal(new Set(matches.map(([,text])=>text)).size,twins.length);
    const first=matches[0][0],second=matches[1][0];
    const pick=async key=>{
        await picker.focus();
        await picker.selectOption(key);
        assert.equal(await picker.inputValue(),key);
        assert.ok(await focus(picker));
    };
    // macOS opens the native popup on Down. Native select type-ahead
    // cycles between these two labels even with that popup closed.
    await page.keyboard.press('r');
    assert.equal(await picker.inputValue(),first);
    await snap('first');
    await page.keyboard.press('r');
    assert.equal(await picker.inputValue(),second);
    await snap('second');
    assert.match(await method.innerText(),/quality 40 · unchanged/);
    assert.doesNotMatch(await method.innerText(),/batch \d+/);
    await toggle.press('Space');
    assert.equal(await picker.inputValue(),second);
    await snap('detailed');
    await toggle.press('Space');
    await picker.focus();
    const toRepeat=async()=>{
        assert.ok(await focus(picker));
        await page.keyboard.press('Tab');
        assert.ok(await focus(heading));
        await page.keyboard.press('Tab');
        assert.ok(await focus(repeat));
        assert.ok(await seen(repeat));
        assert.equal(await repeat.getAttribute('aria-describedby'),await method.locator('.binding-choice').getAttribute('id'));
    };
    await toRepeat();
    await page.keyboard.press('Tab');
    const detail=part('batch-fold');
    assert.ok(await focus(detail.locator('summary')));
    await page.keyboard.press('Enter');
    for(const key of [original,second])assert.ok((await detail.innerText()).includes('batch '+batch(key)));
    await snap('provenance');
    await page.keyboard.press('Enter');
    const plan=part('order-fold');
    await page.keyboard.press('Tab');
    assert.ok(await focus(plan.locator('summary')));
    await page.keyboard.press('Enter');
    assert.ok((await plan.innerText()).includes(matches[1][1]));
    assert.match(await plan.innerText(),/Other lots/);
    if(mode==='order'||mode==='tear') {
        const tear=mode==='tear',current=panel.locator('[data-binding-order]');
        const start=plan.getByRole('button',{name:'Start order'});
        const keep=plan.getByLabel('Keep hides'),kits=plan.getByLabel('Kits');
        const openPlan=async()=>{
            if(!await plan.evaluate(n=>n.open))await plan.locator('summary').press('Enter');
        };
        const press=key=>page.keyboard.press(key);
        if(tear) {
            await pick(scraps);
            await openPlan();
            assert.match(await plan.innerText(),/tear ends the order without using a log/);
        } else {
            await kits.fill('0');
            await start.press('Enter');
            assert.ok(await focus(start));
            assert.ok(await seen(plan.getByRole('alert')));
            await kits.fill('2');
            await keep.fill('1');
            await start.press('Enter');
            assert.ok(await focus(current));
            assert.match(await current.innerText(),/reserve reached/i);
            await snap('reserved');
            await press('Tab');await press('Tab');
            assert.ok(await focus(current.getByRole('button',{name:'End order'})));
            await press('Enter');
            assert.ok(await focus(current));
            await openPlan();
            await keep.fill('0');
        }
        await kits.fill(tear?'1':'2');
        await plan.getByLabel('Minutes').fill(tear?'5':'10');
        await snap('plan');
        await start.press('Enter');
        assert.ok(await focus(current));
        const description=key=>picker.locator('option').evaluateAll((opts,k)=>opts.find(o=>o.value===k).textContent,key);
        const label=await description(tear?scraps:second);
        assert.ok((await current.innerText()).includes(label));
        assert.deepEqual((await read()).hides,initial.hides);
        await press('Tab');
        const pause=current.getByRole('button',{name:'Pause'});
        assert.ok(await focus(pause));
        await press('Enter');
        assert.ok(await focus(current.getByRole('button',{name:'Resume'})));
        await press('Enter');
        assert.ok(await focus(pause));
        await snap('working');
        const finish=async(prev,key,num)=>{
            await page.evaluate(()=>advanceTicks(5,{render:true}));
            const after=await read();
            assert.equal(after.time-initial.time,num*5);
            assert.equal(after.logs,initial.logs-(tear?0:num));
            assert.equal(after.practice,initial.practice+(tear?0:num));
            assert.equal(after.saved,initial.saved);
            assert.deepEqual(after.hides,prev.hides.filter(k=>k!==key));
            const made=after.kits.filter(k=>!prev.kits.includes(k));
            assert.equal(made.length,tear?0:1);
            if(!tear)assert.equal(JSON.parse(made[0]).lineage.history.at(-1).inputs[0].item_key,key);
            console.log('order',num,batch(key),after.logs,after.practice,(await current.innerText()).replace(/\s+/g,' '));
            await snap('after'+num);
            return after;
        };
        const next=await finish(initial,tear?scraps:second,1);
        if(tear) {
            assert.ok(await focus(current));
            assert.match(await current.innerText(),/0 of 1 kit.*tore/s);
        } else {
            assert.ok(await focus(pause));
            const refill=twins.filter(k=>k!==second).sort()[0];
            assert.ok((await current.innerText()).includes(await description(refill)));
            assert.ok((await detail.textContent()).includes('batch '+batch(refill)));
            await picker.focus();
            await finish(next,refill,2);
            assert.match(await current.innerText(),/2 of 2 kits.*Order filled/s);
            assert.ok(await focus(picker),'Order completion leaves the player on the picker');
        }
        assert.deepEqual(errors,[]);
        console.log('Verified order controls, spending and '+(tear?'a tear.':'the next lot.'));
        return;
    }
    await plan.getByLabel('Minutes').fill('15');
    await snap('plan');
    await plan.locator('summary').press('Enter');
    const edit=part('edit-fold'),name=edit.getByLabel('Method name');
    await edit.locator('summary').press('Enter');
    await name.fill('Uncommitted name');
    await toggle.press('Space');
    assert.ok(await focus(toggle));
    assert.ok((await repeat.innerText()).includes('batch '+batch(second)));
    assert.equal(await name.inputValue(),'Uncommitted name');
    await toggle.press('Space');
    assert.equal(await name.inputValue(),'Uncommitted name');
    assert.equal(await plan.getByLabel('Minutes').inputValue(),'15');
    assert.equal(await picker.inputValue(),second);
    await name.fill(JSON.parse(initial.saved).name);
    const permission=edit.getByLabel('Allow a substitute I select');
    const update=edit.getByRole('button',{name:'Update method'});
    await permission.uncheck();
    await update.press('Enter');
    assert.ok(await repeat.isDisabled());
    assert.match(await method.innerText(),/Edit method/);
    assert.equal(await picker.inputValue(),second);
    await snap('locked');
    await detail.locator('summary').press('Enter');
    assert.ok((await detail.innerText()).includes('batch '+batch(second)),'Show the selected manual lot even when Repeat is locked');
    await detail.locator('summary').press('Enter');
    await permission.check();
    await update.press('Enter');
    await edit.locator('summary').press('Enter');
    assert.ok(await repeat.isEnabled());
    await pick(better);
    assert.match(await method.innerText(),/quality 45/);
    assert.match(await method.innerText(),/\+5/);
    await snap('upgrade');
    await pick(scraps);
    assert.match(await method.innerText(),/Untested/);
    assert.doesNotMatch(await method.innerText(),/Fiber|kit quality \d/);
    const manual=part('manual');
    await manual.locator(':scope > summary').press('Enter');
    assert.ok(await manual.locator('[data-quoted-action="bind:strip"]').isEnabled());
    await manual.locator(':scope > summary').press('Enter');
    await picker.focus();
    await snap('risk');
    for(const [width,height] of [[1366,768],[1280,800],[1920,1080]]) {
        await page.setViewportSize({width,height});
        await snap('risk-'+width);
        assert.equal(await picker.inputValue(),scraps);
    }
    assert.deepEqual(await read(),initial,'Review, drafts, policy round trip and resize are free');
    const spend=async(key,quality,label)=>{
        const before=await read();
        assert.equal(await picker.inputValue(),key);
        const stamp=await picker.evaluate(n=>n.selectedOptions[0].textContent.match(/\d\d\/\d\d \d\d:\d\d/)[0]);
        await toRepeat();
        await page.keyboard.press('Enter');
        const after=await read(),made=quality==null?0:1;
        assert.equal(after.time-before.time,5);
        assert.equal(after.saved,initial.saved);
        assert.equal(after.logs,before.logs-made);
        assert.equal(after.practice,before.practice+made);
        assert.equal(after.last,made?'kit':'try');
        assert.deepEqual(after.hides,before.hides.filter(k=>k!==key),'Only the chosen lot may disappear');
        const kits=after.kits.filter(k=>!before.kits.includes(k));
        assert.equal(kits.length,made);
        if(made) {
            const kit=JSON.parse(kits[0]);
            assert.equal(kit.quality,quality);
            assert.equal(kit.lineage.history.at(-1).inputs[0].item_key,key,'Kit records the chosen input');
        }
        assert.ok(await focus(picker),'Return to the picker after spending the chosen hide');
        assert.equal(await picker.inputValue(),'');
        assert.ok((await part('binding').innerText()).includes('Hide from '+stamp),'Receipt names the actual hide');
        assert.ok((await detail.textContent()).includes('batch '+batch(key)),'Receipt keeps the spent batch');
        console.log(label,{batch:batch(key),quality,logs:after.logs,kits:after.kits.length,practice:after.practice});
        await snap(label);
    };
    await spend(scraps,null,'torn');
    assert.match(await part('binding').innerText(),/No kit. No log spent/);
    // Older saves identify the lesson but have no batch ID for a tear.
    // Check the real reload path, including the single closed method.
    const afterTear=await read();
    await page.getByRole('button',{name:'Save',exact:true}).click();
    await page.reload({timeout:180000});
    await page.waitForFunction(()=>window.simulationTestHooks,null,{timeout:180000});
    if(await play.isVisible())await play.click();
    await page.locator('[data-village-board=true]').waitFor();
    await page.evaluate(async()=>{simulationTestHooks.pause();await document.fonts.ready;});
    const loaded=await read();
    for(const field of ['hides','kits','last','practice','saved','logs'])
        assert.deepEqual(loaded[field],afterTear[field],field+' survives a reload');
    await page.locator('.village-work button[data-review-work=binding]').press('Enter');
    await part('binding').waitFor();
    assert.match(await part('binding').innerText(),/Last try.*tore/);
    assert.doesNotMatch(await part('binding').innerText(),/Hide from \d/);
    assert.ok(await method.evaluate(n=>n.open),'Review result also opens the sole saved method');
    assert.equal(await picker.inputValue(),'');
    await snap('reload');
    await pick(rest);
    assert.ok(await repeat.isDisabled());
    assert.match(await method.innerText(),/Too little fiber/);
    await snap('learned');
    await pick(second);
    await snap('retry');
    await spend(second,40,'recovered');
    await pick(better);
    await snap('upgrade-again');
    await spend(better,45,'improved');
    await pick(first);
    assert.ok(await repeat.isDisabled());
    assert.match(await method.innerText(),/rough wood log/);
    await snap('no-log');
    assert.deepEqual(errors,[]);
    console.log('Verified the earned method, a lost substitute and both kit inputs.');
}
