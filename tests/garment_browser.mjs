// Called from kit_use_browser.mjs on disposable saves. Start in Village
// after clearing Cave room, with the raw pelts or five to ten separate cuts.
import assert from 'node:assert/strict';
import {materialStamp} from '../src/game_time.js';
import {rollMishap} from '../src/economy_standing.js';

const leather='Piece of wolf rat leather',vest='Cheap leather vest';
const trail='#proto23_item_detail .item-card-trail';
const assertSame=(a,b,label)=>assert.ok(JSON.stringify(a)===JSON.stringify(b),label);
const byGrade=(keys,grade)=>keys.filter(k=>JSON.parse(k).quality===grade);

export async function inspectWornGarment(page,{screen,press,visible}){
    await press(page.locator('.shell-worn-item[data-shell-slot=torso]'));
    const history=page.locator(trail);
    await history.waitFor();
    assert.match(await history.innerText(),/5 cut leather pieces/);
    assert.doesNotMatch(await page.locator('#proto23_item_detail .shell-item-title').innerText(),/batch \d/);
    assert.equal(await page.locator('#proto23_item_detail .item-card-versus').count(),0);
    const summary=history.locator('summary').first();
    assert.ok(await visible(summary),'worn records in reach');
    await press(summary);
    assert.equal(await history.locator('details details').count(),5);
    await screen(page,'history');
}

export async function playGarments(page,{mode,read,keys,step,stock,press,screen,persist,controls,visible,active,xp,checkpoint}){
    const q=s=>page.locator(s),snap=()=>read(page),at=name=>screen(page,name,{desk:true});
    const [width,height,px]=process.argv.slice(6).map(Number);
    if(width){
        await page.setViewportSize({width,height});
        await q('#workspace_navigation select').first().selectOption('customization');
        await press(q('[data-text-size-preset="'+px+'"]'));
        await page.waitForFunction(v=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===v,px);
        if(await controls(page).back.isVisible())await press(controls(page).back);
        await page.waitForTimeout(425);
    }
    const start=await snap();
    assert.equal(start['current location'],'Village');
    assert.equal(start.locations['Cave room'].enemy_groups_killed,25);
    assert.equal(keys(start,vest).length,0);
    assert.equal(keys(start,'Portable leatherworking kit').length,2);
    await screen(page,'return');
    const open=q('[data-nearby-verb=crafting]');
    if(!await open.isVisible())await press(q('[data-board-group=services]'));
    await press(open);
    const tab=name=>q('#crafting_mainpage_buttons [data-crafting_category='+name+']');
    const detail=q('#crafting_detail'),pattern=q('#crafting_window [data-recipe_id=Shirt]:visible');
    if(mode==='pelts'){
        const raw=keys(start,'Rat pelt');
        assert.equal(raw.length,76);
        await tab('butchering').click();
        await q('[data-crafting_category=butchering] [data-recipe_id="'+leather+'"] .recipe_item_name').click();
        const preview=detail.locator('.craft_batch_proposal');
        assert.match(await preview.innerText(),/6 Rat pelt from 6 lots.*70 Rat pelt left/);
        await at('raw');
        await press(detail.locator('[data-craft-amount="5"]'));
        await at('one');
        for(let i=1;i<5;i++){
            const resume=detail.locator('[data-craft-continue]');
            assert.ok(await visible(resume),'continue with the next six');
            await press(resume);
        }
        assert.equal(keys(await snap(),leather).length,5);
        await at('five');
        for(let i=0;i<2;i++)await press(detail.locator('[data-craft-commit]'));
        const done=await snap(),remaining=keys(done,'Rat pelt'),pieces=keys(done,leather);
        assert.equal(remaining.length,34);
        assert.equal(pieces.length,7);
        const used=pieces.flatMap(k=>step(k).inputs.map(i=>i.item_key));
        assertSame([...remaining,...used].sort(),raw,'42 spent and 34 left exactly once across the original 76');
        const jump=detail.locator('[data-craft-related=Shirt]');
        await at('seven');
        await press(jump);
    }else{
        await tab('crafting').click();
        await q('[aria-controls=control_box_crafting]').click();
        await q('#control_box_crafting [data-crafting_subcategory=equipment]').click();
        await q('#control_box_crafting .control-box-close').click();
        await pattern.locator('.recipe_name').click();
    }
    const initial=await snap(),cuts=keys(initial,leather),strong=byGrade(cuts,80),weak=byGrade(cuts,75);
    assert.equal(weak.length,2);
    const choices=pattern.locator('.selectable_material').filter({hasText:vest});
    assert.equal(await choices.count(),2,'one row per grade');
    const first=choices.filter({hasText:'80%'}),other=choices.filter({hasText:'75%'});
    const commit=first.locator('[data-material-craft="1"]');
    assert.ok(await other.locator('[data-material-craft="1"]').isDisabled());
    assert.match(await other.innerText(),/2\/5 available.*need 3 more/);
    await press(first.locator('.recipe_comp_name'));
    await at('pattern');
    if(!await visible(commit))console.log('spend target',await commit.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return [r.toJSON(),...[r.top+2,r.top+r.height/2,r.bottom-2].map(y=>{
            const found=document.elementFromPoint(r.left+r.width/2,y);
            return [found?.tagName,found?.className,found?.textContent.slice(0,40),getComputedStyle(n).pointerEvents];
        })];
    }));
    assert.ok(await visible(commit),'first spend visible');
    assert.ok((await detail.innerText()).includes(strong.length<5?'2 more pieces of 80% leather short':'Use 5 pieces of 80% leather · '+(strong.length-5)+' left'));
    if(strong.length<5){
        assert.equal(strong.length,3);
        assert.ok(await commit.isDisabled());
        assert.match(await first.innerText(),/need 2 more/);
        assertSame(checkpoint(await snap()),checkpoint(initial),'cannot mix lower pieces without consent');
        return;
    }
    const picker=first.locator('[data-cut-lots]');
    await press(picker.locator('summary'));
    const choose=picker.locator('button').nth(3);
    await press(choose);
    const selected=strong[3];
    assert.ok(await active(choose));
    assert.equal(await choose.getAttribute('aria-pressed'),'true');
    assert.ok((await first.getAttribute('data-item_key'))===selected,'exact fourth piece chosen');
    assert.match(await picker.innerText(),/Craft 1 uses #4, #1, #2, #3, #5/);
    assertSame(checkpoint(await snap()),checkpoint(initial),'review changes nothing');
    await at('fourth');
    await press(picker.locator('summary'));
    await at('selected');
    assert.ok(await visible(commit),'chosen grade stays in reach');
    if(mode==='rollback'){
        // Fail the next native write, then try the same pattern again.
        await page.evaluate(()=>{
            const write=Storage.prototype.setItem;
            Storage.prototype.setItem=function(k,v){
                if(k==='save data'){
                    Storage.prototype.setItem=write;
                    window.clothingWriteRefused=true;
                    throw Error('test refusal on the vest');
                }
                return write.call(this,k,v);
            };
        });
        await press(commit);
        await at('refused');
        assert.ok(await page.evaluate(()=>window.clothingWriteRefused));
        assertSame(checkpoint(await snap()),checkpoint(initial),'failed write restores all the cuts and XP');
        assert.equal(await detail.locator('[data-inspect-carried]').count(),0);
    }
    const beforeValue=Number((await detail.innerText()).match(/Craft 1 · \+([\d.]+) XP/)?.[1]);
    assert.ok(beforeValue>0);
    await press(commit);
    const made=await snap(),result=keys(made,vest);
    assert.equal(result.length,1);
    const key=result[0],record=step(key),used=record.inputs.map(i=>i.item_key);
    assert.equal(record.process_id,'tinkering.shirt');
    assertSame(used,[selected,...strong.slice(0,3),strong[4]],'only the reviewed five pieces, in order');
    assertSame(keys(made,leather),cuts.filter(k=>!used.includes(k)),'other cuts keep their identities');
    const retained=state=>Object.keys(stock(state)).filter(k=>![leather,vest].includes(JSON.parse(k).id)).sort().map(k=>[k,stock(state)[k].count]);
    assertSame(retained(made),retained(initial),'all other items retained');
    assert.equal(made.character.money,initial.character.money);
    assert.equal(Math.round((xp(made)-xp(initial))*100)/100,beforeValue);
    const show=detail.locator('[data-inspect-carried]');
    await at('made');
    assert.ok(await show.getAttribute('data-inspect-carried')===key);
    assert.ok(await visible(show)&&await active(show),'new item takes focus in the result');
    assert.doesNotMatch(await detail.innerText(),/That lot is gone/);
    await press(show);
    const equip=q('#proto23_item_detail [data-shell-item-action=equip]');
    await equip.waitFor();
    const history=q(trail),toggle=history.locator('summary').first();
    await at('inspect');
    if(!await visible(equip))console.log('item view',await equip.evaluate(n=>{
        const rows=[];
        for(let e=n;e&&e!==document.body;e=e.parentElement){
            const r=e.getBoundingClientRect(),s=getComputedStyle(e);
            rows.push([e.id||e.className,Math.round(r.top),Math.round(r.bottom),s.overflowY,s.display,s.flex]);
            if(e.id==='center_mode_content')break;
        }
        return rows;
    }));
    assert.ok(await visible(equip),'can equip without scrolling');
    assert.match(await history.innerText(),/5 cut leather pieces/);
    await press(toggle);
    const sections=history.locator('details details');
    assert.equal(await sections.count(),5);
    for(const [i,cut] of used.entries()){
        const piece=sections.nth(i);
        await press(piece.locator('summary'));
        const rows=await piece.locator('p').allTextContents();
        const exact=step(cut).inputs.map(p=>step(p.item_key).at);
        assert.equal(rows.length,6);
        assert.ok((await piece.locator('summary').innerText()).includes('first pelt '+materialStamp(exact[0])));
        assert.ok(exact.every((at,j)=>rows[j].includes(materialStamp(at))));
        if(i===0)await at('harvest');
        await press(piece.locator('summary'));
    }
    await press(toggle);
    await press(equip);
    const worn=await snap();
    assert.ok(worn.character.equipment.torso.inventory_key===key);
    assert.equal(worn.character.equipment.torso.defense_value,1);
    assert.equal(keys(worn,vest).length,0);
    await at('worn');
    console.log('vest',JSON.parse(key).quality,'XP',beforeValue,'pieces',used.length,'bag',keys(worn,leather).length,'key length',key.length);
    for(let i=0;i<3&&await controls(page).back.isVisible();i++)await press(controls(page).back);
    const {ways,exit}=controls(page);
    if(!await exit.isVisible())await press(ways);
    const checkTravel=(before,after)=>{
        const prior=before.economy_standing.causes;
        const hits=after.economy_standing.causes.filter(c=>c.source==='road mishap'&&!prior.some(p=>p.since===c.since&&p.region===c.region&&p.source===c.source));
        let money=before.character.money;
        for(const c of hits){
            const roll=rollMishap({region:c.region,now:c.since,purse:money});
            assert.equal(c.detail,roll.loss+' coins lost');
            console.log('road mishap',c.region,c.since,money,'minus',roll.loss);
            money-=roll.loss;
        }
        assertSame(checkpoint(after),{...checkpoint(before),money},'travel preserves the exact bag, method and garment and charges only recorded road losses');
    };
    // Revisit the ordinary departure minute that resulted in a road loss.
    // Advance the clock only. Both travel legs and losses run through play.
    if(mode==='pelts'){
        const {day,hour,minute}=worn['current time'];
        if(day===3&&hour===18&&minute<57)await page.evaluate(n=>advanceTicks(n,{render:true}),57-minute);
        assertSame(checkpoint(await snap()),checkpoint(worn),'waiting does not spend anything');
    }
    await press(exit);
    const road=q('[data-nearby-verb="go:Village"]');
    await road.waitFor();
    const away=await snap();
    checkTravel(worn,away);
    await screen(page,'away',{check:false});
    await press(road);
    await q('[data-village-board=true]').waitFor();
    const home=await snap();
    checkTravel(away,home);
    await screen(page,'home');
    await persist(page,home);
}
