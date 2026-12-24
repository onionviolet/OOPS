import {registerDomain, domainRegistry} from './domain_registry.js';
import {calendarMinutes} from './world_rhythm.js';
import {streamSeed, STREAMS} from './seeded_streams.js';
import {applyGameplayEffect} from './gameplay_transactions.js';
import {advanceOffers, chooseOffer, offerCards, stopsSpend, validateOffers} from './away_offers.js';
import {AWAY_OFFERS} from './away_offers_content.js';
import {recordNeighborFavor} from './neighbors.js';

let ports, state, rows = AWAY_OFFERS;
export function configureAwayOffers(operations, content = AWAY_OFFERS) {
    ports = operations;
    rows = content;
}

function frame(plan) {
    const root = plan?.state ?? ports.root(), actor = ports.actor();
    const life = ports.localLife(), player = root.actors.player;
    const alive = actor.is_alive === true && root.chronicle?.life?.endedAt == null;
    const free = alive && ports.writable() && ports.idle() && !ports.worldWorkBlocked()
        && !life.watching && !life.looking && !life.neighbors?.work && !ports.processing?.()
        && !plan?.p00Travel && !plan?.nativeLocation && !(player.facts['original_frontier.travel.remaining'] > 0)
        && !root.simulation?.jobs?.some(j => j.actorId === 'player');
    return {world:player.worldId, place:ports.location(), now:calendarMinutes(plan?.calendar ?? ports.calendar()),
        alive, free, money:actor.money, get items(){return actor.getItems();}};
}

// Write the offer and its effects in the same envelope. No live publication on storage failure.
function stageState(plan, next) {
    plan.nativePatch = {...plan.nativePatch, awayOffers:next};
    const publish = plan.absorbPublish;
    plan.absorbPublish = () => {publish?.(); state = next;};
}

function stageArrival(plan) {
    if (!ports?.localLife || !plan.calendar || plan.replacementEnvelope || plan.nativePatch?.awayOffers) return;
    const elapsed = plan.state.clock - ports.root().clock;
    if (elapsed <= 0 || state?.entries.length === rows.length) return;
    const next = advanceOffers(state, rows, frame(plan), elapsed);
    if (next !== state) stageState(plan,next);
}

function act(key,id) {
    if (domainRegistry.project('awayBank')?.busy) throw Error('Wait for the clock to stop.');
    const f = frame();
    const result = chooseOffer(state,rows,f,key,id,() => streamSeed(ports.root(),STREAMS.localLife,`offer:${key}:${f.now}`));
    const option = result.choose, minutes = option?.work ?? 0;
    const plan = ports.plan(minutes,false);
    if (plan.state.clock - ports.root().clock !== minutes) throw Error('Finish the waiting decision first.');
    plan.external.money += result.money;
    if (result.spend) {
        ports.assertSpend(result.spend);
        applyGameplayEffect(plan.gameplay,{type:'item',key:result.spend,amount:1},'player',true);
    }
    const item = result.buy ? {key:ports.templates[result.buy].getInventoryKey(),count:1} : option?.item;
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
    stageState(plan,result.next);
    if (option?.regard) {
        // The native host advances local life during commit, before registry staging.
        plan.offerFavor = option.regard;
    }
    ports.commit(plan);
    if (minutes) domainRegistry.tick(minutes);
    return {messages:[result.message]};
}

export const awayOffersDomain = registerDomain({
    id:'awayOffers', initialState:()=>null,
    save:()=>state ? structuredClone(state) : undefined,
    validate:slice=>validateOffers(slice,rows),
    load:slice=>{validateOffers(slice,rows); state=structuredClone(slice);},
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
        if (!state || !ports) return mode === 'stop' ? false : [];
        const f = frame();
        if (mode === 'stop') return stopsSpend(state,rows,f,elapsed);
        return offerCards(state,rows,f);
    },
    commands:{act}
});
