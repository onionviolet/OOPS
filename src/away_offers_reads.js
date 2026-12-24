// Two shared rules that sit beside the well and the routines, off until asked for.
// Terms on an order: odds, material cost, days and the word given.
// A rule posted at a place: passers, wear, the kind of rule and who mends.
// Everything is a pure read of the stored terms and the played day, so nothing rerolls.
import {moneyText} from './reveal_chain.js';
import {readItemKey} from './inventory_key.js';
import {formatDuration} from './number_format.js';
import {natural,object,positive} from './basics.js';

const DAY=24*60;
const clamp=n=>Math.min(100,Math.max(0,n));
const WORDS=['promise','try','bring','no'];

export function orderTerms(row,maker,kept=0){
    const trust=1+Math.min(kept,3)/10, pay=rate=>Math.round(maker.cost*rate*trust);
    return {
        promise:{pay:pay(1.75),forfeit:Math.round(maker.cost*.75),days:row.days},
        try:{pay:pay(1.4),days:row.days*2},
        bring:{pay:pay(.35),days:row.days*2},
        no:{pay:0,days:0}
    };
}

// pull: how many still come. A charge and a lock keep some away, free draws more.
export const ruleKinds={charge:{pull:.6},turns:{pull:1},free:{pull:1.3},shut:{pull:.5}};
const newPlace=()=>({cond:70,days:0,paid:0,gifts:0,regard:0,turnsDue:0,passers:0,score:0,lastGift:0,owing:false});

// One day of wear and mending, then the lead's own visit if they are there.
export function settlePlace(row,kind,before,{here=false,money=Infinity}={}){
    const p={...newPlace(),...before};
    p.days++;
    p.passers=Math.round(row.use*ruleKinds[kind].pull*(.5+p.cond/200));
    const mend={charge:p.passers*row.jar,turns:p.owing?row.turnMend/2:row.turnMend,free:0,shut:row.sweep*p.passers}[kind];
    const was=p.cond;
    if(was>=30)p.score+=p.passers; // Thanks gather with the people a working place serves.
    p.cond=clamp(Math.round(p.cond-p.passers*row.wear+mend));
    if(was>=30 && p.cond<30)p.regard-=2;
    if(kind==='turns' && p.days%row.turnEvery===0){
        if(p.owing)p.regard--;
        p.owing=true;p.turnsDue++;
    }
    return here?visit(row,kind,p,money):p;
}
function visit(row,kind,before,money){
    const p={...before};
    if(kind==='charge'){
        if(money<row.fee)return p;
        p.paid+=row.fee;
    }
    if(p.cond>=30 && p.score>=row.thanksAt){p.gifts++;p.score=0;p.lastGift=p.days;}
    return p;
}

export const takeTurn=p=>({...p,owing:false,cond:clamp(p.cond+25),regard:p.regard+1});
const open=e=>e.read==='rule' && !e.option || e.read==='order' && !e.option || e.asking===true;
// A card on screen waiting for an answer. One that its switch hides holds nobody up.
export const unansweredRead=e=>!!e.read && open(e);
// After two days it stays open to answer, and other people come anyway.
const HOLD=2*24*60;
export const holdsUp=(e,now)=>!e.option && now-e.at<HOLD;
export const pendingCard=(state,e,now)=>now-e.at<HOLD && (e.read ? !!state.reads && open(e) : !e.option && (!e.kind || !!state.enabled));
const running=e=>['promise','try','bring'].includes(e.option) && !e.result;
const atPlace=(row,f)=>f.place===row.place;
const openHours=(row,kind,f)=>kind!=='shut' || f.hour>=row.hours[0] && f.hour<row.hours[1];

// Days spent switched off are not days: deadlines and wear pick up where they stopped.
export function switchReads(state,on,day){
    const next={...structuredClone(state),reads:on};
    if(!on){if(state.reads)next.paused=day;return next;}
    const off=day-(state.paused??day);
    delete next.paused;
    for(const e of next.entries){
        if(!e.read)continue;
        if(e.due!==undefined)e.due+=off;
        if(e.end!==undefined)e.end+=off;
        if(e.day!==undefined)e.day+=off;
    }
    return next;
}

export function validateRead(row,e,check){
    check(e.read===row.read);
    if(e.option!==undefined)check(natural(e.chosen) && e.chosen>=e.at);
    if(row.read==='order'){
        check(e.option===undefined || WORDS.includes(e.option));
        check(natural(e.kept) && (e.paid===undefined || natural(e.paid)));
        check(e.terms===undefined ? !running(e) : object(e.terms) && natural(e.terms.pay) && natural(e.terms.days) && natural(e.terms.forfeit??0));
        check(running(e) ? natural(e.due) : true);
        check(e.result===undefined ? e.end===undefined : ['done','missed','refused'].includes(e.result) && natural(e.end));
    }else{
        check(e.option===undefined || Object.hasOwn(ruleKinds,e.option));
        check(e.asking===undefined || e.asking===true);
        if(e.option){
            const p=e.place;
            check(natural(e.day) && object(p) && natural(p.cond) && p.cond<=100 && typeof p.owing==='boolean' && Number.isInteger(p.regard));
            check(['days','paid','gifts','turnsDue','passers','score','lastGift'].every(k=>natural(p[k])));
        }
        check(e.used===undefined || positive(e.used) || e.used===0);
    }
}

// Catches up whole days, so many at once and one by one agree. Banked days are lived
// by the place but never count as the lead standing at it.
export function settleReads(state,rows,f){
    if(!state?.reads)return state;
    let next=state, money=f.money;
    const edit=i=>{if(next===state)next=structuredClone(state);return next.entries[i];};
    state.entries.forEach((old,i)=>{
        const row=old.read && rows.find(r=>r.key===old.key);
        if(!row || row.world!==f.world)return;
        if(row.read==='order'){
            if(!running(old) || f.day<=old.due)return;
            const e=edit(i);
            e.result='missed';e.end=f.day;
            e.paid=Math.min(e.terms.forfeit??0,money);money-=e.paid;
            return;
        }
        if(!old.option)return;
        const here=!f.banked && atPlace(row,f) && openHours(row,old.option,f) && old.used!==f.day;
        const passed=Math.max(0,f.day-old.day);
        if(!passed && !here)return;
        const e=edit(i);
        for(let n=0;n<Math.min(passed,60);n++)e.place=settlePlace(row,e.option,e.place);
        e.day=Math.max(e.day,f.day);
        if(here){
            const paid=e.place.paid;
            e.place=visit(row,e.option,e.place,money);
            money-=e.place.paid-paid;
            e.used=f.day;
        }
        if(e.place.cond<=0)e.asking=true;
    });
    return next;
}

function returns(row,e){
    if(e.option==='no')return row.again*2;
    if(e.result==='done')return row.again;
    if(e.result==='missed' && e.option==='try')return row.again*2;
    return null;
}
// One new asker at a time, and only where they stand.
export function openRead(state,rows,f){
    if(!state?.reads || !f.free || !f.alive || state.entries.some(e=>pendingCard(state,e,f.now)))return state;
    for(const row of rows){
        if(!row.read || row.world!==f.world || !atPlace(row,f))continue;
        if(row.read==='order' && !f.maker?.[row.key])continue;
        const e=state.entries.find(x=>x.key===row.key);
        let kept=0;
        if(e){
            const after=row.read==='order' && returns(row,e);
            if(!after || f.day<e.end+after)continue;
            kept=e.kept+(e.result==='done'?1:0);
        }else{
            if(row.toldBy){
                const first=state.entries.find(x=>x.key===row.toldBy);
                if(!(first && (first.kept>0 || first.option==='promise' && first.result==='done' && f.day>first.end)))continue;
            }
            if(f.now-(state.asked??state.since)<row.wait)continue;
        }
        const entry={key:row.key,at:f.now,read:row.read,...(row.read==='order'?{kept}:{})};
        return {...state,asked:f.now,entries:[...state.entries.filter(x=>x.key!==row.key),entry]};
    }
    return state;
}

// Stops once when the card arrives, and once on the last day of an open order.
export function readStops(row,e,f,elapsed){
    if(unansweredRead(e))return f.now-elapsed<e.at && f.now>=e.at;
    const before=f.day-(Math.floor(f.now/DAY)-Math.floor((f.now-elapsed)/DAY));
    return row.read==='order' && running(e) && before<e.due && f.day>=e.due;
}

const percent=n=>Math.round(n*100)+' in 100';
const list=need=>Object.entries(need).map(([id,n])=>n+' × '+id.toLowerCase()).join(' and ');
const state=c=>c>=75?'in good repair':c>=45?'getting worn':c>0?'close to failing':'broken';
const crowd=n=>n>=10?'Plenty of people use it.':n>=6?'People come and go.':n>0?'Few people bother now.':'Nobody is using it.';

/** An order still owed, for lists of who owes whom. A posted rule binds the place, so it stays off them. */
export const readPromise = (row,e) => row.read==='order' && e.option && running(e) ?
    {who:row.who, by:'you', label:'bring '+row.thing+' by day '+e.due} : null;

function orderQuote(row,e,f,add,lines){
    const maker=f.maker?.[row.key], money=n=>moneyText(n,row.world);
    if(!e.option){
        if(!maker)return;
        const t=orderTerms(row,maker,e.kept), by=n=>'within '+n+' days';
        lines.push(row.text,'It takes '+list(maker.need)+', and your odds at the bench are '+percent(maker.chance)+' a try.');
        if(e.kept)lines.push('You’ve delivered for '+row.who+' before, so the pay is better.');
        add('promise','Promise it.',
            `Get ${money(t.promise.pay)} if it’s here ${by(t.promise.days)}. Miss that and you pay ${money(t.promise.forfeit)}, and ${row.who} stops asking.`,
            {word:'promise',terms:t.promise,message:row.say.promise});
        add('try','Say you’ll try.',
            `Get ${money(t.try.pay)} if it’s here ${by(t.try.days)}. A miss costs only what you used.`,
            {word:'try',terms:t.try,message:row.say.try});
        add('bring','Ask for the materials.',
            `You get ${list(maker.need)} now and ${money(t.bring.pay)} for the work, ${by(t.bring.days)}. If it fails, the loss is ${row.who}’s, and there’s no second bundle.`,
            {word:'bring',terms:t.bring,gifts:Object.entries(maker.need).map(([item,count])=>({item,count})),message:row.who+' hands over the bundle.'});
        add('no','Say no.','Keep your time. '+row.who+' looks elsewhere.',{word:'no',message:row.say.no});
        return;
    }
    if(running(e)){
        const word={promise:'You promised.',try:'You said you’d try.',bring:'You took the materials.'}[e.option];
        const item=maker?.makes ?? '';
        lines.push(`${word} ${row.who} wants ${row.thing} by the end of day ${e.due}, for ${money(e.terms.pay)}.`,
            e.terms.forfeit?`Missing it costs you ${money(e.terms.forfeit)}.`:'');
        const key=Object.keys(f.items).find(k=>readItemKey(k)?.id===item);
        add('give',`Hand over the ${row.noun}.`,
            !atPlace(row,f)?`Take it to ${row.who} at ${row.place}.`:!key?'You don’t have one yet.':`Get ${money(e.terms.pay)}.`,
            {give:true,spend:key,pay:e.terms.pay,message:row.done},!atPlace(row,f) || !key);
        return;
    }
    if(f.day<=e.end || f.day>e.end+3)return;
    lines.push(e.option==='no'?row.elsewhere:e.result==='done'?row.done:row.missed,
        e.paid?`It cost you ${money(e.paid)}.`:'');
}

function ruleQuote(row,e,f,add,lines){
    const money=n=>moneyText(n,row.world);
    if(!e.option || e.asking){
        lines.push(e.option?row.again:row.text,row.why);
        const effect={
            charge:`You pay ${money(row.fee)} each day you use ${row.thing}. Fewer people come, and the takings mend it.`,
            turns:`No coin. You owe ${formatDuration(row.turnWork)} of mending every ${row.turnEvery} days, and a missed turn gets noticed.`,
            free:`Nothing to pay or do. More people come, and it may wear out.`,
            shut:`Nothing to pay. Fewer come, it lasts, and you can’t use it late either.`
        };
        for(const kind of Object.keys(ruleKinds))add(kind,row.kinds[kind],effect[kind],{kind,message:row.posted});
        return;
    }
    const p=e.place;
    lines.push(`Posted by you: ${row.kinds[e.option]}`,`${row.thing[0].toUpperCase()+row.thing.slice(1)} is ${state(p.cond)}.`,p.passers?crowd(p.passers):'');
    if(p.paid)lines.push(`You’ve paid ${money(p.paid)} so far.`);
    if(p.gifts && p.days-p.lastGift<=1)lines.push(row.thanks);
    if(p.regard<0)lines.push('People remember who chalked this up.');
    if(e.option==='turns' && p.owing)
        add('turn','Take your turn mending.',`Costs ${formatDuration(row.turnWork)}. ${row.thing[0].toUpperCase()+row.thing.slice(1)} gets better.`,
            {turn:true,choose:{work:row.turnWork},message:row.mended},!atPlace(row,f));
    add('change','Ask to change the rule.',`${row.who} puts the question again. The old rule holds until you answer.`,{change:true,message:row.hear},!atPlace(row,f));
}

export function quoteRead(row,e,f){
    const actions=[],lines=[];
    const add=(id,label,note,result,disabled=false)=>actions.push({id,label:label+' '+note,disabled:!f.free||disabled,result});
    (row.read==='order'?orderQuote:ruleQuote)(row,e,f,add,lines);
    if(!lines.length)return null;
    if(!f.free && actions.length)lines.push('Finish what you’re doing first.');
    return {key:row.key,idea:row.idea,title:row.title,pending:unansweredRead(e),text:lines.filter(Boolean).join(' '),actions};
}

export function answerRead(row,e,f,r){
    if(r.word){
        e.option=r.word;e.chosen=f.now;
        if(r.word==='no'){e.result='refused';e.end=f.day;}
        else{e.terms=r.terms;e.due=f.day+r.terms.days;}
    }
    if(r.give){e.result='done';e.end=f.day;r.money=r.pay;}
    if(r.kind){
        const same=e.option===r.kind && e.place?.cond>0;
        e.option=r.kind;e.chosen=f.now;delete e.asking;
        if(same)return; // The same rule on the same day is no new day: today's coin and any turn you owe both stand.
        if(e.used!==f.day)delete e.used;
        e.day=f.day;
        e.place={...newPlace(),...(e.place?{cond:Math.max(40,e.place.cond),paid:e.place.paid,gifts:e.place.gifts,regard:e.place.regard,turnsDue:e.place.turnsDue,owing:e.place.owing}:{})};
    }
    if(r.turn)e.place=takeTurn(e.place);
    if(r.change)e.asking=true;
}

// What settling or a turn moved since the last saved slice.
export function readGains(before,after,rows){
    const gains=[];
    for(const e of after?.entries??[]){
        const row=e.read && rows.find(r=>r.key===e.key);
        if(!row)continue;
        const old=before?.entries.find(x=>x.key===e.key && x.at===e.at);
        if(row.read==='order'){
            const lost=(e.paid??0)-(old?.paid??0);
            if(lost)gains.push({money:-lost});
            continue;
        }
        const now=e.place,was=old?.place;
        if(!now)continue;
        const gifts=now.gifts-(was?.gifts??0),paid=now.paid-(was?.paid??0),regard=now.regard-(was?.regard??0);
        const money=(row.gift.money??0)*gifts-paid;
        if(money)gains.push({money});
        if(gifts && row.gift.item)gains.push({item:row.gift.item,count:row.gift.count*gifts});
        if(regard && row.region)gains.push({regard,region:row.region});
    }
    return gains;
}
