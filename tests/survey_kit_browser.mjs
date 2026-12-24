// Called by tidemark_browser.mjs with survey-* and a disposable earned save.
// The vest, tools, wood, prior lessons and every skill come from that life.
import assert from 'node:assert/strict';

const stock=s=>s.inventories.person.main_character;
const keys=(s,id)=>Object.keys(stock(s)).filter(k=>JSON.parse(k).id===id);
const receipt=s=>Object.values(s.p23_salvage.receipts).at(-1);
export function surveyAccount(s,digest) {
    const e=s.expansion,skills=s.levels.person.main_character.skill_xp;
    return {receipts:digest(s.p23_salvage||{}),crafting:skills.Crafting,attempts:s.total_crafting_attempts,
        climbing:skills.Climbing,perception:skills.Perception,standing:s.character.reputation.Village,
        anchor:!!e.campaign.facts.anchor,surveyed:e.actors.player.facts.surveyed,
        crossing:e.worlds['base.frontier'].facts.crossing,guide:e.worlds['base.frontier'].facts['guide.condition'],
        pending:digest(e.pending),opportunities:digest(e.opportunities),
        history:digest(e.history.filter(h=>h.actionId.startsWith('frontier.')))};
}

export async function playSurvey({mode,game,q,nav,press,snap,check,frame,transfer,review,way,run,action,hit,width,height,size}){
    await game.page.setViewportSize({width:+width,height:+height});
    if(+size!==17){
        await nav('customization');
        await press(q('[data-text-size-preset="'+size+'"]'));
        await game.page.waitForFunction(px=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===px,+size);
        if(await q('#center_mode_back').isVisible())await press(q('#center_mode_back'));
    }
    const tap=async b=>{await press(b);await game.page.waitForTimeout(275);};
    const kit=id=>q('[data-quoted-action="kit-'+id+'"]'),route=id=>q('[data-expedition-action="frontier.'+id+'"]');
    let bench,use,tool,panel,cancel,back,work,exits,quest;
    function controls(){
        bench=q('[data-nearby-verb="gear-workshop"]');use=q('[data-workshop-section=kit-use]');
        tool=q('[data-binding-field=kit-tool]');panel=q('#expedition_panel');
        cancel=panel.locator(':scope>div>button');back=q('#center_mode_back');work=q('[data-status-slot=work]');
        exits=q('[data-village-board=true] [data-nearby-group=exits]');
        quest=q('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
    }
    controls();
    const roundTrip=async name=>{await transfer(name);controls();};
    const around=async()=>({exits:await exits.isVisible()?exits:q('[data-nearby-verb="go:Wild willow stand"]'),quest});
    const rightHere=async(name,buttons={},save=false)=>frame(name,{...await around(),...buttons},save);
    const same=(a,b,fields)=>{for(const k of fields)assert.deepEqual(a[k],b[k],k);};
    const choose=async quality=>{
        const k=keys(await snap(),'Portable leatherworking kit').find(k=>JSON.parse(k).quality===quality);
        assert.ok(k);await tool.selectOption(k);await game.page.waitForTimeout(275);
        return k;
    };
    const openBench=async()=>{
        if(!await bench.isVisible())await tap(q('[data-board-group=services]'));
        await tap(bench);
        if(!await use.evaluate(e=>e.open))await tap(use.locator(':scope>summary'));
    };
    async function checkOrder(active){
        const order=await panel.evaluate(el=>[...el.closest('.notebook_view').children].map(slot=>slot.dataset.notebookPanel));
        const index=order.indexOf('expedition_panel');
        if(active)assert.equal(index,0,'Routes first when requested from work or the bench');
        else assert.deepEqual(order.slice(index-1,index+2),['village_panel','expedition_panel','field_panel'],
            'Back must restore the normal Notebook order even with the clock paused');
    }
    async function openCrossing(){
        const before=await check();
        await tap(kit('crossing'));
        await checkOrder(true);
        assert.ok(await panel.locator(':scope>summary').evaluate(e=>e===document.activeElement));
        assert.deepEqual(await check(),before,'a review cannot spend or age the character');
        assert.doesNotMatch(await panel.innerText(),/Trade with /);
    }
    const start=await rightHere('arrival');
    assert.equal(start.place,'Village');
    if(['survey-make','survey-books','survey-short','survey-fit'].includes(mode)){
        await openBench();
        assert.equal(start.kits,0);
        assert.match(await kit('crossing').innerText(),/kit price 8W/);
        await rightHere('lesson',{review:kit('crossing'),shoes:kit('shoes')});
        const sound=await choose(65);
        await tap(kit('inspect'));
        const inspected=await snap(),copy=keys(inspected,'Leather vest');
        assert.equal(copy.length,1);
        assert.ok(JSON.parse(copy[0]).e2_instance);
        const old=receipt(inspected);
        assert.equal(old.recipe,'p23.salvage.vest');
        assert.ok(stock(inspected)[old.outputKey]);
        const base=await rightHere('leather',{compare:kit('compare'),reclaim:kit('reclaim')});
        same(start,base,['clock','money','logs','kits','survey','named','clothes']);
        assert.match(await use.innerText(),/3 × Piece of wolf leather/);
        await tap(kit('compare'));
        assert.ok(await kit('compare').evaluate(e=>e===document.activeElement));
        assert.equal(await kit('reclaim').count(),0);
        if(mode==='survey-short'){
            assert.equal(start.logs,0);assert.equal(await kit('survey').count(),0);
            assert.match(await use.innerText(),/Bring one rough wood log/);
            await rightHere('short',{reclaim:kit('compare'),options:kit('crossing')});
            await tap(kit('compare'));
            assert.deepEqual(await check(),base);
            return;
        }
        assert.equal(start.logs,1);
        assert.match(await use.innerText(),/Spend 1 Leather vest \+ 1 rough wood log/);
        assert.match(await kit('crossing').innerText(),/Review shop · survey kit 8W/);
        assert.match(await kit('compare').innerText(),/3 leather.*5W/);
        await rightHere('survey',{make:kit('survey'),compare:kit('compare'),shop:kit('crossing')});
        await choose(40);
        assert.match(await kit('compare').innerText(),/2 leather/);
        assert.match(await use.innerText(),/Get 1 × Prepared survey kit/);
        await rightHere('loose',{compare:kit('compare'),make:kit('survey')});
        await choose(65);
        assert.deepEqual(await check(),base);
        if(mode==='survey-books'){
            await tap(back);
            await tap(q('button:visible').filter({hasText:/Books, earned rest and leatherwork/}).first());
            const b=q('#p23_reading_salvage_panel button').filter({hasText:/Make survey kit.*quality 65/});
            assert.match(await b.innerText(),/1 rough wood log/);
            assert.deepEqual(await check(),base);
            await frame('books');await tap(b);
        }else await tap(kit('survey'));
        const now=await snap(),made=await rightHere('made',mode==='survey-books'?{}:{review:kit('crossing'),shoes:kit('shoes')},true);
        assert.deepEqual([made.money,made.kits,made.logs,made.clock],[base.money,1,0,base.clock+1]);
        same(made,base,['named','clothes']);
        assert.equal(made.survey.attempts,base.survey.attempts+1);assert.ok(made.survey.crafting>base.survey.crafting);
        assert.equal(stock(now)[copy[0]],undefined);
        assert.equal(receipt(now).consumedKey,copy[0]);assert.equal(receipt(now).toolKey,sound);
        assert.equal(receipt(now).recipe,'p23.salvage.survey_kit');
        assert.equal(receipt(now).bounty,0);
        assert.equal(stock(now)[old.outputKey].count,stock(inspected)[old.outputKey].count);
        assert.deepEqual(keys(now,'Portable leatherworking kit').sort(),keys(inspected,'Portable leatherworking kit').sort());
        assert.deepEqual(now.p23_salvage.receipts[old.id],old);
        if(mode==='survey-books')return;
        await tap(q('[data-workshop-section=kit-receipt]>summary'));
        await tap(q('[data-workshop-section=kit-prior-receipt]>summary'));
        await frame('history');
        await tap(q('[data-workshop-section=kit-receipt]>summary'));
        await openCrossing();
        await rightHere('crossing',{inspect:route('inspect'),back});
        if(mode==='survey-fit')return;
        await tap(back);
        await rightHere('back',{review:kit('crossing')});
        assert.deepEqual(await check(),made);
        await roundTrip('made');
        return;
    }
    if(['survey-cross','survey-cancel','survey-supply','survey-laptop','survey-late'].includes(mode)){
        const bought=mode==='survey-supply';
        assert.equal(start.kits,bought?0:1);
        await openBench();
        if(bought){
            await choose(65);
            await tap(kit('inspect'));
            await tap(kit('compare'));
            assert.match(await kit('crossing').innerText(),/Review shop · survey kit 8W/);
        }
        await rightHere('review',{crossing:kit('crossing')});
        await openCrossing();
        const offer=await rightHere('route',{inspect:route('inspect'),back,...bought?{buy:route('kit')}:{}});
        if(bought){
            same(offer,start,['logs','money','named','clothes','clock','survey']);
            await tap(route('kit'));
            const filled=await rightHere('supplied',{inspect:route('inspect')},true);
            assert.equal(filled.money,start.money-8);
            assert.equal(filled.kits,1);
            same(filled,offer,['logs','named','clothes','cargo','clock']);
            assert.equal(filled.survey.receipts,start.survey.receipts);
            assert.ok(await route('kit').isDisabled());
            await tap(back);
            await checkOrder(false);
            await rightHere('keep',{review:kit('crossing')});
            assert.match(await kit('crossing').innerText(),/1 survey kit carried/);
            await roundTrip('paid');
            return;
        }
        await tap(route('inspect'));
        await rightHere('looking',{work});
        assert.equal((await check()).kits,1);
        assert.ok(await panel.locator('.expedition_state').evaluate(e=>e===document.activeElement));
        await game.step(3);
        const odds=q('[id="route-preview-frontier.secure"]');
        const mapped=await rightHere('anchors',{repair:route('secure'),odds});
        assert.deepEqual([mapped.clock,mapped.kits,mapped.survey.anchor,mapped.survey.perception],
            [start.clock+3,1,true,start.survey.perception+12]);
        assert.match(await panel.innerText(),/Spend 1 kit now, even if you cancel/);
        assert.match(await odds.innerText(),/8 min.*Guide ready \+16W \(95%\).*Guide tired \+10W \(5%\)/);
        await tap(route('secure'));
        await game.step(2);
        const committed=await rightHere('pending',{work,cancel},true);
        const hold=async()=>{
            assert.match(await work.innerText(),/Secure and survey the crossing: 6 min remaining/);
            assert.doesNotMatch(await work.innerText(),/Route secured|guide ready|needs rest/);
            assert.match(await cancel.innerText(),/lose the kit/);
        };
        await hold();
        assert.deepEqual([committed.kits,committed.survey.crossing,committed.survey.climbing,committed.money],
            [0,undefined,start.survey.climbing,start.money]);
        if(mode==='survey-laptop'){
            await tap(back);await checkOrder(false);
            await tap(work);await checkOrder(true);await hold();
            await rightHere('direct',{cancel});
            return;
        }
        if(mode==='survey-cross'||mode==='survey-cancel'){
            await roundTrip('pending');
            await tap(work);
            await checkOrder(true);
            await rightHere('found',{cancel});
            await hold();
        }
        const quit=mode==='survey-cancel';
        if(quit){
            await tap(cancel);
            const stopped=await rightHere('stopped',{pack:route('pack'),buy:route('kit')},true);
            same(stopped,start,['cargo','money','named','clothes']);
            assert.deepEqual([stopped.kits,stopped.survey.anchor,stopped.survey.surveyed,stopped.survey.climbing],
                [0,true,false,start.survey.climbing]);
            assert.ok(await route('secure').isDisabled());
            assert.match(await panel.innerText(),/spent inputs forfeited/);
            await tap(route('pack'));
            const packing=await rightHere('packing',{cancel});
            assert.equal(packing.money,start.money-6);
            assert.match(await cancel.innerText(),/lose the fee/);
            await game.step(4);
            const packed=await rightHere('packed',{repair:route('secure'),odds:q('[id="route-preview-frontier.secure"]')});
            assert.equal(packed.kits,1);
            assert.equal(packed.survey.climbing,start.survey.climbing+4);
            await tap(route('secure'));await game.step(2);
            assert.equal((await check()).kits,0);
        }
        await game.step(6);
        const repaired=await rightHere('repaired',{},true);
        assert.equal(repaired.survey.crossing,'repaired');assert.equal(repaired.survey.surveyed,true);
        assert.equal(repaired.kits,0);
        assert.equal(repaired.survey.climbing,start.survey.climbing+(quit?64:60));
        assert.equal(repaired.money,start.money-(quit?6:0)+(repaired.survey.guide==='ready'?16:10));
        assert.ok(await route('secure').isDisabled());
        assert.match(await panel.innerText(),/Next departure in 12 min/);
        if(mode==='survey-late'){
            await game.step(133);
            const late=await rightHere('missed');
            assert.match(await panel.innerText(),/Departure missed/);
            assert.ok(await route('depart').isDisabled());
            same(late,repaired,['money','cargo','named','clothes']);
            assert.equal(late.survey.standing,start.survey.standing);
            return;
        }
        await game.step(12);
        await rightHere('available',{depart:route('depart')});
        assert.match(await panel.innerText(),/Departure available for 120 min/);
        await tap(route('depart'));
        const due=(await snap()).expansion.pending.find(j=>j.actionId==='frontier.depart').due;
        await game.step(due-(await check()).clock);
        const home=await rightHere('paid',{},true);
        assert.equal(home.survey.standing,start.survey.standing+1);
        assert.equal(home.money,repaired.money+18);
        assert.equal(home.survey.receipts,start.survey.receipts);
        same(home,start,['cargo','named','clothes','logs']);
        assert.equal(home.kits,0);
        assert.ok(await route('depart').isDisabled());
        await roundTrip('home');
        await openBench();
        assert.match(await kit('crossing').innerText(),/Survey complete/);
        await rightHere('retained',{shoes:kit('shoes'),route:kit('crossing')});
        await openCrossing();
        await rightHere('revisit');
        assert.match(await panel.innerText(),/Departure joined/);
        assert.ok(await route('secure').isDisabled());
        assert.ok(await route('depart').isDisabled());
        assert.deepEqual(await check(),home);
        return;
    }
    if(mode==='survey-harbor'){
        assert.equal(start.kits,1);
        assert.equal(start.visits,0);
        const sameLife=to=>{
            same(to,start,['body','life','named','cargo','clothes','logs']);
            assert.equal(to.survey.receipts,start.survey.receipts);
            assert.equal(to.loan,0);
            assert.equal(to.survey.surveyed,false);
        };
        const controlsFor=(...ids)=>Object.fromEntries(ids.map(id=>[id,action(id)]));
        await review();
        await frame('chart',controlsFor('chart'));
        await run('chart');
        await frame('read',controlsFor('open'));
        await run('open');
        await frame('fare',controlsFor('enter'));
        await run('enter');
        const dock=await frame('harbor',{home:way('home'),...controlsFor('meet')});
        sameLife(dock);
        assert.deepEqual([dock.money,dock.kits,dock.nessa,dock.venn],[start.money-1,1,1,3]);
        await run('meet');
        await frame('keeper',controlsFor('inspect_floats','accept'));
        assert.ok(!await action('borrow_kit').isVisible(),'borrowing stays under supplies when you have a kit');
        assert.ok(await action('inspect_floats').isEnabled());
        await run('inspect_floats');await game.step(2);
        const seen=await frame('floats',controlsFor('accept'));
        assert.ok(seen.known.includes('tidemark.floats'));
        assert.equal(seen.kits,1);assert.equal(seen.loan,0);
        await run('accept');
        await frame('offer',controlsFor('lesson','balance'));
        await run('lesson');await game.step(3);
        const lesson=await frame('learned',controlsFor('balance','return'),true);
        assert.ok(lesson.learned);
        assert.deepEqual([lesson.money,lesson.kits,lesson.nessa],[start.money-3,1,1]);
        await run('balance');await game.step(1);
        const held=await frame('held',controlsFor('cancel'),true);
        assert.equal(held.kits,0);assert.equal(held.uses,1);
        assert.deepEqual(held.jobs,[['tidemark.balance',1]]);
        await roundTrip('held');
        await tap(work);await frame('found',controlsFor('cancel'));
        await run('cancel');
        const refunded=await frame('refunded',controlsFor('balance'));
        assert.deepEqual([refunded.kits,refunded.uses,refunded.facts['tidemark.repaired']],[1,1,false]);
        assert.equal(await action('collect').count(),0);
        await run('balance');await game.step(2);
        const due=await frame('due',controlsFor('collect'),true);
        assert.deepEqual([due.kits,due.uses,due.facts['tidemark.route']],[0,2,'counterweight']);
        sameLife(due);
        await run('collect');
        const paid=await frame('wages',controlsFor('return'));
        assert.deepEqual([paid.kits,paid.venn,paid.nessa],[1,dock.venn-1,dock.nessa]);
        assert.equal(await action('collect').count(),0);
        await game.step(9-paid.elapsed);
        await frame('tide',controlsFor('return'));
        assert.match(await q('[data-harbor-desk]').innerText(),/High tide.*stay open/);
        await run('return');
        const home=await rightHere('home',controlsFor('enter'),true);
        sameLife(home);
        assert.equal(home.place,'Village');
        assert.deepEqual([home.kits,home.uses,home.money],[1,2,start.money-3]);
        await roundTrip('wages');
        await openBench();
        await rightHere('wage-kit',{crossing:kit('crossing')});
        await openCrossing();
        await rightHere('next',{inspect:route('inspect')},true);
        assert.deepEqual(await check(),home);
        return;
    }
    throw Error('Unknown mode '+mode);
}
