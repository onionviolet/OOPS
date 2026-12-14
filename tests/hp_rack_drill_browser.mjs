// Child routes for hp_pupil_browser.mjs. Supply the "both" run as prior.
// Every route forks the same earned save at the last choice of glass.
import assert from 'node:assert/strict';

export const drillRoutes=['fan','screen','mounted','watch','basket','settle'];
export async function playDrill(mode,{game,resume,read,study,panel,frame,button,hit,press,start,act,wait,roundTrip,today,give}){
    const drill=()=>study().locator('[data-pupil-group="drill"]');
    const head=()=>drill().locator(':scope > summary');
    const join=()=>drill().getByRole('button',{name:'Join the drill'});
    const gust='rack_drill.gust',slip='rack_drill.slip',watch='rack_drill.watch',screen='rack_drill.screen';
    const mounted='rack_drill.class_screen',collect='rack_drill.collect',lift='cast_levitation';
    const stock=s=>[s.items.feather||0,s.items.raised_feather||0,s.basket,s.items.glass_pane||0,s.tutor];
    async function open(){
        await hit(head(),'Mara’s fan drill');
        if(!await drill().evaluate(d=>d.open))await press(head());
    }
    if(mode==='basket'){
        await resume('rack');
        await open();
        await press(join());
        assert.equal(await button(screen).count(),0);
        assert.equal(await button(mounted).count(),0);
        for(let i=0;i<3;i++){
            await act(watch,3);
            const s=await act(slip,2);
            assert.deepEqual(stock(s),[0,2-i,1+i,0,0]);
        }
        await frame('all-three',[collect,lift],true);
        assert.ok(await button(lift).isDisabled());
        assert.match(await study().innerText(),/Take one back from Mara’s basket/);
        assert.doesNotMatch(await study().innerText(),/Take a feather down first/);
        await act(collect,1);
        const back=await act(lift);
        assert.deepEqual(stock(back),[0,1,2,0,0]);
        await frame('one-again',[collect,watch,gust]);
        return;
    }
    if(mode==='settle'){
        await resume('in-flight');
        await hit(panel().locator('[data-structured-cancel]'),'withdraw after reload');
        await frame('before');
        await wait(2);
        const complete=await frame('landed');
        assert.deepEqual(stock(complete),[2,0,1,2,0]);
        assert.match(await panel().innerText(),/Mara caught your feather and returned the pane/);
        await wait(6);
        assert.deepEqual(stock(await read()),stock(complete));
        return;
    }
    await resume('choice');
    const initial=await frame('choice',[give,'cast_repair_glass',lift]);
    assert.deepEqual(stock(initial),[2,1,0,2,0]);
    assert.equal(initial.drill,null);
    if(mode==='mounted')await act(give,10);
    const before=await read();
    await open();
    await frame('offer',[lift]);
    await hit(join(),'join');
    await press(join());
    const admitted=await frame('joined',[screen,gust,watch,lift],true);
    assert.match(admitted.drill,/^sha256:/);
    assert.deepEqual({...admitted,drill:null},before);
    assert.equal(await button(mounted).count(),Number(mode==='mounted'));
    assert.ok(await head().evaluate(n=>n===document.activeElement));
    if(mode==='fan'){
        const missed=await act(gust,2);
        assert.deepEqual(stock(missed),[3,0,0,2,0]);
        assert.ok(await button(slip).isDisabled());
        assert.equal(await button(gust).count(),0);
        await frame('miss',[lift,slip],true);
        const knowledge=drill().locator('summary').filter({hasText:'What I learned'});
        await press(knowledge);
        assert.match(await drill().innerText(),/rests for 15 min\. A feather needs 2 min to cross/);
        await frame('learned',[lift]);
        await press(knowledge);
        const high=await act(lift);
        assert.equal(high.spent,missed.spent+1);
        assert.deepEqual(high.methods.levitation,[1,2]);
        await frame('recover',[slip],true);
        await roundTrip([lift],async()=>{
            await open();
            await wait(13);
            await today('Fan lull · start by 10:31');
            const last=await frame('last',[slip],true);
            assert.equal(last.minute,631);
            assert.match(await drill().innerText(),/Start by 10:31/);
            const caught=await act(slip,2);
            assert.deepEqual(stock(caught),[2,0,1,2,0]);
            await frame('basket',[collect],true);
            assert.equal(await button(slip).count(),0);
            const back=await act(collect,1);
            assert.deepEqual(stock(back),[3,0,0,2,0]);
            assert.equal(await button(collect).count(),0);
            await act(lift);
            await frame('again',[gust,watch,screen]);
        });
    }else if(mode==='watch'){
        await act(watch,3);
        await button(slip).focus();
        await frame('quiet',[slip]);
        await wait(14);
        const late=await frame('late',[gust,watch],true);
        assert.equal(await button(slip).count(),0);
        assert.ok(await head().evaluate(n=>n===document.activeElement),'expiry returns focus to the drill');
        assert.match(await drill().innerText(),/Too late/);
        assert.deepEqual(stock(late),stock(initial));
        await act(watch,3);
        await frame('reopened',[slip]);
        assert.match(await panel().locator('[data-said]:visible').innerText(),/You saw Mara lower her fan/);
        await act(slip,2);
        const onTime=await frame('crossed',[collect]);
        assert.deepEqual(stock(onTime),[2,0,1,2,0]);
        assert.equal(onTime.methods.levitation[1],1);
    }else if(mode==='screen'){
        const {after}=await start(screen,4);
        assert.deepEqual(stock(after),[2,0,0,1,0]);
        await wait(2);
        await frame('in-flight',[],true);
        await roundTrip([],async()=>{
            const cancel=panel().locator('[data-structured-cancel]');
            assert.equal(await cancel.innerText(),'Withdraw');
            assert.match(await panel().innerText(),/1 feather and your pane in use/);
            assert.doesNotMatch(await panel().innerText(),/Finish your current activity first/);
            await hit(cancel,'retreat');
            await press(cancel);
            await open();
            const back=await frame('withdrew',[screen,gust],true);
            assert.deepEqual(stock(back),stock(admitted));
            assert.match(await panel().innerText(),/Feather back on the rack.*Pane back in hand/);
            assert.equal(back.minute,618);
            assert.deepEqual(back.jobs,[]);
            assert.ok(!back.done[screen]);
            await act(screen,4);
            const sent=await frame('screened',[collect],true);
            assert.deepEqual(stock(sent),[2,0,1,2,0]);
            assert.equal(sent.minute,622);
        });
    }else{
        const {after}=await start(mounted,2);
        assert.deepEqual(stock(after),[2,0,0,2,0]);
        await frame('class-busy');
        await press(panel().locator('[data-structured-cancel]'));
        const stopped=await frame('back',[screen,mounted]);
        assert.deepEqual(stock(stopped),stock(admitted));
        const sent=await act(mounted,2);
        assert.deepEqual(stock(sent),[2,0,1,2,1]);
        assert.equal(sent.minute,628);
        await frame('mounted',[collect],true);
        await roundTrip([lift],async()=>{
            await open();
            await frame('came-back',[collect]);
            const back=await act(collect,1);
            assert.deepEqual(stock(back),[3,0,0,2,1]);
            await frame('reclaimed',[lift]);
        });
    }
}
