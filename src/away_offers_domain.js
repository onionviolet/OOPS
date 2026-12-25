import {registerDomain, domainRegistry} from './domain_registry.js';
import {calendarMinutes} from './world_rhythm.js';
import {streamSeed, STREAMS} from './seeded_streams.js';
import {applyGameplayEffect} from './gameplay_transactions.js';
import {advanceOffers, chooseOffer, offerCards, expecting, standing, stopsSpend, validateOffers} from './away_offers.js';
import {AWAY_OFFERS,PAST_OFFERS} from './away_offers_content.js';
import {favorLeft,habitGains,holdOffer,recordAct,stillOwed} from './away_offers_habits.js';
import {readGains,switchReads} from './away_offers_reads.js';
import {READ_ROWS} from './away_offers_reads_content.js';
import {dayIndex} from './world_day_index.js';
import {recordedPelt} from './harvest.js';
import {BE_PROFILE_ID} from './seat_profiles.js';
import {castCalendar} from './lotm_cast_calendar.js';
import {applySimulationEffects} from './simulation_effects.js';
import {recordBredtShift} from './lotm_bredt_watch.js';
import {recordNeighborFavor} from './neighbors.js';

const CONTENT = [...AWAY_OFFERS, ...PAST_OFFERS, ...READ_ROWS];
let ports, state, rows = CONTENT;
export function configureAwayOffers(operations, content = CONTENT) {
    ports = operations;
    rows = content;
}

const totalKills = (r,kills) => r.kills.reduce((n,id)=>n+(kills?.[id]??0),0);
const localCalendar = (root,calendar) => root.lotm?.entryProfile===BE_PROFILE_ID ? castCalendar(root).calendar : calendar;
const atDay = (root,calendar) => dayIndex({calendar:localCalendar(root,calendar)});
const empty = now => ({schema:1,since:now,entries:[],habits:{},terms:{}});

// Dunstan used to count what you bought. Those days say nothing about selling, so they are dropped,
// unless you already agreed on a day with him: that agreement runs on its own terms until it ends.
function current(slice) {
    // Release 2 kept the extra lesson flag when Bredt gave back the work.
    const copy=slice?.entries?.find?.(e=>e?.key==='copy');
    if(copy?.flagLesson===true&&copy.option!=='teach'){
        slice=structuredClone(slice);
        delete slice.entries.find(e=>e.key==='copy').flagLesson;
    }
    const held=slice?.entries?.find?.(e=>e?.key==='shop');
    if((!held && !slice?.habits?.shop) || stillOwed(held))return slice;
    const next=structuredClone(slice);
    delete next.habits?.shop;delete next.terms?.shop;
    next.entries=next.entries.filter(e=>e?.key!=='shop');
    return next;
}

// Old lives have kill totals but no hunt dates. A completed, dated family
// scene is stronger evidence. Never reconstruct a missed promise or pay arrears.
function restored(slice,save) {
    let next=structuredClone(slice);
    const root=save?.expansion, calendar=save?.['current time'];
    if(!root || !calendar || next?.habits)return next;
    for(const r of rows){
        if(!r.habit || r.world!==root.actors?.player?.worldId)continue;
        const n=r.kills && totalKills(r,save.enemy_killcount);
        const dates=r.cast ? r.commands.flatMap(id=>{
            const at=root.simulation?.knowledge?.player?.[id+'.seen']?.at;
            return root.actors.player.completed?.[id] && Number.isSafeInteger(at) && at<=root.clock ?
                [atDay({...root,clock:at},calendar)] : [];
        }).sort((a,b)=>a-b) : [];
        if(!n && !dates.length)continue;
        next??=empty(calendarMinutes(calendar));
        next.habits??={};next.terms??={};
        if(n)next.habits[r.key]={n,days:0,first:null,last:null};
        if(dates.length){
            // Count only days with dated evidence between family evenings.
            const lived=new Set(Object.values(root.simulation.knowledge.player)
                .filter(x=>Number.isSafeInteger(x.at) && x.at<=root.clock)
                .map(x=>atDay({lotm:root.lotm,clock:x.at},calendar)));
            const between=(a,b)=>[...lived].filter(d=>d>a && d<=b).length;
            for(const day of dates){
                const prior=next.habits[r.key]?.last;
                if(prior)next.terms[r.key].gap=between(prior,day);
                recordAct(next,r.key,day);
            }
            next.terms[r.key].gap=between(dates.at(-1),atDay(root,calendar));
        }
    }
    return next;
}

// A strike can be saved between calendar steps. Capture the same kill
// delta in that detached envelope without publishing a failed strike.
function snapshot() {
    let saved=state ? structuredClone(state) : undefined;
    if(!ports?.kills)return saved;
    for(const r of rows){
        if(!r.kills || r.world!==ports.root()?.actors?.player?.worldId)continue;
        const n=totalKills(r,ports.kills())-(saved?.habits?.[r.key]?.n??0);
        if(n<=0)continue;
        saved??=empty(calendarMinutes(ports.calendar()));
        saved.habits??={};saved.terms??={};
        recordAct(saved,r.key,atDay(ports.root(),ports.calendar()),n);
    }
    return saved;
}

// The maker's own odds and materials. An unlearned recipe means nobody asks for it.
function makers(world) {
    const found={};
    for(const r of rows){
        if(r.read!=='order' || r.world!==world)continue;
        const recipe=ports.recipe?.(...r.recipe);
        if(!recipe?.isUnlocked() || recipe.materials.some(m=>!m.material_id))continue;
        const need=Object.fromEntries(recipe.materials.map(m=>[m.material_id,m.count]));
        found[r.key]={chance:recipe.get_success_chance(1), need, makes:recipe.getResult().result_id,
            cost:Object.entries(need).reduce((n,[id,count])=>n+ports.templates[id].value*count,0)};
    }
    return found;
}

function frame(plan) {
    const root = plan?.state ?? ports.root(), actor = ports.actor();
    const life = ports.localLife(), player = root.actors.player;
    const alive = actor.is_alive === true && root.chronicle?.life?.endedAt == null;
    const free = alive && ports.writable() && ports.idle() && !ports.worldWorkBlocked()
        && !life.watching && !life.looking && !life.neighbors?.work && !ports.processing?.()
        && !plan?.p00Travel && !plan?.nativeLocation && !(player.facts['original_frontier.travel.remaining'] > 0)
        && !root.simulation?.jobs?.some(j => j.actorId === 'player');
    const old=ports.root(), calendar=plan?.calendar??ports.calendar();
    const day=atDay(root,calendar), previous=atDay(old,ports.calendar());
    const acts={},actsOn={},levels={};
    for(const r of rows){
        if(!r.habit || r.world!==player.worldId)continue;
        if(r.skill)levels[r.key]=r.power ? root.simulation?.powers?.player?.[r.power]?.mastery??0 : ports.skillLevel?.(r.skill)??0;
        if(r.kills){
            acts[r.key]=Math.max(0,totalKills(r,ports.kills?.())-(state?.habits?.[r.key]?.n??0));
            actsOn[r.key]=previous;
        }
        if(r.vendor && plan?.[r.past?'boughtFrom':'soldTo']===r.vendor)acts[r.key]=1;
        if(r.commands && plan)acts[r.key]=r.commands.reduce((n,id)=>n+Math.max(0,
            (player.completed?.[id]??0)-(old.actors.player.completed?.[id]??0)),0);
    }
    const spendStart=domainRegistry.project('awayBank','spendStart');
    const banked=spendStart!=null;
    const skip=old.lotm?.entryProfile===BE_PROFILE_ID && (day-previous>1 ||
        old.simulation.jobs.some(j=>j.actorId==='player' && j.commandId.startsWith('book.lotm.kj')));
    return {world:player.worldId, place:ports.location(), now:calendarMinutes(calendar), day,previous,acts,actsOn,levels,favorUsed:plan?.favorUnits??0,hour:localCalendar(root,calendar).hour,
        seed:root.simulation?.seed??root.streams?.root??0,banked,spendStart,skip,hunting:!!ports.combat?.() && !banked,
        flagged:player.facts?.['book.lotm.copy_file.resolution']==='flagged'&&!!player.completed?.['book.lotm.copy_file.submit'],
        alive, free, money:actor.money, menders:ports.menders?.(calendarMinutes(calendar))??[], get items(){return actor.getItems();},
        ...(state?.reads ? {maker:makers(player.worldId)} : {})};
}

// Write the offer and its effects in the same envelope. No live publication on storage failure.
function stageState(plan, next) {
    plan.nativePatch = {...plan.nativePatch, awayOffers:next};
    const publish = plan.absorbPublish;
    plan.absorbPublish = () => {publish?.(); state = next;};
}

function pay(plan,{row,amount}) {
    if(row.resource)applySimulationEffects(plan,[{type:'resource',actor:'player',key:row.resource,amount}],
        {actorId:'player'},ports.registry,'away.'+row.key);
    else plan.external.money+=amount;
}

function grant(plan,item,count) {
    const key=ports.templates[item].getInventoryKey();
    applyGameplayEffect(plan.gameplay,{type:'item',key,amount:count},'player');
    (plan.acquisitions ??= []).push({owner:'player',key,count});
}

function settle(plan,before,after) {
    for(const gain of readGains(before,after,rows)){
        if(gain.money)plan.external.money+=gain.money;
        if(gain.item)grant(plan,gain.item,gain.count);
        if(gain.regard && plan.gameplay?.player?.reputation)
            applyGameplayEffect(plan.gameplay,{type:'reputation',region:gain.region,amount:gain.regard},'player');
    }
}

function stageArrival(plan) {
    if (!ports?.localLife || plan.replacementEnvelope || plan.nativePatch?.awayOffers) return;
    const elapsed = plan.state.clock - ports.root().clock;
    if(elapsed<0)return;
    const next = advanceOffers(state, rows, frame(plan), elapsed);
    if(next===state)return;
    for(const gain of habitGains(state,next,rows)){
        pay(plan,gain);
        if(gain.row.key==='copy'){
            const entry=next.entries.find(e=>e.key==='copy'),day=plan.state.simulation?.usualDay;
            recordBredtShift(plan.state,entry,gain.row.share);
            if(entry.kept&&day?.receipts&&plan.settled?.some(r=>r.usual&&gain.row.commands.includes(r.commandId)))
                day.receipts.merit+=gain.amount;
        }
    }
    settle(plan,state,next);
    stageState(plan,next);
}

function enableReads(on) {
    if(!ports.writable() || domainRegistry.project('awayBank')?.busy)throw Error('Wait until the game can save.');
    if(!on && !state?.reads)return;
    const plan=ports.plan(0,false), f=frame(plan);
    stageState(plan,switchReads(state??{schema:1,since:f.now,entries:[]},on===true,f.day));
    ports.commit(plan);
}

function enable(on) {
    if(!ports.writable() || domainRegistry.project('awayBank')?.busy)throw Error('Wait until the game can save.');
    const plan=ports.plan(0,false), f=frame(plan);
    const next=advanceOffers({...(state??empty(f.now)),enabled:on===true},rows,f,0);
    stageState(plan,next);
    ports.commit(plan);
}

function act(key,id) {
    if (domainRegistry.project('awayBank')?.busy) throw Error('Wait for the clock to stop.');
    const f = frame();
    const result = chooseOffer(state,rows,f,key,id,() => streamSeed(ports.root(),STREAMS.localLife,`offer:${key}:${f.now}`));
    const option = result.choose, minutes = option?.work ?? 0;
    const plan = ports.plan(minutes,false);
    if (plan.state.clock - ports.root().clock !== minutes) throw Error('Finish the waiting decision first.');
    plan.external.money += result.money;
    if(result.reward)pay(plan,result.reward);
    if (result.spend) {
        ports.assertSpend(result.spend);
        applyGameplayEffect(plan.gameplay,{type:'item',key:result.spend,amount:1},'player',true);
    }
    const gift=result.buy??result.gift?.item;
    const made=result.held ?? (option?.item && {key:key+':'+f.now,born:f.now,...option.item});
    const item = gift ? {key:ports.templates[gift].getInventoryKey(),count:result.gift?.count??1} :
        made && {key:recordedPelt({...made,clock:calendarMinutes(plan.calendar??ports.calendar())}),count:made.count};
    if (item) {
        applyGameplayEffect(plan.gameplay,{type:'item',key:item.key,amount:item.count},'player');
        (plan.acquisitions ??= []).push({owner:'player',...item});
    }
    if (option?.xp) {
        const {skill,amount} = option.xp;
        plan.gameplay.player.skills[skill].enabled = true;
        (plan.unlocks ??= []).push({kind:'skill',id:skill});
        applyGameplayEffect(plan.gameplay,{type:'xp',skill,amount},'player');
    }
    for(const gift of result.gifts??[])grant(plan,gift.item,gift.count);
    const next=minutes ? advanceOffers(result.next,rows,{...frame(plan),free:false,hunting:false},minutes) : result.next;
    for(const gain of habitGains(result.next,next,rows))pay(plan,gain);
    settle(plan,state,next);
    stageState(plan,next);
    if (option?.regard) {
        // The native host advances local life during commit, before registry staging.
        plan.offerFavor = option.regard;
    }
    plan.rewardMessages = [result.message]; // The host adds any level this reaches.
    ports.commit(plan);
    if (minutes) domainRegistry.tick(minutes);
    return {messages:plan.rewardMessages};
}

export const awayOffersDomain = registerDomain({
    id:'awayOffers', initialState:()=>null,
    save:snapshot,
    validate:slice=>validateOffers(current(slice),rows),
    load:(slice,save)=>{slice=current(slice);validateOffers(slice,rows); state=restored(slice,save);},
    stage(plan) {
        if (plan.offerFavor) {
            const life = plan.localLifeResult?.state ?? structuredClone(ports.localLife());
            life.neighbors = recordNeighborFavor(life.neighbors,(plan.calendar ?? ports.calendar()).day_count,plan.offerFavor);
            plan.localLifeResult ??= {state:life,messages:[]};
            plan.nativePatch.absorb_local_life = life;
        }
        stageArrival(plan);
    },
    projection(mode, elapsed) {
        // Here `elapsed` names the shop: how many more things it takes at full price today.
        if(mode==='favor'){
            const r=state?.enabled && ports && rows.find(r=>r.favor && r.vendor===elapsed);
            return r ? favorLeft(state,r,frame()) : 0;
        }
        // And here a traveler: what the person you taught could do about the pelt they asked for.
        if(mode==='hold')return state?.enabled && ports ? holdOffer(state,rows,frame(),elapsed) : '';
        if(mode==='office'){
            if(!state?.enabled||!ports)return null;
            const f=frame(),c=ports.calendar(),left=(24-c.hour)*60-c.minute;
            const due=expecting(state,rows,f),copy=rows.find(r=>r.key==='copy');
            return {pending:offerCards(state,rows,f).some(card=>card.pending),
                copyDue:copy&&due.includes(copy.who)?left:null,promise:left<=elapsed&&due.length>0};
        }
        if(mode==='enabled')return state?.enabled===true;
        if(mode==='reads')return state?.reads===true;
        if (!state || !ports) return mode === 'stop' ? false : [];
        const f = frame();
        if (mode === 'standing') return standing(state,rows,f);
        if (mode === 'today') return expecting(state,rows,f);
        const cards = offerCards(state,rows,f);
        if (mode !== 'stop') return cards;
        const at = stopsSpend(state,rows,f,elapsed);
        return at ? cards.find(c => c.key === at.key)?.title || true : false; // whose offer it is, for the line that says why
    },
    commands:{act,enable,reads:enableReads}
});
