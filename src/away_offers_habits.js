// One record per act, one current agreement per row in awayOffers.entries.
// Dates are actual played days. Only the gaps between them discount banked
// crossings and story jumps. A report is a read of paid work, never a payout.
import {hashStreamSeed} from './hash_rng.js';
import {natural,positive,object} from './basics.js';
import {moneyText} from './reveal_chain.js';
import {formatDuration} from './number_format.js';
import {holdsUp,pendingCard} from './away_offers_reads.js';
import {answerHold,heldBack,quoteHold,settleHolds,validateHold} from './away_offers_hold.js';

// How many days of the same work make someone count on it. Five kept the Village silent for a new life's first week.
const ASK_DAYS = 3;
const days = n => n === 1 ? '1 day' : n+' days';
const lower = text => text[0].toLowerCase()+text.slice(1);
const count = n => n.toLocaleString('en-US');
const money = (r,n) => r.currency ? n+' '+r.currency : moneyText(n,r.world);
const qualified = (r,f) => !r.skill || f.levels[r.key] >= 3;
const active = (rows,f) => rows.filter(r=>r.habit && r.world===f.world);
const covering = e => e?.option==='teach';
const named = e => e?.option==='name' || e?.option==='back';
const agreement = (s,r) => s.entries.find(e=>e.key===r.key);
/** Terms no longer offered, still owed to someone who agreed to them: a kept day, or a missed one not yet answered. */
export const stillOwed = e => named(e) || (e?.kind==='late' && !e.option);
const usual = (l,t) => l.days>1 ? Math.max(1,(t.span ?? l.last-l.first)/(l.days-1)) : 1;
// The nth day kept in a row. A miss ends the run, so the next promise starts low.
// A row with a favour pays no coins: the person does something only they can.
const dayPay = (r,n) => r.favor ? 0 : Math.min(r.bonus*n,r.most);
// The day that earns the favour already has it, so three kept days show it.
const favored = (r,kept) => !!r.favor && kept>=r.favor.after;

/** How many things this person still takes on their favour today. */
export function favorLeft(s,r,f) {
    const e=s && agreement(s,r);
    if(!s?.enabled || f.banked || !r.favor || !named(e))return 0;
    if(e.due===f.day)return favored(r,e.kept+1) ? r.favor.units : 0;
    return e.lastKept===f.day && favored(r,e.kept) ? Math.max(0,r.favor.units-(e.used??0)) : 0;
}
// Someone who asks across a table or a counter has to be standing at it.
const canAsk = (r,f) => !r.asks || (f.place===r.asks.place && (r.asks.from===undefined || (f.hour>=r.asks.from && f.hour<r.asks.until)));
const gapOf = (l,t,f) => t.gap ?? f.day-l.last;

export function validateHabits(s,rows,check) {
    if(s.enabled!==undefined) check(typeof s.enabled==='boolean');
    if(s.habits===undefined && s.terms===undefined) return;
    check(object(s.habits) && object(s.terms));
    for(const [key,l] of Object.entries(s.habits)){
        check(rows.some(r=>r.habit && r.key===key) && object(l) && positive(l.n) && natural(l.days) && l.days<=l.n);
        check(l.days ? positive(l.first) && positive(l.last) && l.last-l.first+1>=l.days : l.first===null && l.last===null);
    }
    for(const [key,t] of Object.entries(s.terms)){
        check(Object.hasOwn(s.habits,key) && object(t) && natural(t.span) && natural(t.gap));
    }
}

export function validateVisit(s,r,e,check) {
    const l=s.habits?.[r.key];
    check(l && positive(e.n) && e.n<=l.n && natural(e.days) && e.days<=l.days && natural(e.gap));
    check(['ask','stop','late','again'].includes(e.kind) && (e.kind!=='ask'||e.days>=ASK_DAYS));
    check(e.option===undefined ? e.chosen===undefined : ['teach','refuse','ignore','name','back','close','stop','end'].includes(e.option) && natural(e.chosen) && e.chosen>=e.at);
    check(e.refused===undefined || (r.skill && e.refused===true));
    check(e.ignored===undefined || e.ignored===true);
    if(['back','refuse','stop'].includes(e.option))check(r.skill && !e.refused);
    if(covering(e))check(r.skill && !e.refused && positive(e.from) && positive(e.every) && natural(e.turns));
    if(e.flagLesson!==undefined)check(r.key==='copy'&&covering(e)&&e.flagLesson===true);
    validateHold(r,e,check);
    if(e.trip)check(covering(e) && natural(e.trip.at) && natural(e.trip.before) && e.trip.before<=e.turns);
    if(named(e))check(positive(e.due) && natural(e.kept) && (e.lastKept===undefined||positive(e.lastKept)));
    if(e.kind==='late')check(positive(e.missed));
    check(e.used===undefined || (r.favor && natural(e.used) && e.used<=r.favor.units));
    check(e.lost===undefined || (r.favor && e.lost===true));
    check(e.instead===undefined || typeof e.instead==='string');
    check(e.misses===undefined || positive(e.misses));
}

// A count without dates is a tally only. It cannot establish either recency
// or absence. In particular, a level or a last XP stamp proves no hunt day.
export function recordAct(s,key,day,n=1) {
    const l=s.habits[key] ??= {n:0,days:0,first:null,last:null};
    const t=s.terms[key] ??= {span:0,gap:0};
    l.n+=n;
    if(l.last===day)return;
    if(l.days)t.span+=Math.max(1,t.gap);
    t.gap=0;
    l.first ??= day;
    l.last=day;
    l.days++;
}

function keepDay(e,l) {
    if(named(e) && l.last===e.due){
        e.kept++;
        e.lastKept=e.due;
        e.due+=2;
        delete e.used;
    }
}

function settleDays(s,r,f) {
    const key=r.key, e=agreement(s,r), n=f.acts?.[key];
    const elapsed=f.day-f.previous, when=f.actsOn?.[key]??f.day;
    // The native kill was settled before the clock advanced. File completions
    // belong to the day the job ends. Neither can pay twice at midnight.
    if(n && when<f.day)recordAct(s,key,when,n);
    const l=s.habits[key];
    const live=s.enabled && !f.banked && !f.skip;
    if(covering(e) && f.banked && f.spendStart!==e.trip?.at)e.trip={at:f.spendStart,before:e.turns};
    if(l?.days && elapsed>0){
        const t=s.terms[key] ??= {gap:f.previous-l.last,span:l.last-l.first};
        if(!f.banked && !f.skip)t.gap+=elapsed;
        if(live)keepDay(e,l);
        if(covering(e)){
            const first=Math.max(e.from,f.previous,l.last+1);
            if(!s.enabled || f.skip)e.from=Math.max(e.from,f.day+1);
            else if(f.day>first){
                if(!f.banked)delete e.trip;
                e.turns+=Math.floor((f.day-1-e.from)/e.every)-Math.floor((first-1-e.from)/e.every);
            }
        }
    }
    if(named(e) && !live && e.due>=f.previous && e.due<=f.day)e.due=f.day+1;
    if(n && when===f.day)recordAct(s,key,when,n);
    if(live)keepDay(e,s.habits[key]);
    if(live && r.favor && f.favorUsed && named(e) && e.lastKept===f.day)e.used=Math.min(r.favor.units,(e.used??0)+f.favorUsed);
    if(e && !e.option && e.kind!=='ask' && s.habits[key].n>e.n){
        e.option='ignore';e.chosen=f.now;
    }
}

// What the player did with the promised day, when another habit saw it.
function instead(s,rows,r,day) {
    const other=rows.find(o=>o!==r && s.habits?.[o.key]?.last===day);
    return other ? {instead:other.act} : {};
}

// Asked takes precedence. One invitation per person, even if declined.
// A later stop needs another actual turn. A second stop gets its own scene.
function nextVisit(s,rows,f) {
    const candidates=[];
    for(const r of rows){
        const l=s.habits?.[r.key], t=s.terms?.[r.key]??{}, e=agreement(s,r);
        if(!l?.days || covering(e) || ['close','stop','end'].includes(e?.option) || (r.past && !named(e)))continue;
        const gap=gapOf(l,t,f);
        let kind;
        if(named(e)){
            if(f.day>e.due)kind='late';
        }else if((!e || (e.kind==='stop' && e.option==='ignore' && !e.refused && !e.ignored && l.n>e.n)) &&
            l.days>=ASK_DAYS && gap<=2 && qualified(r,f)){
            // One agreement a person: an older one runs out first.
            if(canAsk(r,f) && !rows.some(o=>o.past && o.who===r.who && stillOwed(agreement(s,o))))kind='ask';
        }
        else if((l.days>=3 || l.n>=6) && gap>=Math.max(5,3*usual(l,t))){
            if(!e || e.kind==='ask')kind='stop';
            else if(e.kind==='stop' && e.option==='ignore' && l.n>e.n)kind='again';
        }
        if(kind)candidates.push({key:r.key,kind,n:l.n,days:l.days,gap,at:f.now,
            ...(e?.option==='refuse'||e?.refused?{refused:true}:{}),
            ...(kind==='late'?{missed:e.due,misses:(e.misses??0)+1,...instead(s,rows,r,e.due),...(favored(r,e.kept+1)?{lost:true}:{})}:e?.misses?{misses:e.misses}:{}),
            ...(e && (!e.option || e.option==='ignore')?{ignored:true}:{})});
    }
    const tie=e=>hashStreamSeed(f.seed,f.day+':'+e.key);
    return candidates.sort((a,b)=>Number(b.kind==='ask')-Number(a.kind==='ask')||b.days-a.days||tie(a)-tie(b))[0];
}

export function advanceHabits(state,rows,f) {
    const local=active(rows,f).filter(r=>!r.past || stillOwed(state && agreement(state,r)));
    if(!local.length)return state;
    let s=state;
    if(local.some(r=>{
        const l=state?.habits?.[r.key], e=state && agreement(state,r);
        if(covering(e) && f.banked && f.spendStart!==e.trip?.at)return true;
        const due=named(e) && (e.due===l.last || (f.banked && e.due<=f.day));
        return f.acts?.[r.key] || (l && (f.day>f.previous || due));
    })){
        s=structuredClone(state??{schema:1,since:f.now,entries:[]});
        s.habits??={};s.terms??={};
        for(const r of local)settleDays(s,r,f);
    }
    if(s?.enabled)s=settleHolds(s,local,f);
    if(!s?.enabled || !f.alive || (!f.free && !f.hunting))return s;
    const visit=nextVisit(s,local,f);
    if(!visit)return s;
    // Only one new visit at a time. An old question can give way
    // to its consequence after the player has changed their routine.
    if(s.entries.some(e=>e.kind && holdsUp(e,f.now) && e.key!==visit.key && local.some(r=>r.key===e.key)) || s.entries.some(e=>e.read && pendingCard(s,e,f.now)))return s;
    return {...s,entries:[...s.entries.filter(e=>e.key!==visit.key),visit]};
}

export function habitGains(before,after,rows) {
    const gains=[];
    for(const r of rows){
        if(!r.habit)continue;
        const e=agreement(after,r), old=before && agreement(before,r);
        let amount=covering(e)?(e.turns-(old?.turns??0))*r.share:0;
        if(named(e))for(let n=(old?.kept??0)+1;n<=e.kept;n++)amount+=dayPay(r,n);
        if(amount>0)gains.push({row:r,amount});
    }
    return gains;
}

export function tally(r,l) {
    return 'You killed '+count(l.n)+' '+(l.n===1?r.single:r.unit)+'.';
}

function frequency(r,s) {
    return Math.max(1,Math.round(usual(s.habits[r.key],s.terms[r.key]??{})));
}

function terms(r,every) {
    const rhythm=every===1?'each day you don’t':'every '+days(every)+' unless you do the work that day';
    return r.shift+' '+rhythm+'. You get '+money(r,r.share)+'. '+r.pupil+' keeps '+money(r,r.gross-r.share)+'.';
}

function cause(r,e){
    const fact=e.days>=3 ? 'You '+r.act+' on '+days(e.days)+'.' :
        r.kills ? tally(r,e) : 'You made '+count(e.n)+' '+r.unit+'.';
    if(e.kind==='ask')return fact+(e.ignored?' You gave no answer last time.':'');
    if(e.kind==='late')return fact+' You promised day '+e.missed+(e.instead?' and '+e.instead+' instead.':' and missed it.')+(e.lost?' '+r.favor.lost:'')+(e.misses>1?' That’s '+days(e.misses)+' you’ve promised and missed.':'');
    const last=e.refused?' You said no to '+r.pupil+'.':e.ignored?' You gave no answer last time.':'';
    return fact+' You’ve spent '+days(e.gap)+' doing other things since.'+last;
}

export function habitQuote(r,e,f,s) {
    if(!s.enabled)return null;
    const actions=[], lines=[];
    const add=(id,label,gain,work=0,need='')=>{
        const cost=work?formatDuration(work):'nothing';
        actions.push({id,label:label+' Costs '+cost+'. '+(need?'Needs '+need+'. ':'')+gain,
            disabled:!f.free,result:{choose:{id,work},message:gain}});
    };
    let title=r.title;
    if(covering(e)){
        title=r.pupil;
        const turns=e.turns-(e.trip?.before??0);
        const held=r.hold && quoteHold(r,e,f,s.habits[r.key]), back=turns?heldBack(r,e):0;
        const times=turns===1?'once':'on each of '+days(turns);
        if(turns)lines.push((back?r.hold.job:r.job)+' '+times+(e.trip?' while you were away.':'.')+
            ' Your share came to '+money(r,turns*r.share)+'. '+r.pupil+' kept '+money(r,turns*(r.gross-r.share)-back)+(back?' and the pelt':'')+'.');
        else lines.push(terms(r,e.every),e.trip?'No full shift to pay this time.':'The first shift falls on day '+e.from+'. Pay comes at midnight.');
        lines.push('You taught '+r.pupil+' after you '+r.act+' on '+days(e.days)+'.');
        if(e.turns && e.every>1)lines.push('The work comes round every '+days(e.every)+'.');
        if(held){
            lines.push(...held.lines);
            for(const {id,label,message,disabled,who} of held.actions)actions.push({id,label,disabled:!f.free||!!disabled,result:{choose:{id},message,who}});
        }
        add('back','Take the work back.',promise(r,f.day+2),r.arrange);
        add('stop','Ask '+r.pupil+' to stop.','The shares end. Nobody expects you.');
    }else if(named(e)){
        title=r.who+' · Day '+e.due;
        if(r.favor)lines.push((e.kept?'You kept day '+e.lastKept+'. ':'')+r.task+' on day '+e.due+'. '+ahead(r,e.kept));
        else if(e.kept)lines.push('You kept day '+e.lastKept+' and got '+money(r,dayPay(r,e.kept))+'.');
        if(!r.favor)lines.push(r.task+' on day '+e.due+'. '+payment(r,e.kept+1)+' Miss it and '+r.who+' comes the next day'+(e.kept?', and the run starts again at '+money(r,r.bonus):'')+'.');
        if(r.meet){
            lines.push(r.meet.where);
            if(f.day===e.due && f.place===r.home && f.hour>=r.meet.from && f.hour<r.meet.until)
                add('meet',r.meet.label,'Keep today’s place and get '+money(r,dayPay(r,e.kept+1))+'.',r.meet.work);
        }
        add('end','Call it off.',r.who+' stops asking.');
    }else if(e.option)return null;
    else{
        if(e.kind!=='ask')title=r.stopped;
        lines.push(scene(r,e),cause(r,e));
        if(r.skill && !e.refused && qualified(r,f)){
            const lesson=r.key==='copy'&&f.flagged?' Show him how to flag doubtful numbers.':'';
            add('teach',r.teach+lesson,terms(r,frequency(r,s)),r.work,r.skill+' 3');
        }
        if(!r.past)add('name',r.name,promise(r,f.day+2),r.arrange);
        if(e.kind==='ask' && r.skill)add('refuse','Say no.','The work stays yours. '+r.pupil+' won’t ask again.');
        else{
            add('close',r.close,r.kept+(r.gift.amount?' You get '+money(r,r.gift.amount)+'.':'')+' '+r.who+' stops asking.');
        }
        add('ignore','Give no answer.','Keep your time. No agreement.');
    }
    if(actions.length && !f.free)lines.push('Finish what you’re doing first.');
    return {key:r.key,idea:r.key,habit:true,title,text:lines.join(' '),pending:!e.option,actions};
}

// A second miss is a different morning.
function scene(r,e) {
    const text=r[e.kind==='stop'?'miss':e.kind];
    return Array.isArray(text) ? text[((e.misses??1)-1)%text.length] : text;
}

// Said from the first day on: nobody keeps three days for something they never heard of.
function ahead(r,kept) {
    const left=r.favor.after-kept;
    if(left<=1)return r.favor.now+' Miss the day and that ends until you’ve kept '+r.favor.after+' in a row again.';
    return 'Keep '+left+(kept?' more':'')+' in a row and '+r.favor.soon;
}

function payment(r,n) {
    return r.payment+' '+money(r,dayPay(r,n))+(r.purpose??'')+'.';
}

function promise(r,due) {
    if(r.favor)return r.task+' on day '+due+' and every other day after. '+ahead(r,0);
    return r.task+' on day '+due+' and every other day after. '+payment(r,1)+' Each day you keep in a row adds '+money(r,r.bonus)+', up to '+money(r,r.most)+'.';
}

/** One line for the traveler's own row: where the person you taught comes in. */
export function holdOffer(s,rows,f,who) {
    for(const r of active(rows,f)){
        const e=r.hold && agreement(s,r);
        if(!covering(e))continue;
        const {actions}=quoteHold(r,e,f,s.habits[r.key]);
        if(actions.some(a=>a.id==='hold' && a.who.id===who))return 'Or ask '+r.pupil+' in Reports to hold one.';
        if(e.hold?.who===who && !e.hold.end)return r.pupil+' '+(actions.length?'has one for you. See Reports.':'will hold the next one for you.');
    }
    return '';
}

/** What stands between the lead and one person, for lists of who owes whom. */
export function habitPromise(r,e) {
    if(named(e))return {who:r.who,by:'you',due:e.due,label:lower(r.task)+' on day '+e.due+(favored(r,e.kept+1)?', '+r.favor.mark:'')};
    if(covering(e))return {who:r.pupil,by:'them',label:'a share of the work you taught'};
    return null;
}

export function answerHabit(s,r,e,f,result) {
    const id=result.choose.id;
    if(id==='meet'){
        recordAct(s,r.key,f.day);
        e.lastKept=f.day;e.kept++;e.due+=2;
        result.reward={row:r,amount:dayPay(r,e.kept)};
        return;
    }
    if(r.hold && answerHold(r,e,f,result))return;
    e.option=id;e.chosen=f.now;
    if(id==='back'||id==='stop'){
        delete e.flagLesson;delete e.from;delete e.every;delete e.turns;delete e.trip;delete e.hold;
    }
    if(id==='teach'){
        if(r.key==='copy'&&f.flagged)e.flagLesson=true;
        result.message=r.lesson;
        e.every=frequency(r,s);e.from=f.day+e.every;e.turns=0;
    }
    if(id==='back'||id==='name'){e.due=f.day+2;e.kept=0;result.message=r.booked;}
    if(id==='close'){
        if(r.gift.item)result.gift=r.gift;
        else result.reward={row:r,amount:r.gift.amount};
    }
}
