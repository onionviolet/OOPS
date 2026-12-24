import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceOffers,chooseOffer,offerCards,validateOffers} from '../src/away_offers.js';
import {AWAY_OFFERS} from '../src/away_offers_content.js';
import {READ_ROWS} from '../src/away_offers_reads_content.js';
import {orderTerms,settlePlace,ruleKinds,takeTurn} from '../src/away_offers_reads.js';

const DAY=1440, village='base.frontier', tingen='book.lotm.tingen';
const rows=[...AWAY_OFFERS,...READ_ROWS];
const boot=READ_ROWS.find(r=>r.key==='boot'), well=READ_ROWS.find(r=>r.key==='well-rope'), lamp=READ_ROWS.find(r=>r.key==='stair-lamp');
const maker={boot:{chance:.7,cost:60,need:{'Rat pelt':6},makes:'Piece of wolf rat leather'}};
const frame=(over={})=>({world:village,place:'Village',now:DAY*2,day:2,previous:2,hour:12,banked:false,free:true,alive:true,
    money:200,items:{},maker,acts:{},levels:{},...over});
const on=(extra={})=>({schema:1,since:0,entries:[],reads:true,...extra});
const open=(key,f=frame(),state=on())=>{
    const only=rows.filter(r=>r.key===key);
    return advanceOffers(state,only,f,1);
};
const card=(s,f=frame())=>offerCards(s,rows,f).find(c=>c.key===s.entries.at(-1).key);
const pick=(s,id,f=frame(),key=s.entries.at(-1).key)=>chooseOffer(s,rows,f,key,id,()=>0);

test('off means nothing: no asker, no field, and an older save is untouched',()=>{
    const f=frame({now:DAY*9});
    for(const state of [null,{schema:1,since:0,entries:[]},{schema:1,since:0,entries:[],enabled:true,habits:{},terms:{}}]){
        const next=advanceOffers(state,READ_ROWS,f,1);
        assert.deepEqual(next,state);
        assert.deepEqual(offerCards(next,rows,f),[]);
    }
});

test('an order asks for four kinds of word and each shows its own real terms',()=>{
    const s=open('boot'), c=card(s);
    assert.equal(c.pending,true);
    assert.deepEqual(c.actions.map(a=>a.id),['promise','try','bring','no']);
    assert.equal(c.idea,'idea-0002');
    assert.match(c.text,/70 in 100/);
    assert.equal(new Set(c.actions.map(a=>a.label)).size,4);
    const t=orderTerms(boot,maker.boot,0);
    assert.ok(t.promise.pay>t.try.pay && t.try.pay>t.bring.pay);
    assert.ok(t.promise.forfeit>0 && !t.try.forfeit && !t.bring.forfeit);
    assert.ok(t.try.days>t.promise.days,'nobody waits on a date for a try');
});

test('one asker at a time, across the well and the new ones',()=>{
    const s=advanceOffers(on(),rows,frame({now:DAY*3}),1);
    assert.equal(s.entries.length,1);
    assert.equal(advanceOffers(s,rows,frame({now:DAY*4}),1).entries.length,1);
});

test('an unanswered card holds orders and rule questions for two days, then they come and it stays open',()=>{
    const claim={schema:1,since:DAY*2,reads:true,entries:[{key:'well-count',at:DAY*2}]};
    const later=d=>advanceOffers(claim,[...rows.filter(r=>r.key==='well-count'),boot],frame({now:DAY*d,day:d,previous:d}),1);
    assert.deepEqual(later(3).entries.map(e=>e.key),['well-count']);
    const s=later(4);
    assert.deepEqual(s.entries.map(e=>e.key),['well-count','boot']);
    assert.ok(offerCards(s,rows,frame({now:DAY*4,day:4})).find(c=>c.key==='well-count').actions.some(a=>!a.disabled));
});

test('the word given decides pay, who carries a failure and who comes back',()=>{
    const f=frame(), s=open('boot'), t=orderTerms(boot,maker.boot,0);
    const pelt=JSON.stringify({id:'Piece of wolf rat leather'});
    const held=frame({items:{[pelt]:{count:1}}});
    for(const word of ['promise','try','bring']){
        const chosen=pick(s,word,f).next;
        assert.deepEqual(chosen.entries[0].terms,t[word],word+' is stored, not recomputed');
        assert.equal(card(chosen,held).actions.find(a=>a.id==='give').disabled,false);
        assert.equal(card(chosen,f).actions.find(a=>a.id==='give').disabled,true);
        const done=pick(chosen,'give',held);
        assert.equal(done.money,t[word].pay);
        assert.equal(done.spend,pelt);
        assert.equal(done.next.entries[0].result,'done');
    }
    assert.deepEqual(pick(s,'bring',f).gifts,[{item:'Rat pelt',count:6}]);
    // Missing the day: only the promise costs money, and never below nothing.
    for(const [word,money,owed] of [['promise',200,t.promise.forfeit],['promise',5,5],['try',200,0],['bring',200,0]]){
        const chosen=pick(s,word,f).next, late=frame({day:30,previous:29,now:DAY*30,money});
        const missed=advanceOffers(chosen,[boot],late,DAY);
        assert.equal(missed.entries[0].result,'missed');
        assert.equal(missed.entries[0].paid??0,owed,word);
    }
});

test('kept brings someone they told, a broken promise ends it, no still ends somewhere visible',()=>{
    const told=READ_ROWS.find(r=>r.toldBy==='boot'), pelt=JSON.stringify({id:'Piece of wolf rat leather'});
    const f=frame(), s=open('boot');
    const later=(state,day)=>advanceOffers(state,READ_ROWS.filter(r=>r.read==='order'),
        frame({day,previous:day-1,now:DAY*day,maker:{...maker,[told.key]:{chance:.5,cost:12,need:{'Rat tail':3},makes:'Rat meat chunks'}},place:told.place}),DAY);
    const kept=pick(pick(s,'promise',f).next,'give',frame({items:{[pelt]:{count:1}}})).next;
    assert.ok(later(kept,3).entries.some(e=>e.key===told.key));
    const broke=later(pick(s,'promise',f).next,30);
    assert.ok(!broke.entries.some(e=>e.key===told.key));
    assert.equal(card(kept,frame({day:9,previous:9,now:DAY*9})),undefined,'the last line does not hang about');
    const running=card(pick(s,'try',f).next,f);
    assert.match(running.text,/wants a piece of wolf rat leather by/);
    const no=pick(s,'no',f).next;
    assert.equal(card(no,frame({day:2})),undefined,'nothing to read the same day');
    assert.match(card(no,frame({day:3,previous:3,now:DAY*3})).text,new RegExp(boot.elsewhere.slice(0,20)));
});

test('a rule changes the place: state, who comes, what it costs, and it stays until asked',()=>{
    for(const row of [well,lamp]){
        const kinds=Object.fromEntries(Object.keys(ruleKinds).map(k=>{
            let p={cond:70,days:0,paid:0,owed:0,passers:0};
            for(let d=0;d<20;d++)p=settlePlace(row,k,p);
            return [k,p];
        }));
        assert.ok(kinds.charge.passers<kinds.free.passers,'a charge keeps some away');
        assert.ok(kinds.shut.passers<kinds.charge.passers);
        assert.ok(kinds.free.cond<kinds.charge.cond && kinds.free.cond<kinds.turns.cond);
    }
    const f=frame({place:well.place}), s=open('well-rope',f);
    assert.deepEqual(card(s,f).actions.map(a=>a.id),Object.keys(ruleKinds));
    let n=pick(s,'charge',f).next;
    for(let d=3;d<9;d++)n=advanceOffers(n,[well],frame({day:d,previous:d-1,now:DAY*d,place:well.place}),DAY);
    const e=n.entries[0];
    assert.equal(e.option,'charge');
    assert.ok(e.place.paid>0 && e.place.passers>0);
    const c=card(n,frame({day:9,previous:9,now:DAY*9,place:well.place}));
    assert.ok(c.actions.some(a=>a.id==='change'));
    assert.equal(c.pending,false);
    const again=pick(n,'change',frame({day:9,now:DAY*9,place:well.place})).next;
    assert.equal(again.entries[0].asking,true);
    assert.equal(card(again,frame({day:9,now:DAY*9,place:well.place})).pending,true);
});

test('many days at once and one by one settle the same, with the purse never below zero',()=>{
    const s=pick(open('well-rope'),'charge').next;
    const at=(state,day,prev,money=9)=>advanceOffers(state,[well],frame({day,previous:prev,now:DAY*day,money,banked:true}),DAY*(day-prev));
    let stepped=s;
    for(let d=3;d<=12;d++)stepped=at(stepped,d,d-1);
    const jumped=at(s,12,2);
    assert.deepEqual(jumped.entries[0].place,stepped.entries[0].place);
    assert.equal(jumped.entries[0].place.paid,0,'banked days are not spent at the place');
});

test('a second place in another world runs on the same rule',()=>{
    const f=frame({world:tingen,place:lamp.place,money:40});
    const s=open('stair-lamp',f);
    assert.equal(card(s,f).idea,'idea-0022');
    assert.equal(card(s,f).actions.length,4);
});

test('a reload keeps the choice and a damaged save is refused',()=>{
    const s=pick(open('boot'),'promise').next, copy=JSON.parse(JSON.stringify(s));
    validateOffers(copy,rows);
    assert.deepEqual(copy,s);
    for(const bad of [{option:'maybe'},{terms:{pay:-1}},{result:'won'}]){
        const b=structuredClone(s);Object.assign(b.entries[0],bad);
        assert.throws(()=>validateOffers(b,rows),/Invalid/);
    }
});

// What each word is worth over many made-up lives, from the same numbers the card shows.
// Opportunity cost of loot already in the bag is half its value (shops pay under value).
function orderValue(word,{chance,sets,reach}){
    const m={chance,cost:60,need:{'Rat pelt':6},makes:'x'}, t=orderTerms(boot,m,0)[word];
    if(word==='no')return 0;
    const own=word==='bring'?1+sets:sets*(word==='try'?1:1);
    const tries=own, hit=tries?reach*(1-(1-chance)**tries):0;
    const used=tries?(1-(1-chance)**tries)/chance*reach:0;
    const mine=word==='bring'?Math.max(0,used-1):used;
    return hit*t.pay-(1-hit)*(t.forfeit??0)-mine*m.cost/2;
}
test('the best word depends on the life, and none wins most lives',()=>{
    const wins={promise:0,try:0,bring:0,no:0};
    let n=0;
    for(const chance of [.4,.55,.7,.85,1])for(const sets of [0,1,3])for(const reach of [1,.5,0]){
        const best=['no','promise','try','bring'].reduce((a,b)=>orderValue(b,{chance,sets,reach})>orderValue(a,{chance,sets,reach})?b:a);
        wins[best]++;n++;
    }
    console.log('order wins of',n,JSON.stringify(wins));
    for(const [k,v] of Object.entries(wins))assert.ok(v/n<=.6 && v>=3,k+' '+v);
});
// A life at a place: how often it is there, what coin and an hour are worth to it, and whether it comes late.
function ruleValue(row,kind,life){
    let p={cond:70,days:0,paid:0,owed:0,passers:0},value=0;
    for(let d=0;d<30;d++){
        const here=d%life.every===0 && !(kind==='shut'&&life.late);
        const step=settlePlace(row,kind,p,{here,money:life.coin});
        value-=(step.paid-p.paid)*life.coinWeight;
        value+=(step.gifts??0)*life.gift-(p.gifts??0)*life.gift;
        value+=(step.regard??0)-(p.regard??0);
        p=step;
        if(here&&p.owing){value-=life.hour;const after=takeTurn(p);value+=after.regard-p.regard;p=after;}
    }
    return value;
}
test('the best rule depends on the life, and none wins most lives',()=>{
    for(const row of [well,lamp]){
        const wins={charge:0,turns:0,free:0,shut:0};
        let n=0;
        for(const every of [1,3,8])for(const coinWeight of [.2,1,3])for(const hour of [1,8,30])for(const late of [false,true]){
            const life={every,coinWeight,hour,late,coin:200,gift:6};
            const best=Object.keys(ruleKinds).reduce((a,b)=>ruleValue(row,b,life)>ruleValue(row,a,life)?b:a);
            wins[best]++;n++;
        }
        console.log(row.key,'rule wins of',n,JSON.stringify(wins));
        for(const [k,v] of Object.entries(wins))assert.ok(v/n<=.6 && v>0,row.key+' '+k+' '+v);
    }
});

// The native plan boundary: one commit holds the slice, the purse and the goods.
const {awayOffersDomain:domain,configureAwayOffers}=await import('../src/away_offers_domain.js');
const {encodeSaveFile,importSaveFile}=await import('../src/save_files.js');
const {Game_Time}=await import('../src/game_time.js');

function host({old,unlocked=true}={}){
    let root={clock:0,actors:{player:{worldId:village,facts:{},completed:{}}},simulation:{seed:7,jobs:[]},chronicle:{life:{}}};
    let calendar=new Game_Time({year:999,month:4,day:1,hour:8,minute:0,day_count:1}),place='Village';
    let gameplay={player:{inventory:{},skills:{},reputation:{Village:0}}},money=100,fail=false;
    const items=()=>Object.fromEntries(Object.entries(gameplay.player.inventory).map(([k,count])=>[k,{count}]));
    const actor={is_alive:true,get money(){return money;},getItems:items};
    const template=(id,value)=>({value,getInventoryKey:()=>JSON.stringify({id})});
    const recipe={isUnlocked:()=>unlocked,materials:[{material_id:'Rat pelt',count:6}],get_success_chance:()=>.7,
        getResult:()=>({result_id:'Piece of wolf rat leather'})};
    const plan=(minutes=0)=>{
        const t=new Game_Time(calendar);t.goUp(minutes);
        return {state:{...structuredClone(root),clock:root.clock+minutes},calendar:t,external:{money},gameplay:structuredClone(gameplay),nativePatch:{}};
    };
    function commit(q){
        domain.stage(q);
        if(fail)throw Error('Write failed');
        root=q.state;calendar=q.calendar;money=q.external.money;gameplay=q.gameplay;q.absorbPublish?.();
    }
    configureAwayOffers({root:()=>root,actor:()=>actor,calendar:()=>calendar,localLife:()=>({}),writable:()=>true,idle:()=>true,
        location:()=>place,worldWorkBlocked:()=>false,kills:()=>({}),skillLevel:()=>0,plan,commit,recipe:()=>recipe,
        assertSpend:()=>{},templates:{'Rat pelt':template('Rat pelt',10),'Piece of wolf rat leather':template('Piece of wolf rat leather',20),'Stale bread':template('Stale bread',20)}});
    domain.load(old);
    return {play(minutes){commit(plan(minutes));},get money(){return money;},get gameplay(){return gameplay;},
        failNext(v){fail=v;},stop:n=>domain.projection('stop',n),go(p){place=p;},give(id){gameplay.player.inventory[JSON.stringify({id})]=1;},
        reload(slice){domain.load(slice);},card:key=>domain.projection().find(c=>c.key===key),
        act:(key,id)=>domain.commands.act(key,id),on:v=>domain.commands.reads(v),slice:()=>domain.save()};
}

test('off leaves no card, field or charge through the real domain',()=>{
    const h=host();h.play(1000);
    const before=h.slice();
    assert.equal(before?.reads,undefined);
    assert.equal(h.card('boot'),undefined);
    h.on(false);
    assert.deepEqual(h.slice(),before,'turning off something never turned on writes nothing');
});

test('promise, reload, import and hand over pay once; a failed write changes nothing',async()=>{
    const h=host();h.on(true);h.play(300);
    assert.ok(h.card('boot'));
    h.act('boot','promise');
    const slice=JSON.parse(JSON.stringify(h.slice()));
    h.reload(slice);
    assert.deepEqual(h.slice(),slice);
    const storage={setItem(k,v){this.value=v;}};
    await importSaveFile(encodeSaveFile(JSON.stringify({'game version':'v0.5.5.30','current time':{year:999,month:4,day:1,hour:13,minute:0,day_count:1},'current location':'Village',character:{name:'Hero',money:100,xp:{total_xp:0},inventory:{},equipment:{}},skills:{Literacy:{total_xp:0}},locations:{},activities:{},dialogues:{},traders:{},enemy_killcount:{},awayOffers:slice})),
        {currentVersion:'v0.5.5.30',storage,key:'t',preflight:s=>domain.validate(s.awayOffers)});
    h.reload(JSON.parse(storage.value).awayOffers);
    assert.deepEqual(h.slice(),slice);
    h.give('Piece of wolf rat leather');
    h.failNext(true);
    assert.throws(()=>h.act('boot','give'),/Write failed/);
    assert.equal(h.money,100);
    h.failNext(false);
    h.act('boot','give');
    assert.equal(h.money,100+slice.entries[0].terms.pay);
    assert.deepEqual(h.gameplay.player.inventory,{});
    assert.equal(h.card('boot'),undefined);
});

test('a bundle arrives once, and an unlearned recipe means nobody asks',()=>{
    const h=host();h.on(true);h.play(300);h.act('boot','bring');
    assert.equal(h.gameplay.player.inventory[JSON.stringify({id:'Rat pelt'})],6);
    const locked=host({unlocked:false});locked.on(true);locked.play(300);
    assert.equal(locked.card('boot'),undefined);
});

test('time spent switched off charges nothing and wears nothing',()=>{
    for(const [key,word] of [['boot','promise'],['well-rope','free']]){
        const h=host();h.on(true);h.play(key==='boot'?300:500);
        if(key==='well-rope'){h.act('boot','no');h.play(800);}
        h.act(key,word);
        const was=h.slice().entries.find(e=>e.key===key),money=h.money;
        h.on(false);h.play(DAY*20);
        assert.equal(h.money,money);
        h.on(true);h.play(1);
        const now=h.slice().entries.find(e=>e.key===key);
        assert.equal(now.result,undefined);
        assert.equal(h.money,money);
        if(word==='free')assert.equal(now.place.cond,was.place.cond);
    }
});

const pendingRead={key:'boot',at:DAY*8,read:'order',kept:0};
const visitRows=AWAY_OFFERS.filter(r=>r.habit);
test('a card hidden by its switch never holds up anyone else',()=>{
    const f=frame({now:DAY*9,day:9,previous:9});
    // Orders off again with one unanswered: the well still comes.
    const hidden=advanceOffers({schema:1,since:0,entries:[pendingRead],reads:false},rows,f,1);
    assert.ok(hidden.entries.some(e=>e.key==='well-count'));
    // A routine visit left behind with its switch off does not block an order.
    const visit={key:'sales',kind:'ask',n:5,days:5,gap:0,at:DAY*8};
    const left={...on(),enabled:false,habits:{sales:{n:5,days:5,first:1,last:5}},terms:{},entries:[visit]};
    assert.ok(advanceOffers(left,[...visitRows,boot],f,1).entries.some(e=>e.key==='boot'));
    // A showing visit does, even one that follows an ignored one.
    const shown={...left,enabled:true,entries:[{...visit,ignored:true}]};
    assert.ok(!advanceOffers(shown,[...visitRows,boot],f,1).entries.some(e=>e.key==='boot'));
});

test('banked time stops once for a new order and once at its due day, then plays on',()=>{
    const h=host();h.on(true);h.play(300);
    assert.equal(h.stop(300),'Harl’s heel');
    h.play(1);
    assert.equal(h.stop(1),false);
    h.act('boot','promise');
    const due=h.slice().entries[0].due;
    h.play(DAY*(due-1));
    assert.equal(h.stop(DAY),'Harl’s heel');
    h.on(false);
    assert.notEqual(h.stop(DAY),'Harl’s heel');
});

test('a refusal and a miss read the same calendar day as the rest of the life',()=>{
    const h=host();h.on(true);h.play(300);h.act('boot','no');
    assert.equal(h.card('boot'),undefined);
    h.play(DAY);
    assert.match(h.card('boot').text,/lumpy new heel/);
    const p=host();p.on(true);p.play(300);p.act('boot','promise');
    const money=p.money,{due,terms}=p.slice().entries[0];
    p.play(DAY*(due-1));
    assert.equal(p.slice().entries[0].result,undefined,'still open on the due day');
    p.play(DAY);
    assert.equal(p.slice().entries[0].result,'missed');
    assert.equal(p.money,money-terms.forfeit);
});

test('posting the same rule again the same day costs nothing more and keeps the turn you owe',()=>{
    const at=(day,over={})=>frame({day,previous:day,now:DAY*day+600,place:well.place,...over});
    let s=pick(open('well-rope',at(2)),'charge',at(2)).next;
    s=advanceOffers(s,[well],at(2),1);const once=s.entries[0].place.paid;assert.ok(once>0);
    s=pick(s,'change',at(2)).next;s=pick(s,'charge',at(2)).next;s=advanceOffers(s,[well],at(2),1);
    assert.equal(s.entries[0].place.paid,once,'one coin a day');
    s=pick(s,'change',at(2)).next;s=pick(s,'free',at(2)).next;s=advanceOffers(s,[well],at(2),1);
    s=pick(s,'change',at(2)).next;s=pick(s,'charge',at(2)).next;s=advanceOffers(s,[well],at(2),1);
    assert.equal(s.entries[0].place.paid,once,'nor by way of another rule');
    let t=pick(open('well-rope',at(2)),'turns',at(2)).next;
    for(let d=3;!t.entries[0].place.owing;d++)t=advanceOffers(t,[well],at(d,{previous:d-1}),DAY);
    const day=t.entries[0].day,owed=structuredClone(t.entries[0].place);
    t=pick(t,'change',at(day)).next;const same=pick(t,'turns',at(day)).next;
    assert.deepEqual(same.entries[0].place,owed);validateOffers(same,rows);
    t=pick(t,'free',at(day)).next;t=pick(pick(t,'change',at(day)).next,'turns',at(day)).next;
    assert.equal(t.entries[0].place.owing,true,'another rule in between doesn’t clear it either');
});

test('an order left open for two days no longer holds back what is waiting for you',()=>{
    const f=(day,hour)=>frame({day,previous:day,now:DAY*day+hour*60});
    const s=open('boot',f(2,12)), held=(day,hour)=>card(s,f(day,hour));
    assert.equal(held(2,13).holding,true);assert.equal(held(4,11).holding,true);
    assert.equal(held(4,12).holding,false);assert.equal(held(4,12).pending,true,'it can still be answered');
});
