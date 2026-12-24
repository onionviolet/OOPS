// Run via tidemark_browser.mjs with shelf-line, shelf-sap, shelf-local,
// shelf-break, shelf-order, shelf-seal, shelf-recover, shelf-study or
// shelf-fit. Only real saves on isolated origins.
import assert from 'node:assert/strict';
import {FEATURE_OBJECT_KEYS as K,FEATURE_OBJECT_IDS as I} from '../src/feature_expansion_objects.js';

export function shelfAccount(s,digest){
    const e=s.expansion,sim=e.simulation,actor=e.actors.player,eda=e.actors[I.miri];
    const bag=s.inventories.person.main_character,goods=sim?.owners?.[I.miri]||{},done=actor.completed;
    const stock=key=>bag[K[key]]?.count||0;
    const other=Object.fromEntries(Object.entries(bag).filter(([k])=>!Object.values(K).includes(k)));
    return {introduced:!!actor.facts['feature_objects.introduced'],inspected:!!actor.facts['feature_objects.jointInspected'],
        other:digest(other),joint:e.worlds[I.world]?.facts['feature_objects.joint'],seen:actor.facts['feature_objects.lastSeenJoint'],
        wood:stock('sound'),wet:stock('wet'),sap:stock('sap'),matched:stock('matched'),loan:sim?.custody?.[I.loan]?.count||0,
        line:done['feature_objects.install_line']||0,ordinary:done['feature_objects.install_brace']||0,
        batches:['shade','braced','shelf'].reduce((n,route)=>n+(done['feature_objects.dry_'+route]||0),0),
        rewards:done['feature_objects.collect_drying_sap']||0,delivered:done['feature_objects.deliver_kits']||0,
        eda:{money:eda?.resources.coins,orders:eda?.resources.kitOrders,kits:goods[K.kit]||0,
            wood:goods[K.sound]||0,matched:goods[K.matched]||0,sap:goods[K.sap]||0,goods:digest(goods)}};
}
const materials=r=>[r.money,r.logs,r.kits,r.shelf.wood,r.shelf.wet,r.shelf.sap];
const intact=(after,before)=>{
    for(const key of ['life','body','named','clothes','learned','uses','instance','nessa','venn'])assert.deepEqual(after[key],before[key],key);
    assert.equal(after.shelf.other,before.shelf.other,'all other inventory keys, quantities and nested lot history');
};
export async function playShelf({mode,game,q,nav,press,check,frame,transfer,review,way,run,action,hit,width,height,size}){
    const start=await check(),shelf=()=>q('[data-drying-shelf]'),head=()=>q('[data-fitting] > summary');
    const button=id=>q('[data-shelf-action="'+id+'"]'),doWork=id=>press(button(id));
    const buttons=(...list)=>Object.fromEntries(list.map(id=>[id,button(id)]));
    const jump=()=>q('[data-visit-shelf]'),step=n=>game.step(n);
    const trip=mode!=='shelf-local';
    async function find(first=false){
        const saved=await check();
        if(trip){
            await review();
            if(first)await frame('return',{shelf:jump(),passage:action('enter')});
            await press(jump());
            assert.ok(await head().evaluate(n=>n===document.activeElement));
            assert.equal(await q('[data-tidemark]').evaluate(n=>n.open),false);
        }else{
            await nav('notebook');
            const here=q('#notebook_tab_here');
            if(await here.getAttribute('aria-selected')!=='true')await press(here);
            const all=q('#feature_expansion_panel');
            if(!await all.evaluate(n=>n.open))await press(all.locator(':scope > summary'));
            if(!await shelf().isVisible())await press(head());
        }
        await shelf().waitFor({state:'visible'});
        assert.deepEqual(await check(),saved,'review spends nothing');
    }
    async function meet(){
        assert.equal(start.shelf.introduced,false);
        await find(true);
        await frame('meet',buttons('meet'));
        await game.page.keyboard.press('Tab');
        assert.ok(await button('meet').evaluate(n=>n===document.activeElement));
        await game.page.keyboard.press('Enter');
        const met=await frame('leak',buttons('inspect'));
        assert.equal(met.money,start.money);
        assert.deepEqual([met.shelf.joint,met.shelf.eda.wood,met.shelf.eda.sap],['leaking',2,2]);
        assert.equal(await button('install_line').count(),0);
        await doWork('inspect');
        await frame('inspecting',buttons('cancel'));
        await step(2);
        const choice=await frame('choice',buttons('buy_sound','install_brace','borrow',...trip?['install_line']:[]),true);
        assert.equal(choice.shelf.inspected,true);
        assert.equal(await button('install_line').count(),trip?1:0);
        assert.ok(await button('install_brace').isDisabled());
        if(trip)assert.ok(await button('install_line').isDisabled());
        assert.equal(choice.shelf.wood,0);
        assert.equal(choice.clock,start.clock+2);
        const full=q('[data-fitting-list] > summary');
        await press(full);
        await q('[data-fitting-list] [data-action-legibility-key="action:feature_objects.install_brace"]').waitFor({state:'visible'});
        assert.deepEqual(await check(),choice);
        await press(full);
        assert.deepEqual(await check(),choice);
    }
    async function reserve(id,duration,shot){
        const before=await check();
        await doWork(id);
        const work=await frame(shot,buttons('cancel'));
        assert.deepEqual(work.jobs,[['feature_objects.'+id,duration]]);
        assert.ok(await head().evaluate(n=>n===document.activeElement),'focus is on the shelf heading');
        return {work,before};
    }
    async function prepare(){
        const before=await check();
        await doWork('borrow');
        const loan=await frame('borrowed',buttons('return_sharp','cut_sharp_loan'));
        assert.deepEqual([loan.shelf.loan,loan.money],[1,before.money-2]);
        await doWork('cut_sharp_loan');
        await step(4);
        await doWork('return_dull');
        const wet=await frame('wet',buttons('dry_shade',...before.shelf.joint==='braced'?['dry_braced']:[]),true);
        assert.deepEqual([wet.shelf.loan,wet.shelf.wet,wet.logs,wet.money],[0,2,before.logs-1,before.money]);
    }
    async function dry(early){
        const id=early?'dry_braced':'dry_shade',duration=early?4:6;
        for(let i=0;i<2;i++){
            const {before,work}=await reserve(id,duration,'drying-'+i);
            assert.equal(work.shelf.wet,before.shelf.wet-1);
            assert.equal(work.shelf.wood,before.shelf.wood);
            assert.equal(work.spent-before.spent,early?1:2);
            await step(duration);
            const after=await frame('dried-'+i,buttons(i?'collect_drying_sap':id));
            assert.equal(after.shelf.wood,before.shelf.wood+1);
            assert.equal(await button('collect_drying_sap').count(),i);
        }
        await doWork('collect_drying_sap');
        const collected=await frame('sap',early?buttons('borrow'):buttons('install_brace',...trip?['install_line']:[]),true);
        assert.deepEqual([collected.shelf.wood,collected.shelf.wet,collected.shelf.sap,collected.shelf.eda.sap,collected.shelf.rewards],[2,0,1,1,1]);
        assert.equal(await button('collect_drying_sap').count(),0);
    }
    async function install(early){
        const {work,before}=await reserve(early?'install_line':'install_brace',5,'held');
        assert.equal(work.shelf.wood,before.shelf.wood-1);
        assert.equal(work.shelf.sap,before.shelf.sap-(early?0:1));
        assert.equal(work.kits,before.kits-(early?1:0));
        assert.equal(work.spent-before.spent,2);
        assert.equal(work.shelf.joint,'leaking');
        await step(5);
        const done=await frame('braced',buttons('revisit','borrow'));
        assert.deepEqual([done.shelf.joint,done.shelf.line,done.shelf.ordinary],['braced',early?1:0,early?0:1]);
        assert.equal(await button('install_line').count(),0);
        assert.deepEqual(materials(done),materials(work));
        intact(done,start);
    }
    async function returnToShelf(label,phase='braced',prior=start){
        await transfer(label);
        await find();
        const saved=await frame('reloaded',buttons('revisit'));
        if(trip){
            await review();
            await run('enter');
            const away=await frame('harbor',{exit:action('return')});
            assert.equal(away.instance,start.instance);
            assert.equal(away.elapsed,prior.elapsed);
            assert.equal(await action('collect').count(),0);
            assert.equal(away.shelf.joint,phase);
            assert.equal(await q('[data-drying-shelf]').count(),0);
            assert.deepEqual(materials(away),materials(saved));
            await run('return');
            await press(jump());
        }
        await doWork('revisit');
        const seen=await frame('retained',buttons('revisit'),true);
        assert.equal(seen.shelf.seen,phase);
        assert.equal(seen.shelf.joint,phase);
        assert.deepEqual(seen.shelf.eda,saved.shelf.eda);
        assert.deepEqual(materials(seen),materials(saved));
        intact(seen,prior);
    }
    async function interrupt(which,length,label){
        const {before}=await reserve(which,length,'original');
        await step(length-1);
        await transfer(label);
        await press(q('[data-status-slot=work]'));
        const one=await frame('last-minute',buttons('cancel'));
        assert.deepEqual(one.jobs,[['feature_objects.'+which,1]]);
        assert.match(await shelf().innerText(),which==='install_line'?/1 sound stave and 1 survey kit held/:/2 kits set aside/);
        await game.page.keyboard.press('Tab');
        assert.ok(await button('cancel').evaluate(n=>n===document.activeElement));
        await game.page.keyboard.press('Enter');
        const after=await frame('cancelled',buttons(which));
        assert.deepEqual(after.jobs,[]);
        assert.deepEqual(materials(after),materials(before));
        assert.deepEqual(after.shelf,before.shelf);
        assert.equal(after.clock,before.clock+length-1);
        return after;
    }
    async function sample(){
        const {before}=await reserve('observe_alignment',2,'watch');
        await step(2);
        const now=await frame('sample',buttons('buy_matched'));
        assert.deepEqual([now.shelf.eda.wood,now.shelf.eda.matched,now.shelf.matched],
            [before.shelf.eda.wood-1,1,0]);
        assert.deepEqual(materials(now),materials(before));
        assert.equal(await button('observe_alignment').count(),0);
    }
    async function seal(){
        const before=await check();
        await doWork('buy_matched');
        const part=await frame('insert',buttons('install_seal'));
        assert.deepEqual([part.money,part.shelf.eda.money,part.shelf.eda.matched,part.shelf.matched],
            [before.money-4,before.shelf.eda.money+4,0,1]);
        const {work}=await reserve('install_seal',3,'sealing');
        assert.deepEqual([work.shelf.sap,work.shelf.matched,work.shelf.joint,work.spent-part.spent],[part.shelf.sap-1,0,'braced',1]);
        await step(3);
        const done=await frame('sealed',buttons('revisit'),true);
        assert.equal(done.shelf.joint,'sealed');
        assert.deepEqual(materials(done),materials(work));
        assert.equal(await button('install_seal').count(),0);
        intact(done,start);
    }
    async function useGuide(){
        const before=await check();
        await doWork('borrow_fine');
        const hold=await frame('guided',buttons('cut_fine_loan','return_fine'));
        assert.deepEqual([hold.money,hold.shelf.sap,hold.shelf.loan],[before.money-2,before.shelf.sap-1,1]);
        await doWork('cut_fine_loan');
        await step(4);
        await doWork('return_fineDull');
        const wet=await frame('prepared',buttons(before.shelf.joint==='sealed'?'dry_shelf':'dry_braced'));
        assert.deepEqual([wet.money,wet.shelf.loan,wet.logs,wet.shelf.wet],[before.money,0,before.logs-1,2]);
    }
    async function twoStaves(id,length,tag){
        const before=await check();
        for(let i=0;i<2;i++){
            const {work,before:now}=await reserve(id,length,tag+'-'+i);
            assert.equal(work.spent-now.spent,1);
            await step(length);
        }
        const done=await frame(tag+'-result',buttons('collect_drying_sap'));
        assert.deepEqual([done.shelf.wet,done.shelf.wood,done.clock],[0,before.shelf.wood+2,before.clock+length*2]);
    }
    async function secondClaim(){
        assert.ok(await button('collect_drying_sap').isEnabled());
        await doWork('collect_drying_sap');
        const earned=await frame('second',buttons('revisit'));
        assert.deepEqual([earned.shelf.eda.sap,earned.shelf.sap,earned.shelf.rewards],[0,1,2]);
    }
    if(mode==='shelf-line'||mode==='shelf-sap'||mode==='shelf-local'){
        const early=mode==='shelf-line';
        assert.deepEqual([start.logs,start.kits,start.learned],[2,trip?1:0,trip]);
        await frame('home',{...trip?{visit:way('visit')}:{}});
        await meet();
        if(early){
            await doWork('buy_sound');
            const paid=await frame('paid',buttons('install_brace','install_line'));
            assert.deepEqual([paid.shelf.eda.wood,paid.shelf.wood,paid.money],[1,1,start.money-2]);
            assert.equal(await button('install_line').isDisabled(),false);
            assert.equal(await button('install_brace').isDisabled(),true);
            await install(true);
        }
        await prepare();
        await dry(early);
        if(!early)await install(false);
        await doWork('revisit');
        const settled=await frame('settled',buttons('revisit'),true);
        assert.deepEqual(materials(settled),[start.money-(early?2:0),1,trip&&!early?1:0,early?2:1,0,early?1:0]);
        assert.equal(settled.clock-start.clock,early?19:23);
        assert.equal(settled.shelf.seen,'braced');
        if(!trip)assert.deepEqual([settled.visits,settled.known.length],[0,0]);
        await returnToShelf('result');
    }else if(mode==='shelf-break'){
        await find();
        await frame('both',buttons('install_line','install_brace'));
        await interrupt('install_line',5,'reservation');
        await install(false);
        await returnToShelf('changed');
    }else if(mode==='shelf-study'){
        // Nessa can teach before a visit to the floats. Reaching home with
        // the lesson and a kit must not substitute for that observation.
        assert.equal(start.learned,false);
        await review(true);
        await frame('keeper',{lesson:action('lesson')});
        await run('lesson');
        await step(3);
        await run('accept');
        await run('timber');
        await step(6);
        await run('collect');
        await run('return');
        await frame('unseen',{shelf:jump()});
        await press(jump());
        await doWork('meet');
        await doWork('inspect');
        await step(2);
        await doWork('buy_sound');
        const blocked=await frame('missing',buttons('install_line'));
        assert.ok(await button('install_line').isDisabled());
        assert.match(await shelf().innerText(),/Inspect the floats at Tidemark/);
        assert.deepEqual([blocked.kits,blocked.shelf.wood,blocked.uses],[1,1,0]);
        await review();
        await run('enter');
        await frame('look',{inspect:action('inspect_floats')});
        await run('inspect_floats');
        await step(2);
        await run('return');
        await press(jump());
        const seen=await frame('understood',buttons('install_line'));
        assert.deepEqual(materials(seen),materials(blocked));
        assert.ok(await button('install_line').isEnabled());
        await reserve('install_line',5,'held');
        await step(5);
        const done=await frame('used',buttons('revisit'));
        assert.deepEqual([done.shelf.joint,done.shelf.wood,done.kits,done.uses],['braced',0,0,0]);
        assert.equal(done.shelf.other,start.shelf.other);
        await returnToShelf('learned','braced',done);
    }else if(mode==='shelf-order'){
        await find();
        await frame('supply',buttons('borrow'));
        await doWork('borrow');
        await frame('inputs',buttons('kit_sharp_loan'));
        await reserve('kit_sharp_loan',4,'making');
        await step(4);
        await doWork('return_dull');
        const ready=await frame('pair',buttons('deliver_kits'),true);
        assert.deepEqual(materials(ready),[start.money,1,2,0,0,0]);
        assert.equal(ready.shelf.loan,0);
        const cancelled=await interrupt('deliver_kits',2,'order');
        const offered=await reserve('deliver_kits',2,'again');
        assert.equal(offered.work.money,cancelled.money);
        assert.equal(offered.work.kits,0);
        await step(2);
        const paid=await frame('paid',buttons('revisit'),true);
        assert.deepEqual(materials(paid),[start.money+2,1,0,0,0,0]);
        assert.deepEqual([paid.shelf.eda.kits,paid.shelf.eda.money,paid.shelf.eda.orders,paid.shelf.delivered],
            [ready.shelf.eda.kits+2,ready.shelf.eda.money-2,ready.shelf.eda.orders-1,1]);
        assert.equal(await button('deliver_kits').count(),0);
        assert.match(await shelf().innerText(),/No standard loan/);
        assert.ok(await button('observe_alignment').isEnabled());
        await returnToShelf('paid');
    }else if(mode==='shelf-seal'){
        // Branch before making the two kits. Spend the first sap on the
        // lasting seal and the second on a guide for a salvaged log.
        await find();
        const more=shelf().locator(':scope > details > summary');
        await frame('instead',{more,...buttons('borrow')});
        await press(more);
        await frame('option',buttons('observe_alignment'));
        await sample();
        await seal();
        await prepare();
        await frame('faster',buttons('dry_shelf','dry_shade'));
        assert.equal(await button('dry_braced').count(),0);
        await twoStaves('dry_shelf',2,'quick');
        await secondClaim();
        await review();
        await run('enter');
        await run('terrace');
        await frame('shore',{salvage:action('salvage'),back:action('landing')});
        await run('salvage');
        await run('landing');
        await run('return');
        const back=await frame('return',{jump:jump()});
        assert.deepEqual([back.logs,back.ashore,back.shelf.joint],[1,start.ashore-1,'sealed']);
        await press(jump());
        await useGuide();
        await twoStaves('dry_shelf',2,'last');
        assert.ok(await button('collect_drying_sap').isDisabled());
        assert.match(await shelf().innerText(),/no sap to hand out/i);
        const limit=await frame('finite',buttons('collect_drying_sap','revisit'),true);
        assert.deepEqual([limit.shelf.batches,limit.shelf.rewards,limit.shelf.sap,limit.shelf.eda.sap],[6,2,0,0]);
        await returnToShelf('limit','sealed');
        assert.ok(await button('collect_drying_sap').isDisabled());
    }else if(mode==='shelf-recover'){
        // This save has returned both regular loans after the kit sale.
        // Use the game's real gathering ticks. A sap drop is a chance.
        assert.deepEqual([start.shelf.delivered,start.shelf.sap,start.shelf.loan],[1,0,0]);
        const wood=q('[data-activity=woodcutting]').filter({hasText:'Gather wood'});
        if(!await wood.isVisible())await q('#location_actions_div .choice_gather').click();
        await wood.click();
        await frame('gather');
        for(let tries=0;tries<12&&!(await check()).shelf.sap;tries++)await step(120);
        const got=await frame('found');
        assert.ok(got.shelf.sap>0,'no tree sap in 24 game hours of gathering');
        await q('#action_end_div:visible').filter({hasText:/^Stop woodcutting/}).first().click();
        await find();
        await frame('returned',buttons('observe_alignment'));
        await sample();
        await useGuide();
        await twoStaves('dry_braced',4,'restored');
        await secondClaim();
        await seal();
        await returnToShelf('result','sealed');
    }else if(mode==='shelf-fit'){
        await game.page.setViewportSize({width:+width,height:+height});
        async function textSize(px){
            await nav('customization');
            await press(q('[data-text-size-preset="'+px+'"]'));
            await game.page.waitForFunction(value=>parseFloat(getComputedStyle(document.querySelector('#current_focus')).fontSize)===value,+px);
            if(await q('#center_mode_back').isVisible())await press(q('#center_mode_back'));
            await game.page.waitForTimeout(425);
        }
        await textSize(size);
        await find(true);
        const exits=q('[data-village-board=true] [data-nearby-group=exits]'),quest=q('#journal_div .quest_div_expanded .quest_task_div:not(.task_finished):visible').first();
        const ways=q('[data-nearby-group=exits]');
        const names=ways.locator('[data-nearby-kind=exit]'),verbs=ways.locator('[data-nearby-verb]');
        const keep=async()=>{
            const controls={quest};
            if(await exits.isVisible())controls.exits=exits;
            if(!await ways.isVisible())await press(exits);
            assert.equal(await names.count(),6);
            assert.equal(await verbs.count(),6);
            assert.equal(await names.nth(4).locator('small').innerText(),'Same life');
            assert.equal(await names.nth(5).locator('small').innerText(),'New life');
            for(let i=0;i<6;i++){
                controls['way'+i]=names.nth(i);
                controls['verb'+i]=verbs.nth(i);
            }
            return controls;
        };
        const capture=async(label,...ids)=>frame(label,{...await keep(),...buttons(...ids)});
        await capture('meet','meet');
        await doWork('meet');
        await capture('leak','inspect');
        await doWork('inspect');
        await step(2);
        await capture('choice','buy_sound','install_brace','install_line','borrow');
        await doWork('buy_sound');
        await capture('paid','install_brace','install_line');
        await doWork('install_line');
        await capture('busy','cancel');
        if(+width===1366&&+size===21){
            const before=await check();
            await textSize(17);
            await capture('smaller','cancel');
            await hit(head(),'shelf after reducing type');
            await textSize(21);
            await capture('larger','cancel');
            await hit(head(),'shelf after enlarging type');
            assert.deepEqual(await check(),before);
        }
        await step(5);
        await capture('braced','borrow');
        await doWork('borrow');
        await capture('tool','return_sharp','cut_sharp_loan');
        await doWork('cut_sharp_loan');
        await step(4);
        await capture('damp','return_dull','dry_braced','dry_shade');
        await doWork('return_dull');
        await capture('wet','dry_braced','dry_shade');
        for(let i=0;i<2;i++){await doWork('dry_braced');await step(4);}
        await capture('due','collect_drying_sap');
        await doWork('collect_drying_sap');
        await doWork('borrow');
        await capture('inputs','kit_sharp_loan','return_sharp');
        await doWork('kit_sharp_loan');
        await step(4);
        await doWork('return_dull');
        await capture('pair','deliver_kits');
        if(await exits.isVisible())await press(exits);
        await hit(way('visit'),'return passage remains reachable');
        if(+width===1366&&+size===21){
            const content=q('#center_mode_content'),position=()=>content.evaluate(n=>n.scrollTop);
            const start=await position();
            await content.hover();
            await game.page.mouse.wheel(0,172);
            await game.page.waitForFunction(y=>document.querySelector('#center_mode_content').scrollTop>y+100,start);
            const scrolled=await position();
            await textSize(17);
            assert.equal(await position(),scrolled,'a deliberate scroll away from the heading stays put');
        }
    }else throw Error('Unknown shelf route '+mode);
}
