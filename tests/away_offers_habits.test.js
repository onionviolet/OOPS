import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import '../src/book_world_lotm_domain.js';
import {fresh,run,wait,hostOver,registry,save as tingenSave} from './lotm_helpers.js';
import {Game_Time} from '../src/game_time.js';
import {stageNativeTrade} from '../src/native_trade_transaction.js';
import {createExpansionState} from '../src/expansion_engine.js';
import {encodeSaveFile,importSaveFile} from '../src/save_files.js';
import {awayBankDomain as bank,configureAwayBank,spendAwayBank} from '../src/away_bank_domain.js';
import {awayOffersDomain as offers,configureAwayOffers} from '../src/away_offers_domain.js';
import {advanceOffers,offerCards,chooseOffer,standing,validateOffers} from '../src/away_offers.js';
import {habitGains} from '../src/away_offers_habits.js';
import {AWAY_OFFERS} from '../src/away_offers_content.js';
import {createReturnDigestRow} from '../src/return_digest_ui.js';

const DAY=1440, village='base.frontier', tingen='book.lotm.tingen';
const card=key=>offers.projection().find(c=>c.key===key);
const act=(key,id)=>offers.commands.act(key,id);
const toggle=on=>offers.commands.enable(on);
const rows=AWAY_OFFERS.filter(r=>r.habit);
const levels={rats:3,copy:3};
const home={place:rows.find(r=>r.key==='supper').home,hour:20};
const line=days=>({n:10,days,first:1,last:days});
function visit(habits,day=5,world=village,content=rows,extra={}) {
    const f={...(world===tingen?home:{place:'Village'}),hour:20,world,day,previous:day,levels,now:day*DAY,seed:23,free:true,alive:true,...extra};
    const s={schema:1,enabled:true,since:1,entries:[],habits,terms:{}};
    const next=advanceOffers(s,content,f,1);
    assert.deepEqual(next,advanceOffers(s,content,f,1));
    assert.deepEqual(s.entries,[]);
    return offerCards(next,content,f);
}

test('one day changes who comes and why, and a row alone works in another world',()=>{
    assert.deepEqual(visit({}),[]);
    const l={...line(5),first:1,last:6};
    assert.deepEqual(visit({rats:{...l,days:2}},6),[],'Twice is not a habit');
    assert.match(visit({rats:{...l,days:3,last:3}},4)[0].text,/3 days/,'Three days in the first week is enough to be asked');
    assert.match(visit({rats:l},6)[0].text,/5 days/);
    assert.deepEqual(visit({rats:l},6,village,rows,{levels:{rats:2}}),[]);
    assert.deepEqual(visit({rats:l},9),[]);
    assert.match(visit({rats:l},11)[0].text,/5 days doing/);
    assert.deepEqual(visit({rats:{...l,first:1,last:13}},21),[]);
    assert.match(visit({rats:{...l,last:13}},22)[0].text,/9 days doing/);
    const other={...rows.find(r=>r.key==='sales'),key:'tea',world:'third'};
    assert.equal(visit({tea:line(5)},5,'third',[other])[0].key,'tea');
    assert.equal(visit({rats:line(5),sales:line(5)}).length,1);
    assert.equal(visit({rats:line(5),sales:line(10)},10)[0].key,'sales');
});

test('every invitation quotes the spend and consequence, company never delegates',()=>{
    assert.equal(rows.length,4);
    for(const r of rows)for(const day of [5,10]){
        const [c]=visit({[r.key]:line(5)},day,r.world);
        assert.ok(c.actions.length>=2);
        assert.equal(c.actions.some(a=>a.id==='teach'),!!r.skill);
        for(const a of c.actions)assert.match(a.label,/Costs [^.]+\. .+\./);
    }
});

// Native plan boundary, with real Tingen command completions and the actual bank stop loop.
function life({p,place='Village',time,old}={}) {
    let root=p?.state??old?.expansion??createExpansionState(4);
    let calendar=new Game_Time(time??old?.['current time']??{year:999,month:4,day:1,hour:8,minute:0,day_count:1});
    const hero={money:old?.character.money??500,is_alive:true,getItems:()=>({})};
    const kills={...old?.enemy_killcount}, flags={};
    let game=p?.gameplay??{player:{inventory:{}}};
    const plan=(minutes=0)=>{
        let q={state:root,external:{money:hero.money},gameplay:game};
        if(p)while(q.state.clock<root.clock+minutes){
            const before=q.state.clock;
            q=wait(q,root.clock+minutes-before);
            assert.ok(before<q.state.clock);
        }
        const t=new Game_Time(calendar);t.goUp(minutes);
        if(p)return {state:structuredClone(q.state),calendar:t,external:q.external,gameplay:q.gameplay};
        return {state:{...structuredClone(root),clock:root.clock+minutes},calendar:t,external:{money:hero.money},gameplay:structuredClone(game)};
    };
    function commit(q) {
        offers.stage(q);
        if(flags.fail)throw Error('Write failed');
        root=q.state;calendar=q.calendar??calendar;hero.money=q.external.money;game=q.gameplay;q.absorbPublish?.();
    }
    const play=(n,extra)=>commit({...plan(n),...extra});
    const ports={root:()=>root,actor:()=>hero,calendar:()=>calendar,localLife:()=>({}),writable:()=>true,
        idle:()=>!flags.busy,location:()=>place,worldWorkBlocked:()=>false,kills:()=>kills,
        skillLevel:()=>10,plan,commit,registry,templates:{'Stale bread':{getInventoryKey:()=>JSON.stringify({id:'Stale bread'})}}};
    configureAwayOffers(ports);
    configureAwayBank({...ports,now:()=>Date.UTC(2026,11,8),persist:f=>f(),fastForward:async(n,o)=>{
        for(let i=0;i<n&&o.continueWhile();){const step=Math.min(n-i,flags.step??1);play(step);i+=step;o.onProgress();}
    }});
    bank.load({schema:1,bankedMinutes:7*DAY,remainderMs:0});
    offers.load(old?.awayOffers,old);
    const save=()=>JSON.parse(JSON.stringify({'game version':'v0.5.5.30','current time':calendar,'current location':place,
        character:{name:'Hero',money:hero.money,xp:{total_xp:0},inventory:{},equipment:{}},
        skills:{Literacy:{total_xp:0}},locations:{},activities:{},dialogues:{},traders:{},
        enemy_killcount:kills,expansion:root,...(p?tingenSave({state:root,gameplay:game}):{}),awayOffers:offers.save(),awayBank:bank.save(),game}));
    function reload(s=save()){
        root=s.expansion;calendar=new Game_Time(s['current time']);game=s.game;hero.money=s.character.money;
        offers.load(s.awayOffers,s);bank.load(s.awayBank);
    }
    async function transfer(){
        const storage={setItem(k,v){this.value=v;}};
        await importSaveFile(encodeSaveFile(JSON.stringify(save())),{currentVersion:'v0.5.5.30',storage,key:'test',preflight:s=>offers.validate(s.awayOffers)});
        reload(JSON.parse(storage.value));
    }
    function copy(){
        // Hale gives each assignment out once a day, and his day turns eight hours after the calendar's.
        const last=root.simulation.knowledge?.player?.['book.lotm.merit.case_file_copy'];
        if(last&&Math.floor(last.at/DAY)===Math.floor(root.clock/DAY))play(DAY-root.clock%DAY);
        let q=run({state:root,gameplay:game,external:{money:hero.money}},'merit_case_file_copy');
        q=wait(q,30);
        commit({...plan(30),state:q.state,external:q.external,gameplay:q.gameplay});
    }
    return {hero,flags,play,reload,transfer,copy,save,commit,get root(){return root;},
        strike(){kills['Wolf rat']=(kills['Wolf rat']||0)+1;},
        hunt(n=1){kills['Wolf rat']=(kills['Wolf rat']||0)+n;play(1);},
        sell(vendor='villageTrader',favorUnits=0){play(0,{soldTo:vendor,favorUnits});},
        next(){play(DAY-calendar.hour*60-calendar.minute);}};
}
function steady(l,verb='hunt',days=5){
    for(let i=0;i<days;i++){if(i)l.next();l[verb]();}
}

test('the well waits a full day live, thirty banked minutes, independently of the switch',async()=>{
    const l=life({place:'Village'});l.play(DAY-1);assert.equal(card('well-count'),undefined);
    l.play(1);assert.ok(card('well-count'));
    life({place:'Village'});assert.equal((await spendAwayBank(60)).consumed,30);
});

test('off counts quietly, switch on now, same choice after reload and import, no stale payout',async()=>{
    const l=life({place:'Cave'});steady(l);assert.deepEqual(offers.projection(),[]);
    toggle(true);const seen=card('rats');assert.match(seen.text,/Gray/);
    l.reload();await l.transfer();assert.deepEqual(card('rats'),seen);
    l.flags.fail=true;assert.throws(()=>act('rats','teach'),/Write/);l.flags.fail=false;
    assert.deepEqual(card('rats'),seen);
    act('rats','teach');assert.throws(()=>act('rats','teach'));
    l.next();l.play(DAY*2);await l.transfer();
    assert.equal(l.hero.money,506);assert.match(card('rats').text,/2 days.*6W.*3C 4W/);
    toggle(false);l.play(DAY*6);assert.deepEqual(offers.projection(),[]);assert.equal(l.hero.money,506);
    assert.throws(()=>act('rats','stop'));toggle(true);assert.equal(l.hero.money,506);
});

test('only clear days pay once, both ways of ending the arrangement survive reload',async()=>{
    for(const id of ['back','stop']){
        const l=life();toggle(true);steady(l);act('rats','teach');l.next();l.hunt();l.next();
        assert.equal(l.hero.money,500);l.flags.step=60;await spendAwayBank(2*DAY);l.reload();
        assert.equal(l.hero.money,506);assert.match(card('rats').text,/Gray.*2 days/);
        act('rats',id);l.reload();l.play(1);assert.equal(!!card('rats'),id==='back');
        l.play(7*DAY);assert.equal(l.hero.money,506);
    }
});

test('daily hunting plus a week of banked time never means quitting, refusal cannot teach',async()=>{
    const l=life();toggle(true);steady(l);act('rats','refuse');
    steady(l,'hunt',6);l.flags.step=60;assert.equal((await spendAwayBank('all')).consumed,7*DAY);
    assert.equal(card('rats'),undefined);l.play(5*DAY);
    assert.match(card('rats').text,/Red/);assert.throws(()=>act('rats','teach'));
    act('rats','close');await l.transfer();assert.equal(l.save().game.player.inventory[JSON.stringify({id:'Stale bread'})],2);
    l.play(15*DAY);assert.equal(card('rats'),undefined);assert.throws(()=>act('rats','close'));
});

test('only sales count, a promised day rolls through the bank, then a miss brings a different visit',async()=>{
    const l=life();toggle(true);l.sell('other');steady(l,'sell');act('sales','name');l.reload();
    assert.match(card('sales').text,/day 7/i);l.flags.step=60;await spendAwayBank(4*DAY);
    assert.match(card('sales').text,/day 10/i);l.next();l.sell();l.sell();await l.transfer();
    assert.equal(l.hero.money,500);assert.match(card('sales').text,/day 12/i);
    l.play(3*DAY);l.reload();assert.match(card('sales').text,/day 12/i);
    act('sales','ignore');l.play(12*DAY);assert.equal(card('sales'),undefined);
});

test('six kills count as one day, one visit per stop, a return resets it',()=>{
    const l=life();toggle(true);l.hunt(6);l.play(DAY*5);
    assert.match(card('rats').text,/6 wolf rats/);act('rats','ignore');l.play(2*DAY);
    assert.equal(card('rats'),undefined);l.hunt();l.play(21*DAY);assert.ok(card('rats'));
});

test('Tingen earns the offer through real copies, stops the bank once, pays the actual ledger',async()=>{
    const l=life({p:run(fresh(),'report_in'),place:'workroom'});toggle(true);
    l.flags.busy=true;steady(l,'copy');l.flags.busy=false;
    assert.equal((await spendAwayBank(30)).consumed,1);
    assert.match(card('copy').text,/5 days/);
    l.flags.step=20;assert.equal((await spendAwayBank(20)).consumed,20);
    act('copy','teach');l.next();l.flags.step=DAY;await spendAwayBank(2*DAY);await l.transfer();
    assert.match(card('copy').text,/2 days.*2 merit.*12 merit/);
    assert.equal(hostOver({state:l.root,external:{money:500},gameplay:l.save().game}).host.view().merit.balance,7);
});

for(const world of ['village','tingen']){
    const path='.local/systems-1223/later-'+world+'.json';
    test('actual older '+world+' evidence never estimates days',{skip:!existsSync(path)},()=>{
        const raw=JSON.parse(readFileSync(path,'utf8')),old=typeof raw==='string'?JSON.parse(raw):raw;
        const l=life({old,place:old['current location']});toggle(true);l.reload();
        if(world!=='village'){
            assert.equal(card('supper'),undefined);
            const h=life({old,place:home.place});toggle(true);
            for(let i=0;i<24&&!card('supper');i++)h.play(60);
        }
        if(world==='village'){
            l.play(DAY);
            assert.equal(offers.save().habits.rats.days,0);
            assert.match(card('well-count').text,/1,392 wolf rats/);
            assert.doesNotMatch(card('well-count').text,/17 days/);
        }else{
            assert.match(card('supper').text,/family.*[0-9]+ (days|evenings)/);
            assert.equal(offers.save().habits.supper.days,9);
        }
    });
}

test('the existing option controls the same return buttons, including a stale button and receipt',()=>{
    const l=life({place:'Cave'});steady(l);
    const element=tag=>({tagName:tag.toUpperCase(),dataset:{},children:[],setAttribute(){},
        append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},
        addEventListener(type,fn){this[type]=fn;}});
    const box=element('input');
    const doc={createElement:element,getElementById:id=>id==='options_counted_on'?box:null};
    const row=createReturnDigestRow({doc,markRead(){}});
    const all=n=>[n,...n.children.flatMap(all)];
    row.update(null);assert.equal(box.checked,false);
    box.checked=true;box.change();
    const teach=all(row.node).find(n=>n.dataset.returnAction==='teach');
    teach.click();assert.ok(all(row.node).some(n=>n.dataset.returnAction==='stop'));
    box.checked=false;box.change();teach.click();
    assert.ok(row.node.hidden);
    assert.ok(!all(row.node).some(n=>n.textContent?.includes('Gray')));
});

test('live waiting does not eat the thirty banked minutes and an earned invitation comes first',async()=>{
    const l=life({place:'Village'});l.play(90);
    assert.equal((await spendAwayBank(60)).consumed,30);
    const f={world:village,place:'Village',day:5,previous:5,now:5*DAY,levels,alive:true,free:true};
    const s=advanceOffers({schema:1,since:0,enabled:true,entries:[],habits:{rats:line(5)},terms:{}},AWAY_OFFERS,f,1);
    assert.deepEqual(offerCards(s,AWAY_OFFERS,f).map(c=>c.key),['rats']);
});

test('a kill before the clock step is dated at the strike, even on a save at midnight',()=>{
    const l=life();toggle(true);steady(l);act('rats','teach');l.next();
    l.play(DAY-1);l.strike();l.reload();l.play(1);
    assert.equal(offers.save().habits.rats.last,6);
    assert.equal(l.hero.money,500);
    l.play(DAY);assert.equal(l.hero.money,503);
});

test('no day count can be forged, and a company agreement cannot be turned into paid work',()=>{
    const l=life();toggle(true);steady(l,'sell');act('sales','name');
    const s=offers.save();s.habits.sales.days=15;
    assert.throws(()=>offers.validate(s));
    s.habits.sales.days=5;Object.assign(s.entries[0],{option:'teach',every:1,turns:3,from:6});
    assert.throws(()=>offers.validate(s));
});

test('a family evening rolls past skipped days and pays only once through the meeting',()=>{
    const f={world:tingen,...home,day:5,previous:5,now:5*DAY,levels,seed:8,alive:true,free:true};
    let s=advanceOffers({schema:1,since:0,enabled:true,entries:[],habits:{supper:line(5)},terms:{}},rows,f,1);
    s=chooseOffer(s,rows,f,'supper','name').next;
    const jump={...f,now:20*DAY,day:20,skip:true};
    s=advanceOffers(s,rows,jump,15*DAY);
    assert.equal(s.entries[0].due,21);
    const meet={...f,now:21*DAY+1200,day:21,previous:20,hour:20,place:rows.find(r=>r.key==='supper').home};
    s=advanceOffers(s,rows,meet,DAY+1200);
    const answer=chooseOffer(s,rows,meet,'supper','meet');
    assert.equal(answer.reward.amount,2);assert.equal(answer.choose.work,60);
    assert.throws(()=>chooseOffer(answer.next,rows,meet,'supper','meet'));
    assert.equal(answer.next.habits.supper.days,6);
    assert.equal(answer.next.entries[0].due,23);
});

test('a ten-day steady run on each route pays kept days without a stop',()=>{
    for(const r of rows){
        let s={schema:1,since:1,enabled:true,entries:[],habits:{},terms:{}};
        for(let day=1;day<=10;day++){
            const f={world:r.world,place:r.asks?.place,hour:20,day,previous:day-1,now:day*DAY,levels,seed:1,alive:true,free:true,acts:{[r.key]:1}};
            s=advanceOffers(s,rows,f,DAY);
            const [c]=offerCards(s,rows,f);
            if(day<3)assert.equal(c,undefined);
            if(day===3){assert.equal(s.entries[0].kind,'ask');s=chooseOffer(s,rows,f,r.key,'name').next;}
            if(day>=3)assert.equal(s.entries[0].kept,Math.floor((day-3)/2));
        }
    }
});

test('Dunstan counts the committed sale, never a purchase, a stale quote or another shop',()=>{
    const l=life();toggle(true);
    const k=JSON.stringify({id:'Stale bread'});
    function trade(vendorId,buy,stale=false) {
        const lot=[{item_key:k,count:1}];
        const quote={vendorId,region:'Village',buy:buy?lot:[],sell:buy?[]:lot,buyValue:buy?5:0,sellValue:buy?0:2};
        const payment=stageNativeTrade({state:l.root,owners:{player:{[k]:1},vendor:{[k]:2}},gameplay:{player:{inventory:{[k]:1}}},
            money:l.hero.money,market:{},itemLog:{},quote,currentQuote:stale?{...quote,buyValue:9}:quote,
            getItem:()=>({id:'Stale bread',saturates_market:false})});
        l.play(0,payment);
    }
    trade('villageTrader',true);trade('other',false);
    assert.throws(()=>trade('villageTrader',false,true));
    assert.equal(offers.save().habits.sales,undefined);
    for(let i=0;i<3;i++){assert.equal(card('sales'),undefined);if(i)l.next();trade('villageTrader',false);}
    assert.match(card('sales').text,/sold to Dunstan on 3 days/);
});

test('a resumed hunt clears the stop, another stop recalls the first answer',()=>{
    const l=life();toggle(true);steady(l,'hunt',3);l.play(5*DAY);
    const first=card('rats');act('rats','ignore');l.hunt();l.play(7*DAY);
    assert.notEqual(card('rats').text,first.text);assert.match(card('rats').text,/no answer/);
    l.hunt();assert.equal(card('rats'),undefined);
});

test('slower work, skipped days and an interrupted write do not create extra shares',()=>{
    const l=life();toggle(true);
    for(let i=0;i<5;i++){if(i)l.play(2*DAY);l.hunt();}
    assert.match(card('rats').actions.find(a=>a.id==='teach').label,/every 2 days/);
    act('rats','teach');l.next();l.next();assert.equal(l.hero.money,500);
    l.flags.fail=true;assert.throws(()=>l.next(),/Write/);l.flags.fail=false;
    assert.equal(l.hero.money,500);l.next();assert.equal(l.hero.money,503);
    l.next();assert.equal(l.hero.money,503);l.next();assert.equal(l.hero.money,506);
});

test('a bank spend which starts on a promised day moves the appointment even before midnight',async()=>{
    const l=life();toggle(true);steady(l,'sell');act('sales','name');l.play(2*DAY);
    assert.match(card('sales').title,/Day 7/);
    await spendAwayBank(1);l.reload();assert.match(card('sales').title,/Day 8/);
});

test('each return reports just that spend while the purse keeps both payments',async()=>{
    const l=life();toggle(true);steady(l);act('rats','teach');l.next();
    l.flags.step=60;
    await spendAwayBank(2*DAY);l.reload();assert.match(card('rats').text,/2 days.*6W/);
    await spendAwayBank(DAY);l.reload();assert.match(card('rats').text,/once.*3W.*1C 7W/);
    assert.equal(l.hero.money,509);
});

test('a fresh close and return banks a week without changing the live gap',async()=>{
    const l=life();toggle(true);steady(l);act('rats','refuse');
    bank.load({schema:1,bankedMinutes:0,remainderMs:0},{saved_at:'2026-12-01 00_00_00+0000'});
    l.flags.step=60;
    assert.equal(bank.projection().bankedMinutes,7*DAY);
    await spendAwayBank('all');l.reload();
    assert.equal(offers.save().terms.rats.gap,0);assert.equal(card('rats'),undefined);
});

test('the written opening also names each cost and gain',()=>{
    const l=life({place:'Village'});l.play(DAY);
    const buttons=card('well-count').actions;
    assert.deepEqual(buttons.map(a=>a.id),['sell','sign','skin','cart','buy']);
    for(const a of buttons){
        assert.match(a.label,/Costs /);
        assert.match(a.label,/Get |Gain |Collect |Clear /);
    }
});

test('a regular day pays more each time it is kept, a miss starts it again, and you can still name another day',()=>{
    for(const r of rows.filter(r=>!r.favor)){
        let f={world:r.world,place:r.asks?.place,hour:20,day:5,previous:5,now:5*DAY,levels,seed:1,alive:true,free:true};
        let s=advanceOffers({schema:1,since:0,enabled:true,entries:[],habits:{[r.key]:line(5)},terms:{}},rows,f,1);
        s=chooseOffer(s,rows,f,r.key,'name').next;
        const paid=[];
        const to=(day,acts)=>{
            f={...f,previous:day-1,day,now:day*DAY,acts};
            const next=advanceOffers(s,rows,f,DAY);
            paid.push(...habitGains(s,next,rows).map(g=>g.amount));
            s=next;
        };
        for(let day=6;day<=19;day++)to(day,day%2?{[r.key]:1}:{});
        assert.deepEqual(paid,[1,2,3,4,5,6,7].map(n=>Math.min(r.bonus*n,r.most)),r.key);
        assert.ok(r.most>=3*r.bonus);
        to(20,{});to(21,{});to(22,{});
        assert.equal(s.entries[0].kind,'late');
        const again=offerCards(s,rows,f)[0].actions.find(a=>a.id==='name');
        assert.match(again.label,/day 24/);
        s=chooseOffer(s,rows,f,r.key,'name').next;paid.length=0;
        to(23,{});to(24,{[r.key]:1});
        assert.deepEqual(paid,[r.bonus]);
    }
});

test('on the day you promised, someone expects you, until you come or call it off',()=>{
    const l=life();toggle(true);steady(l,'sell',3);
    const expected=()=>offers.projection('today');
    assert.deepEqual(expected(),[]);
    act('sales','name');assert.deepEqual(expected(),[],'not on the day you agree');
    l.next();assert.deepEqual(expected(),[]);
    l.next();assert.deepEqual(expected(),['Dunstan']);
    l.reload();assert.deepEqual(expected(),['Dunstan']);
    l.sell();assert.deepEqual(expected(),[],'you came');
    l.play(2*DAY);assert.deepEqual(expected(),['Dunstan']);
    act('sales','end');assert.deepEqual(expected(),[]);
    toggle(false);assert.deepEqual(expected(),[]);
});

test('a standing day can be called off, owes nobody after that, and People can name it while it stands',()=>{
    for(const r of rows){
        let f={world:r.world,place:r.asks?.place,hour:20,day:5,previous:5,now:5*DAY,levels,seed:1,alive:true,free:true};
        let s=advanceOffers({schema:1,since:0,enabled:true,entries:[],habits:{[r.key]:line(5)},terms:{}},rows,f,1);
        assert.deepEqual(standing(s,rows,f),[],'a question is no promise');
        s=chooseOffer(s,rows,f,r.key,'name').next;
        assert.deepEqual(standing(s,rows,f).map(d=>[d.who,d.by]),[[r.who,'you']]);
        assert.match(standing(s,rows,f)[0].label,/day 7/);
        assert.deepEqual(standing({...s,enabled:false},rows,f),[],'nothing stands while it is off');
        const off=offerCards(s,rows,f)[0].actions.find(a=>a.id==='end');
        assert.match(off.label,/Costs nothing.*stops asking/);
        s=chooseOffer(s,rows,f,r.key,'end').next;validateOffers(s,rows);
        assert.deepEqual(standing(s,rows,f),[]);
        for(let day=6;day<=20;day++){
            f={...f,previous:day-1,day,now:day*DAY,acts:day%2?{[r.key]:1}:{}};
            const next=advanceOffers(s,rows,f,DAY);
            assert.deepEqual(habitGains(s,next,rows),[]);s=next;
            assert.equal(s.entries[0].kind,'ask','a day called off is never late');
        }
    }
});

test('a second broken promise says it is the second',()=>{
    const r=rows.find(x=>x.key==='rats');
    let f={world:r.world,hour:20,day:5,previous:5,now:5*DAY,levels,seed:1,alive:true,free:true};
    let s=advanceOffers({schema:1,since:0,enabled:true,entries:[],habits:{rats:line(5)},terms:{}},rows,f,1);
    const seen=[];
    for(let n=0;n<2;n++){
        s=chooseOffer(s,rows,f,'rats','name').next;
        while(s.entries[0].kind!=='late'||s.entries[0].option){f={...f,previous:f.day,day:f.day+1,now:(f.day+1)*DAY,acts:{}};s=advanceOffers(s,rows,f,DAY);}
        validateOffers(s,rows);seen.push(offerCards(s,rows,f)[0].text);
    }
    assert.doesNotMatch(seen[0],/2 days you/);
    assert.match(seen[1],/That’s 2 days you’ve promised and missed/);
});

test('Melissa asks at her own table while people are up, and Dunstan at his counter',()=>{
    for(const key of ['supper','sales']){
        const r=rows.find(x=>x.key===key), ask=extra=>visit({[key]:line(5)},5,r.world,rows,extra).length;
        assert.equal(ask({place:r.asks.place,hour:20}),1);
        assert.equal(ask({place:'elsewhere',hour:20}),0);
        if(key==='supper')assert.equal(ask({place:r.asks.place,hour:4}),0);
    }
    assert.equal(visit({rats:line(5)},5,village,rows,{place:'elsewhere',hour:4}).length,1);
});


const today=()=>offers.projection('favor','villageTrader');
test('Dunstan says what is coming from the first day, and three kept days bring it',()=>{
    const l=life();toggle(true);steady(l,'sell',3);
    assert.match(card('sales').actions.find(a=>a.id==='name').label,/Keep 3 in a row and Dunstan buys as if his shelf were empty/);
    act('sales','name');assert.equal(today(),0);
    l.play(2*DAY);assert.equal(today(),0);l.sell();
    assert.match(card('sales').text,/You kept day 5\. .*Keep 2 more in a row/);
    l.play(2*DAY);l.sell();
    assert.match(card('sales').text,/on day 9\. That day he buys as if his shelf were empty/);
    assert.match(offers.projection('standing')[0].label,/day 9, full price for 20 things/);
    l.next();assert.equal(today(),0,'Not on the free day between');
    l.next();assert.equal(today(),20);
    l.sell('villageTrader',12);assert.equal(today(),8);l.reload();assert.equal(today(),8);
    l.sell('villageTrader',8);assert.equal(today(),0);
    assert.equal(l.hero.money,500,'He pays in the price, never on top of it');
    l.play(2*DAY);assert.equal(today(),20,'And again on the next kept day');
    toggle(false);assert.equal(today(),0);
});

test('a missed day ends it, says what you did instead, and reads differently the next time',()=>{
    const l=life();toggle(true);steady(l,'sell',3);act('sales','name');
    for(let i=0;i<3;i++){l.play(2*DAY);l.sell();}
    l.next();l.next();l.hunt();l.next();
    const first=card('sales').text;
    assert.match(first,/You promised day 11 and hunted wolf rats instead\. His price drops as you sell again\./);
    assert.equal(today(),0);
    act('sales','name');l.play(2*DAY);assert.equal(today(),0,'The run starts over');
    l.next();const second=card('sales').text;
    assert.notEqual(second.split(' You sold')[0],first.split(' You sold')[0]);
    assert.match(second,/2 days you’ve promised and missed/);
});

// A day agreed with Dunstan in Release 1, when he counted what you bought.
const bought={schema:1,since:0,enabled:true,entries:[{key:'shop',kind:'ask',n:5,days:5,gap:0,at:5*DAY,option:'name',chosen:5*DAY,due:7,kept:0}],
    habits:{shop:{n:5,days:5,first:1,last:5}},terms:{shop:{span:4,gap:0}}};
test('a day already agreed with Dunstan keeps its old terms, its history and its pay, until it is missed',async()=>{
    const l=life({time:{year:999,month:4,day:6,hour:8,minute:0,day_count:6},old:{expansion:createExpansionState(4),character:{money:500},enemy_killcount:{},awayOffers:structuredClone(bought),'current time':{year:999,month:4,day:6,hour:8,minute:0,day_count:6}}});
    const buy=()=>l.play(0,{boughtFrom:'villageTrader'});
    assert.match(card('shop').title,/Day 7/);assert.match(card('shop').text,/Buy something from Dunstan on day 7/);
    await l.transfer();assert.deepEqual(offers.save().entries,bought.entries);assert.deepEqual(offers.save().habits,bought.habits);
    l.next();const before=l.hero.money;buy();assert.equal(l.hero.money,before+2);assert.match(card('shop').title,/Day 9/);
    l.sell();l.next();l.sell();l.next();buy();l.sell();assert.equal(l.hero.money,before+6);
    assert.equal(offers.save().habits.sales.days,3,'Sales are counted beside it');assert.equal(card('sales'),undefined,'One agreement with him at a time');
    l.next();l.next();l.next();assert.match(card('shop').text,/You promised day 11 and/);
    assert.ok(!card('shop').actions.some(a=>a.id==='name'),'The old terms are not offered again');
    act('shop','close');l.sell();l.reload();
    assert.equal(offers.save().habits.shop,undefined);assert.match(card('sales').text,/sold to Dunstan on 4 days/);
});

test('days bought under the old rule are dropped, and nothing else is',()=>{
    const old={schema:1,since:0,enabled:true,entries:[{key:'shop',kind:'ask',n:5,days:5,gap:0,at:DAY}],
        habits:{shop:{n:5,days:5,first:1,last:5},rats:{n:4,days:2,first:1,last:2}},terms:{shop:{span:4,gap:0},rats:{span:1,gap:0}}};
    offers.validate(old);life();offers.load(old,null);
    assert.deepEqual(Object.keys(offers.save().habits),['rats']);assert.deepEqual(offers.save().entries,[]);
});

test('a card left unanswered holds other visitors for two days, then they come, and it can still be answered',()=>{
    const open={key:'rats',kind:'ask',n:10,days:5,gap:0,at:5*DAY+600};
    const waiting={schema:1,enabled:true,since:0,entries:[open],habits:{rats:line(5),sales:line(5)},terms:{}};
    const at=(day,state=waiting)=>advanceOffers(state,rows,{world:village,place:'Village',now:day*DAY+660,day,previous:day,
        acts:{},actsOn:{},levels,hour:11,seed:1,banked:false,free:true,alive:true,money:0,items:{}},1);
    const fresh=day=>({...waiting,habits:{rats:line(day),sales:line(day)}});
    assert.deepEqual(at(6,fresh(6)).entries.map(e=>e.key),['rats'],'one visitor at a time at first');
    assert.deepEqual(at(7,fresh(7)).entries.map(e=>e.key),['rats','sales'],'two days on, the next one comes');
    const cards=offerCards(at(7,fresh(7)),rows,{world:village,place:'Village',now:7*DAY+660,day:7,money:0,items:{},levels,alive:true,free:true});
    assert.ok(cards.find(c=>c.key==='rats').actions.some(a=>!a.disabled),'the old card still takes an answer');
});

function flaggedLesson(){
    let p=run(run(run(fresh(),'report_in'),'accept_allocation'),'ingest');
    p=wait(run(p,'merit_cold_room_watch'),60);
    p=wait(run(p,'merit_case_file_copy'),30);
    const x=hostOver(p),doCopy=id=>x.host.act('book.lotm.copy_file.'+id);
    doCopy('entrust');x.box.p=wait(x.box.p,10);doCopy('flag');doCopy('resume');
    x.box.p=wait(x.box.p,20);doCopy('submit');
    const l=life({p:x.box.p,place:'workroom'});toggle(true);
    l.flags.busy=true;steady(l,'copy');l.flags.busy=false;l.play(1);
    assert.match(card('copy').actions.find(a=>a.id==='teach').label,/flag/i);
    return l;
}
test('Bredt brings one doubtful file after the lesson and his own shift, then reports back',()=>{
    const l=flaggedLesson();
    act('copy','teach');
    const start=()=>hostOver({state:structuredClone(l.root),external:{money:500},gameplay:l.save().game});
    const watch=y=>{y.host.act('book.lotm.merit_cold_room_watch');y.box.p=wait(y.box.p,60);y.host.tick(60);};
    l.next();
    const early=start();watch(early);assert.ok(!early.host.view().bredt);
    l.next();l.reload();assert.ok(card('copy').text.includes('seven files'));
    for(const key of ['hale','bredt']){
        const y=start();assert.ok(!y.host.view().bredt);
        y.host.act('usual.start');
        y.box.p=wait(y.box.p,60);y.host.tick(60);y.host.continueDay();
        assert.match(y.host.view().usual.reason,/Bredt/);
        const z=hostOver(structuredClone(y.box.p),{planTime:m=>wait(y.box.p,m)});
        const before=z.host.view(),at=z.box.p.state.clock;
        assert.equal(before.bredt.choices.length,2);
        const away=hostOver(structuredClone(y.box.p));
        for(const place of ['lodging','workroom']){
            const walk=away.host.move('lotm.move.'+place);
            away.box.p=wait(away.box.p,walk.commitment.due-away.box.p.state.clock);
            assert.doesNotMatch(away.host.view().usual.reason,/has his answer/,'F7 unanswered file');
        }
        assert.equal(away.host.view().bredt.choices.length,2);
        const answer=()=>z.host.act('bredt.'+key);
        answer();assert.throws(answer);
        assert.match(z.host.view().usual.reason,/^Bredt has his answer\.$/);
        assert.equal(z.box.p.state.clock-at,key==='hale'?2:0);
        assert.equal(before.merit.balance-z.host.view().merit.balance,key==='bredt'?1:0);
        z.host.act('usual.drop');z.box.p=wait(z.box.p,DAY);watch(z);
        const report=z.host.view().bredt;
        assert.match(report.text,key==='hale'?/Hale/:/my name/);
        assert.equal(report.choices.length,0);
        z.box.p=wait(z.box.p,DAY);watch(z);assert.ok(!z.host.view().bredt);
    }
});

test('an unanswered lesson and a promised day stop work on the office calendar',()=>{
    let p=run(run(run(fresh(),'report_in'),'accept_allocation'),'ingest');
    p=wait(run(p,'merit_cold_room_watch'),60);
    const l=life({p,place:'workroom'});toggle(true);
    l.flags.busy=true;steady(l,'copy');l.flags.busy=false;l.play(1);
    function start(){
        const {host}=hostOver({state:l.root,external:{money:500},gameplay:l.save().game});
        host.act('usual.toggle.copy');host.act('usual.start');return host.view().usual.reason;
    }
    assert.match(start(),/answer/);
    act('copy','name');l.next();l.next();
    l.play(DAY-60);
    assert.match(start(),/promise/);
    assert.equal(offers.projection('office',59).promise,false);
    assert.equal(offers.projection('office',60).promise,true);
});

function promised(left){
    const p=wait(run(run(run(run(fresh(),'report_in'),'accept_allocation'),'ingest'),'merit_cold_room_watch'),60);
    const l=life({p,place:'workroom'});toggle(true);
    l.flags.busy=true;steady(l,'copy');l.flags.busy=false;l.play(1);
    act('copy','name');l.next();l.next();l.play(DAY-left);
    const x=hostOver({state:l.root,external:{money:500},gameplay:l.save().game});
    if(x.host.view().usual.order[0]==='copy')x.host.act('usual.up.watch');
    return {l,...x};
}
for(const left of [61,90,91])test('F1 Watch then Copy with '+left+' minutes left on Hale’s day',()=>{
    const {host,box,l}=promised(left);
    host.act('usual.start');
    assert.equal(box.p.state.simulation.jobs[0]?.commandId,'book.lotm.merit_'+(left>90?'cold_room_watch':'case_file_copy'));
    assert.deepEqual(host.view().usual.order,['watch','copy']);
    if(left===61){
        const before=host.view().merit.balance;
        l.commit(box.p);l.play(30);
        const y=hostOver({state:l.root,external:{money:l.hero.money},gameplay:l.save().game});
        assert.equal(y.host.view().merit.balance,before+2);
        assert.equal(offers.projection('office',31).promise,false);
        y.host.continueDay();
        assert.equal(y.box.p.state.simulation.jobs[0]?.commandId,'book.lotm.merit_cold_room_watch');
    }
});
test('F1 leave enough time to copy by hand',()=>{
    const {host,box}=promised(61);
    host.act('usual.toggle.copy');host.act('usual.start');
    assert.equal(box.p.state.simulation.jobs.length,0);
    assert.match(host.view().usual.reason,/promise.*copy/i);
});

test('F4 Release 2 gives the file back or stops the lesson',{skip:!process.env.RELEASE2},async()=>{
    const old=await import(process.env.RELEASE2+'/src/away_offers.js');
    const content=await import(process.env.RELEASE2+'/src/away_offers_content.js');
    const l=flaggedLesson();
    const oldState=await import(process.env.RELEASE2+'/src/expansion_engine.js');
    const helpers=await import(process.env.RELEASE2+'/tests/lotm_helpers.js');
    const {loadExpansionState}=await import('../src/expansion_engine.js');
    const through=p=>{
        const before=JSON.parse(JSON.stringify(p));
        const returned=oldState.loadExpansionState(before,helpers.registry);
        assert.deepEqual(loadExpansionState(JSON.parse(JSON.stringify(returned)),registry).actors.player,p.actors.player);
    };
    through(l.root);act('copy','teach');through(l.root);
    const beforeShift=offers.save(),e=beforeShift.entries.find(e=>e.key==='copy');assert.ok(e.flagLesson);
    l.next();through(l.root);l.next();through(l.root);
    const y=hostOver({state:l.root,external:{money:500},gameplay:l.save().game});
    y.host.act('book.lotm.merit_cold_room_watch');y.box.p=wait(y.box.p,60);through(y.box.p.state);
    for(const key of ['hale','bredt']){
        const z=hostOver(structuredClone(y.box.p),{planTime:m=>wait(y.box.p,m)});
        z.host.act('bredt.'+key);through(z.box.p.state);
        z.box.p=wait(z.box.p,DAY);z.host.act('book.lotm.merit_cold_room_watch');
        z.box.p=wait(z.box.p,60);through(z.box.p.state);
    }
    const frame={world:tingen,place:'workroom',free:true,alive:true,now:e.chosen+1,day:e.from-1,levels};
    for(const s of [offers.save(),beforeShift])for(const id of ['back','stop']){
        old.validateOffers(s,content.AWAY_OFFERS);
        const {next}=old.chooseOffer(s,content.AWAY_OFFERS,frame,'copy',id);
        offers.validate(next);offers.load(next);
        const entry=offers.save().entries.find(a=>a.key==='copy');
        assert.equal(entry.option,id);assert.equal(entry.flagLesson,undefined);
        if(id==='back'){
            const ended=old.chooseOffer(next,content.AWAY_OFFERS,frame,'copy','end').next;
            offers.validate(ended);offers.load(ended);
            assert.equal(offers.save().entries.find(a=>a.key==='copy').flagLesson,undefined);
        }
    }
});
