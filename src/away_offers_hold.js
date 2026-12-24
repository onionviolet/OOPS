// The person you taught can keep one thing back from a shift for a traveler who asked for it.
// The promise sits on their agreement. It ends once: bought, sold, or too late for the traveler.
import {natural,positive,object} from './basics.js';
import {moneyText} from './reveal_chain.js';
import {supplyMatches} from './traveler_supplies.js';

const DAY=1440;
const stamp=at=>[Math.floor(at%DAY/60),at%60].map(n=>String(n).padStart(2,'0')).join(':');
const dayOf=(f,at)=>f.day+Math.floor(at/DAY)-Math.floor(f.now/DAY);
const first=name=>name.split(' ')[0];
const price=r=>moneyText(r.hold.price,r.world);
const caught=e=>e.turns>e.hold.turns;
const kept=e=>!!e.hold && !e.hold.end && caught(e);
const leaving=(f,at)=>'leaves on day '+dayOf(f,at)+' at '+stamp(at);

export function validateHold(r,e,check) {
    const h=e.hold;
    if(h===undefined)return;
    check(r.hold && e.option==='teach' && object(h) && typeof h.who==='string' && h.who && typeof h.name==='string' && h.name);
    check(positive(h.until) && natural(h.turns) && h.turns<=e.turns);
    check(h.end===undefined || ['bought','sold','filled','late','none'].includes(h.end));
    check(!['bought','sold','late'].includes(h.end) || e.turns>h.turns);
}

/** Ends a promise whose traveler has gone or been helped another way. Returns the state it was given when nothing ends. */
export function settleHolds(s,rows,f) {
    let next=s;
    for(const r of rows){
        const e=r.hold && next.entries.find(e=>e.key===r.key);
        if(!e?.hold || e.hold.end)continue;
        const mender=f.menders?.find(m=>m.id===e.hold.who);
        const end=f.now>=e.hold.until ? caught(e)?'late':'none' : mender && !mender.open ? 'filled' : null;
        if(!end)continue;
        if(next===s)next=structuredClone(s);
        next.entries.find(o=>o.key===r.key).hold.end=end;
    }
    return next;
}

// The first day of theirs still to come. A day you worked yourself is not theirs.
function nextShift(e,l,f) {
    const from=Math.max(e.from,f.day,(l?.last??0)+1);
    return e.from+Math.ceil((from-e.from)/e.every)*e.every;
}

/** What the card says about the kept thing, and the buttons it adds. */
export function quoteHold(r,e,f,l) {
    const lines=[], actions=[], who=first(r.pupil), h=e.hold, item=r.hold.item.toLowerCase();
    if(h && !h.end){
        if(!caught(e))lines.push(who+' will hold the next pelt for you. '+h.name+' '+leaving(f,h.until)+'.');
        else{
            lines.push(who+' sold one of the last two pelts and kept the other for you. '+h.name+' '+leaving(f,h.until)+'.');
            actions.push({id:'buy',label:'Buy the '+item+' from '+who+'. Costs '+price(r)+'.'+(f.money<r.hold.price?' You have '+moneyText(f.money,r.world)+'.':'')+' You can give it to '+h.name+' or keep it.',
                disabled:f.money<r.hold.price,message:who+' hands you the pelt he kept back.'});
            actions.push({id:'sell',label:'Let '+who+' sell it. Costs nothing. '+h.name+' gets no pelt from him.',message:who+' takes the pelt to the buyer.'});
        }
        return {lines,actions};
    }
    if(h && ['late','none'].includes(h.end) && f.now<h.until+2*DAY)
        lines.push(h.name+' left on day '+dayOf(f,h.until)+'. '+(h.end==='late'?who+' sold the pelt he’d kept.':who+' had caught nothing to keep.'));
    const m=f.menders?.find(m=>m.open && !(h?.who===m.id && h.end==='bought'));
    if(!m || Object.keys(f.items??{}).some(key=>f.items[key].count>0 && supplyMatches(r.hold.goal,key)))return {lines,actions};
    const on=nextShift(e,l,f), here=on+1;
    if(m.leaves<=f.now+(here-f.day)*DAY-f.now%DAY){
        lines.push(m.name+' '+leaving(f,m.leaves)+', before '+who+'’s next pelt.');
        return {lines,actions};
    }
    actions.push({id:'hold',label:'Ask '+who+' to hold one '+item+' for '+m.name+'. Costs nothing now. He hunts on day '+on+' unless you do. From day '+here+' you can buy it for '+price(r)+'. '+m.name+' '+leaving(f,m.leaves)+'.',
        message:who+' nods. “One of the two, then.”',who:m});
    return {lines,actions};
}

// What they have in hand from their shifts. The kept thing is money only once it is bought or sold.
export const heldBack=(r,e)=>kept(e) ? r.hold.price : 0;

/** Applies one of the buttons above to a detached agreement. Returns false for anything else. */
export function answerHold(r,e,f,result) {
    const id=result.choose.id;
    if(id==='hold')e.hold={who:result.who.id,name:result.who.name,until:result.who.leaves,turns:e.turns};
    else if(id==='buy'){
        e.hold.end='bought';
        result.money=-r.hold.price;
        result.held={...r.hold.made,item:r.hold.item,count:1,key:'gray:'+f.now,born:f.now};
    }else if(id==='sell')e.hold.end='sold';
    else return false;
    return true;
}
