// HTP45 pilot (proposal, 2026-10-23): an owned home keeps its own clock ratio.
// Authored, not canon. Every dial is default / dial / in-world reason / cost; none is a world law.
// Home state is read-only here (AR3): the place clock and its larder live in their own slice.
import {registerDomain} from './domain_registry.js';
import {PERISHABLES,lifeOf,resultOf,readSpoilage,wordsFor,oldestFirst,inheritedSpent} from './spoilage.js';
const DAY=1440;
// Dials. ratio: default 1 (the world's clock); stilledRatio 0.25 at the Hearthside cottage because the
// old hearthstone holds slow hours when kept fed. Cost: upkeep per world day paid up front, an
// offering to reopen, and a settling fee to release it cleanly. Lapse is the consequence of neglect.
export const PLACE_DIALS=Object.freeze({cottage:{label:'Hearthside cottage',ratio:1,stilledRatio:.25,upkeepPerDay:2,maxDays:7,releasePerOwedDay:1,reopenOffering:4,sandglassPrice:3,
    why:'The hearthstone slows the room only while it is fed; unfed, the hours it withheld come back together.'}});
// Shelf life is measured in the place's own minutes. The spoilage owner (ITM8, src/spoilage.js) holds lives, quality and results;
// this place is a storage that slows it (stilled ratio) and keeps the spent age on its own clock.
export const SHELF_LIFE=Object.freeze(Object.fromEntries(Object.entries(PERISHABLES).map(([id,v])=>[id,v.life])));
export const OBSERVER_ROUTES=Object.freeze({
    present:'Standing in the place: you see the larder\'s condition and whether the hearth keeps slow hours, not by how much.',
    sandglass:'Standing in the place with a timekeeping means (a sand glass against the world): the ratio, owed hours and larder ages.'});
let state=null,ports;
const fresh=()=>({schema:1,places:{}});
const cur=()=>state||fresh();
const isNat=n=>Number.isSafeInteger(n)&&n>=0;
const duration=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const localAge=p=>p.age+(p.remainder??0);
function addAge(p,minutes){const age=localAge(p)+minutes;p.age=Math.floor(age);p.remainder=age-p.age;}
const newPlace=(id,clock)=>({id,status:'open',ratio:PLACE_DIALS[id].ratio,at:clock,age:0,remainder:0,drift:0,stilledUntil:null,larder:[]});
// A flat custody receipt rides the exact native key; native inventory still owns counts.
// This preserves shelf history on supported transfers, without imposing general food decay.
export function readShelfHistory(key,now=Number.MAX_SAFE_INTEGER){
    const item=JSON.parse(key),h=item.hearthShelf;
    if(h===undefined)return null;
    if(!h||h.schema!==1||Object.keys(h).some(k=>!['schema','spent','at'].includes(k))||
        !Object.hasOwn(SHELF_LIFE,item.id)||!duration(h.spent)||!isNat(h.at)||h.at>now)throw Error('Invalid hearth shelf history.');
    return h;
}
const shelfKey=(key,spent,at)=>JSON.stringify({...JSON.parse(key),hearthShelf:{schema:1,spent,at}});
// BDT35: a cooked product carries its inputs' spent share on the same receipt (this domain owns it).
// consumed: [{item_key,count}] as the recipe actually spent them; clock: the expansion clock the receipt is read against.
// A product cooked only from goods with no timer stays a plain key, like any held good (no general food decay).
export function madeKey(resultKey,consumed,{clock,freshStart}={}){
    if(lifeOf(resultKey)===null)return resultKey;
    const rows=consumed.map(r=>{const h=r.item_key.startsWith('{')?readShelfHistory(r.item_key,clock):null;return {key:r.item_key,count:r.count,spent:h?h.spent+clock-h.at:0};});
    const spent=inheritedSpent(rows,resultKey,{freshStart});
    return spent>0?shelfKey(resultKey,spent,clock):resultKey;
}
export function validatePlaceClocks(s){
    if(s==null)return;
    const ok=c=>{if(!c)throw Error('Place clocks: invalid slice');};
    ok(s.schema===1&&s.places&&typeof s.places==='object'&&(s.sandglass===undefined||typeof s.sandglass==='boolean'));
    for(const [id,p] of Object.entries(s.places)){
        ok(PLACE_DIALS[id]&&p.id===id&&['open','stilled','closed'].includes(p.status));
        ok(isNat(p.at)&&isNat(p.age)&&duration(p.drift)&&duration(p.remainder??0)&&(p.remainder??0)<1&&p.ratio>0&&p.ratio<=1&&(p.stilledUntil===null||isNat(p.stilledUntil))&&Array.isArray(p.larder));
        ok((p.status==='stilled')===(p.stilledUntil!==null));
        ok(p.status!=='stilled'||p.at<=p.stilledUntil);
        for(const r of p.larder){
            ok(typeof r.key==='string'&&isNat(r.count)&&r.count>0&&duration(r.born)&&r.born<=localAge(p)&&duration(r.priorAge??0));
            readShelfHistory(r.key,p.at);
        }
    }
}
// Settle one place to world time `now`. Pure: returns a new place. The clock never runs backwards.
export function settlePlace(place,now){
    const p=structuredClone(place);if(now<=p.at)return p;
    if(p.status==='stilled'){
        const end=Math.min(now,p.stilledUntil),dt=end-p.at,inside=dt*p.ratio;
        addAge(p,inside);p.drift+=dt-inside;p.at=end;
        if(now>p.stilledUntil){ // upkeep ran out: the place closes and the withheld hours come back at once
            addAge(p,p.drift);p.drift=0;p.status='closed';p.ratio=1;p.stilledUntil=null;p.rushed=true;
            addAge(p,now-p.at);p.at=now;
        }
    }else{addAge(p,now-p.at);p.at=now;}
    return p;
}
const spentAge=(p,r)=>localAge(p)-r.born+(r.priorAge??0);
// Shelf goods are the per-portion perishables only (ITM8). A shared-lot perishable (spoilage.js PERISHABLE_LOTS) has a life too but
// no per-portion age and may have no result, so `lifeOf` alone is not the shelf's test (WIN3, 2026-11-10). A row whose good has no
// shelf life any more (a dial changed under a save) reads as keeping by no clock instead of breaking the panel; it is returned as is.
const shelfGood=key=>{try{return Object.hasOwn(PERISHABLES,JSON.parse(key).id);}catch{return false;}};
const shelfRead=(key,spent)=>shelfGood(key)?readSpoilage(key,spent):{life:null,spent,left:null,state:'keeps',result:null};
const larderRows=p=>oldestFirst(p.larder,r=>spentAge(p,r)).map(r=>({key:r.key,count:r.count,read:shelfRead(r.key,spentAge(p,r))})).map(r=>({...r,spent:r.read.spent,spoiled:r.read.state==='spoiled'}));
function plan(request){
    const c=ports.read(),dial=PLACE_DIALS[request.place],bad=m=>{throw Error(m);};
    if(!dial)bad('That place has no clock of its own.');
    if(!c.owned.includes(request.place))bad('Only an owned place keeps its own clock.');
    const s=cur(),next=structuredClone(s);
    const p=settlePlace(next.places[request.place]||newPlace(request.place,c.clock),c.clock);next.places[request.place]=p;
    const out={next,cost:{money:0,items:[]},message:''};
    switch(request.type){
    case 'still':{ // spend time: keep the hearth slow for N world days, paid up front
        const days=request.days;if(!Number.isInteger(days)||days<1||days>dial.maxDays)bad(`Feed the hearth for 1 to ${dial.maxDays} days.`);
        if(p.status==='closed')bad('The land-spirit has closed this hearth. Make the reopening offering first.');
        if(p.status==='stilled')bad('The hearth is already slow; release it before feeding it again.');
        p.status='stilled';p.ratio=dial.stilledRatio;p.stilledUntil=c.clock+days*DAY;p.at=c.clock;out.cost.money=days*dial.upkeepPerDay;
        out.message=`The hearthstone is fed for ${days} day${days>1?'s':''}. Hours inside now pass slowly.`;break;}
    case 'release':{
        if(p.status!=='stilled')bad('The hearth is not slowed.');
        const owed=Math.ceil(p.drift/DAY);out.cost.money=owed*dial.releasePerOwedDay;
        p.status='open';p.ratio=dial.ratio;p.stilledUntil=null;p.drift=0;
        out.message=owed?`You settle ${owed} owed day${owed>1?'s':''} with the hearthstone. The hours return gently.`:'The hearth returns to the world\'s pace; nothing was owed.';break;}
    case 'reopen':{
        if(p.status!=='closed')bad('The hearth is not closed.');
        p.status='open';p.rushed=false;out.cost.money=dial.reopenOffering;out.message='The land-spirit accepts the offering and lets the hearth open.';break;}
    case 'sandglass':{ // in-world way to the numeric route: buy a sand glass at the cottage, then read it against the hearth
        if(next.sandglass)bad('You already keep a sand glass here.');
        next.sandglass=true;out.cost.money=dial.sandglassPrice;out.message='You buy a small sand glass and set it on the mantel. It runs at the world\'s pace, so it can be read against the hearth.';break;}
    case 'store':{
        if(p.status==='closed')bad('The land-spirit has closed this hearth; the larder refuses new goods.');
        if(!shelfGood(request.key))bad('That keeps by no clock here; use ordinary storage.');
        if(!(c.inventory[request.key]>0))bad('You are not carrying that.');
        const history=readShelfHistory(request.key,c.clock),priorAge=history?history.spent+c.clock-history.at:0;
        const row=p.larder.find(r=>r.key===request.key&&r.born===localAge(p)&&(r.priorAge??0)===priorAge);
        if(row)row.count++;else p.larder.push({key:request.key,count:1,born:localAge(p),priorAge});
        out.cost.items.push({key:request.key,delta:-1});out.message='One portion is set on the hearth shelf.';break;}
    case 'take':{
        const oldest=oldestFirst(p.larder.filter(r=>r.key===request.key),r=>spentAge(p,r))[0]; // oldest portion first (ITM8)
        if(!oldest)bad('Nothing like that is on the shelf.');
        const i=p.larder.indexOf(oldest),r=oldest,spent=spentAge(p,r),read=shelfRead(r.key,spent),gone=read.state==='spoiled';
        if(--r.count===0)p.larder.splice(i,1);
        // Spoiled goods become their declared result, not nothing (ITM3, ITM22).
        out.cost.items.push(gone?{key:JSON.stringify({id:resultOf(r.key)}),delta:1}:{key:shelfKey(r.key,spent,c.clock),delta:1});
        out.message=gone?'It spoiled on the shelf; you carry out the rot.':'You take the portion back, still good.';out.spoiled=gone;break;}
    default:bad('Unknown place-clock action.');
    }
    if(c.money<out.cost.money)bad(`Costs ${out.cost.money} coins; you have ${c.money}.`);
    out.request=request;out.clock=c.clock;out.money=c.money;return out;
}
export const quotePlaceClock=request=>{const q=plan(request);return {request,clock:q.clock,money:q.money,cost:q.cost,message:q.message};};
export function executePlaceClock(quote){
    const q=plan(quote.request);
    if(q.cost.money!==quote.cost.money||JSON.stringify(q.cost.items)!==JSON.stringify(quote.cost.items)||q.clock!==quote.clock)throw Error('The terms changed; ask again.');
    ports.settle({money:-q.cost.money,items:q.cost.items,state:q.next}); // atomic; throws before publication on failure
    state=q.next;ports.log?.(q.message);return q;
}
// Observer-safe projection (AR8): nothing without a route; the world clock is never shown here.
export function projectPlaceClock(placeId,route){
    const c=ports.read(),dial=PLACE_DIALS[placeId];
    if(!dial||!c.owned.includes(placeId))return {visible:false};
    if(!(route in OBSERVER_ROUTES)||c.location!==dial.label||(route==='sandglass'&&!(cur().sandglass||c.observerMeans?.includes('sandglass'))))return {visible:false,reason:'You have no way to read this place from here.'};
    const s=cur().places[placeId];if(!s)return {visible:true,route,lines:['The hearth keeps the world\'s hours.']};
    const p=settlePlace(s,c.clock),lines=[];
    lines.push(p.status==='stilled'?'The hearth keeps slow hours.':p.status==='closed'?'The hearth is closed; the land-spirit withholds it.':'The hearth keeps the world\'s hours.');
    if(p.rushed)lines.push('The withheld hours came back together; the shelf shows it.');
    if(route==='sandglass')lines.push(`Ratio ${p.ratio} to the world; ${p.drift} minutes owed.`);
    for(const r of larderRows(p))lines.push(`${r.count} ${JSON.parse(r.key).id} stored, ${r.read.state==='keeps'?'keeping by no clock here':wordsFor(r.read)}${route==='sandglass'&&r.read.life!==null?` (${Math.floor(r.spent)} of ${r.read.life} min spent)`:''}`);
    return {visible:true,route,lines};
}
export const placeClockState=()=>state;
let panelHook=null,refreshHook=null;
export function configurePlaceClock(operations){ports=operations;panelHook=operations.mountPanel||null;refreshHook=operations.refresh||null;}
registerDomain({id:'placeClocks',initialState:fresh,save:()=>state||undefined,
    ownsItemKey:key=>{if(!key.startsWith('{')||JSON.parse(key).hearthShelf===undefined)return false;readShelfHistory(key);return true;},
    validate:(slice,envelope)=>{
        validatePlaceClocks(slice);
        const walk=value=>{if(!value||typeof value!=='object')return;for(const [key,row]of Object.entries(value)){if(key.startsWith('{'))readShelfHistory(key,envelope.expansion?.clock);walk(row);}};
        walk(envelope.inventories);
    },load:slice=>{state=slice?structuredClone(slice):null;},
    commands:{quote:quotePlaceClock,execute:executePlaceClock},projection:projectPlaceClock,
    refresh:()=>{refreshHook?.();},panels:[()=>{panelHook?.();}]});
