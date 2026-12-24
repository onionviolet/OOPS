import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceOffers,chooseOffer,offerCards,validateOffers} from '../src/away_offers.js';
import {habitGains,holdOffer} from '../src/away_offers_habits.js';
import {AWAY_OFFERS} from '../src/away_offers_content.js';
import {recordedPelt} from '../src/harvest.js';
import {readMaterialLineage} from '../src/material_lineage.js';
import {supplyMatches} from '../src/traveler_supplies.js';
import {validateMaterialLineageEnvelope} from '../src/material_lineage_domain.js';

const DAY=1440, goal={askId:'mender.patch',item:'Rat pelt',quantity:1,grade:null};
const dessa=(leaves,open=true)=>({id:'traveler_2',name:'Dessa',leaves,open});
const frame=(at,extra={})=>({world:'base.frontier',place:'Village',hour:Math.floor(at%DAY/60),now:at,day:Math.floor(at/DAY),previous:Math.floor(at/DAY),
    levels:{rats:3},seed:23,free:true,alive:true,money:100,items:{},menders:[dessa(9*DAY)],...extra});
// Gray has taken over the hunting: his first shift falls on day 7.
const taught=(every=1)=>({schema:1,enabled:true,since:1,habits:{rats:{n:10,days:5,first:1,last:6}},terms:{rats:{span:5,gap:0}},
    entries:[{key:'rats',kind:'ask',n:10,days:5,gap:0,at:6*DAY,option:'teach',chosen:6*DAY,from:7,every,turns:0}]});
const card=(s,f)=>offerCards(s,AWAY_OFFERS,f).find(c=>c.key==='rats');
const has=(s,f,id)=>card(s,f)?.actions.find(a=>a.id===id);
const act=(s,f,id)=>chooseOffer(s,AWAY_OFFERS,f,'rats',id);
const reload=s=>{const t=JSON.parse(JSON.stringify(s));validateOffers(t,AWAY_OFFERS);return t;};
const midnight=(s,day,extra)=>{const f=frame(day*DAY,{previous:day-1,...extra}),next=advanceOffers(s,AWAY_OFFERS,f,1);
    return {s:reload(next),f,paid:habitGains(s,next,AWAY_OFFERS).reduce((n,g)=>n+g.amount,0)};};
const asked=()=>reload(act(taught(),frame(6*DAY+600),'hold').next);

test('a pelt skinned with Harl fits the mender who asks for one, and says where it came from',()=>{
    const skin=AWAY_OFFERS.find(r=>r.key==='well-count').options.find(o=>o.id==='skin');
    const key=recordedPelt({...skin.item,key:'well-count:1',born:DAY,clock:DAY+180});
    assert.equal(supplyMatches(goal,key,DAY+180),true);
    validateMaterialLineageEnvelope({inventories:{[key]:{count:1}}}); // what every save runs
    assert.equal(readMaterialLineage(key).history.at(-1).inputs[0].facts.evidence.specimen.species,skin.item.species);
});

test('Gray can hold a pelt only while a mender who is here still needs one and you carry none',()=>{
    const s=taught(),f=frame(6*DAY+600);
    assert.match(has(s,f,'hold').label,/Dessa.*Costs nothing now.*day 7.*day 8.*1C.*leaves on day 9/s);
    assert.equal(has(s,{...f,menders:[]},'hold'),undefined);
    assert.equal(has(s,{...f,menders:[dessa(9*DAY,false)]},'hold'),undefined);
    assert.equal(has(s,{...f,items:{[JSON.stringify({id:'Rat pelt'})]:{count:1}}},'hold'),undefined);
    const late={...f,menders:[dessa(7*DAY)]};
    assert.equal(has(s,late,'hold'),undefined);
    assert.match(card(s,late).text,/Dessa leaves on day 7 at 00:00, before Gray’s next pelt/);
});

test('the held pelt is bought once at the ordinary price, with its own record, and your share stays the same',()=>{
    let s=asked();
    assert.equal(has(s,frame(6*DAY+700),'hold'),undefined);
    assert.equal(has(s,frame(6*DAY+700),'buy'),undefined);
    const m=midnight(s,8);s=m.s;
    assert.equal(m.paid,3);
    assert.match(card(s,m.f).text,/caught two rats once.*sold one of the last two pelts and kept the other for you/);
    assert.match(card(s,m.f).text,/Gray Pennick kept 7W and the pelt/);
    assert.equal(has(s,{...m.f,money:9},'buy').disabled,true);
    const r=act(s,m.f,'buy');
    assert.equal(r.money,-10);
    const key=recordedPelt({...r.held,clock:m.f.now});
    assert.equal(supplyMatches(goal,key,m.f.now),true);
    validateMaterialLineageEnvelope({inventories:{[key]:{count:1}}}); // what every save runs
    assert.match(readMaterialLineage(key).history.at(-1).inputs[0].facts.evidence.specimen.key,/^gray:/);
    s=reload(r.next);
    for(const id of ['buy','sell','hold'])assert.equal(has(s,m.f,id),undefined,id);
    assert.throws(()=>act(s,m.f,'buy'));
    assert.match(card(s,m.f).text,/Gray Pennick kept 1C 7W\./);
});

test('letting him sell it, stopping him and a missed departure each settle the pelt once',()=>{
    const ready=midnight(asked(),8);
    const sold=act(ready.s,ready.f,'sell');
    assert.equal(sold.money,0);assert.equal(sold.held,undefined);
    assert.equal(has(sold.next,ready.f,'buy'),undefined);
    const stopped=act(ready.s,ready.f,'stop').next;
    assert.equal(stopped.entries[0].hold,undefined);reload(stopped);
    const gone=midnight(ready.s,9,{menders:[dessa(9*DAY,false)]});
    assert.equal(has(gone.s,gone.f,'buy'),undefined);
    assert.match(card(gone.s,gone.f).text,/Dessa left on day 9.*Gray sold the pelt/);
});

test('hunting the day yourself means Gray has nothing to hold yet, and says so',()=>{
    const s=asked();s.habits.rats.last=7;
    const m=midnight(s,8);
    assert.equal(m.paid,0);
    assert.equal(has(m.s,m.f,'buy'),undefined);
    assert.match(card(m.s,m.f).text,/hold the next pelt for you/);
});

test('a damaged saved promise is refused',()=>{
    for(const bad of [{who:'traveler_2'},{who:'',name:'Dessa',until:9*DAY,turns:0},{who:'traveler_2',name:'Dessa',until:9*DAY,turns:99},
        {who:'traveler_2',name:'Dessa',until:9*DAY,turns:0,end:'stolen'}]){
        const s=taught();s.entries[0].hold=bad;
        assert.throws(()=>validateOffers(s,AWAY_OFFERS),/Invalid saved offer/);
    }
});

test('the mender’s own row says Gray could help, then that he has one, then nothing',()=>{
    const line=(s,f)=>holdOffer(s,AWAY_OFFERS,f,'traveler_2'), f=frame(6*DAY+600);
    assert.equal(line(taught(),f),'Or ask Gray Pennick in Reports to hold one.');
    assert.equal(holdOffer(taught(),AWAY_OFFERS,f,'traveler_1'),'');
    assert.equal(line(asked(),f),'Gray Pennick will hold the next one for you.');
    const m=midnight(asked(),8);
    assert.equal(line(m.s,m.f),'Gray Pennick has one for you. See Reports.');
    assert.equal(line(act(m.s,m.f,'buy').next,m.f),'');
});
