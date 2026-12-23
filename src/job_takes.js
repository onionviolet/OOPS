// What a job takes, described once. The tag a player reads before pressing and the record written afterwards (job_records.js) both
// count the same holdings in the same way. Before, the preview's own rehearsal is measured (simulation.js runs the job's real costs
// and each outcome that can be drawn on a copy), so a charge made by a special rule is seen like any other. Pure: nothing is saved.
import {energyCharge} from './energy_resources.js';

export const mine = actor => actor == null || actor === 'player' || actor === '$actor';
export const itemId = key => { try { return JSON.parse(key).id || key; } catch { return key; } };

// Bare numbers a story keeps without a name, by what they are to the player. The names live here because a pack's own text is part of
// the content hash a saved life is matched to. `ours` is something you hold and can run out of, `debt` is better lower, and `theirs`
// belongs to someone or something else.
const RESOURCES = {
    'reedbank.brace_pegs.charges': ['ours', 'use of the brace pegs', 'uses of the brace pegs'],
    'lanternloan.measures.charges': ['ours', 'measure of the loan', 'measures of the loan'],
    'book.hp.school.allowance': ['ours', 'supply-fund unit', 'supply-fund units'],
    'book.hp.school.debt': ['debt'],
    'book.hp.trade.coins': ['ours', 'trade unit', 'trade units'],
    'book.hp.trade.debt': ['debt'],
    'book.wus.steak.remaining_wishes': ['ours', 'Minor Wish', 'Minor Wishes'],
    'book.ri_tributary.essence': ['ours', 'essence', 'essence'],
    'book.ri_tributary.rate': ['ours', 'essence of the yearly flow', 'essence of the yearly flow'],
    'book.ri_rebirth.late_body': ['ours', 'body', 'bodies'],
    'book.ri_rebirth.late_cultivation': ['ours', 'rank of cultivation', 'ranks of cultivation'],
    'book.ri_rebirth.late_essence': ['ours', 'primeval essence', 'primeval essence'],
    'book.ri_rebirth.arrival_essence': ['ours', 'primeval essence', 'primeval essence'],
    'book.ri_annexation.quarry_strength': ['theirs'],
    'book.ri_annexation.quarry_water': ['theirs'],
    'book.ri_annexation.quarry_ore': ['theirs'],
    'book.ri_annexation.stay': ['theirs'],
    'book.ri_annexation.fuel': ['ours', 'fuel', 'fuel']
};
// A store the world keeps for the player's use, and a wound that is only a flag.
const WORLD_STORES = {'book.twi.door.door_charge': ['door charge', 'door charges']};
const WOUNDS = {'book.ss.trial.injury': 'an injury', 'book.ss.company.injury': 'splinters', 'book.ri.lead.day.injured': 'an injury'};
export const resourceRole = key => RESOURCES[key]?.[0] || 'ours', namedResource = key => Object.hasOwn(RESOURCES, key), namedWound = key => Object.hasOwn(WOUNDS, key);
export const resourceLabel = (key, n = 2) => RESOURCES[key]?.[n === 1 ? 1 : 2] || null;

// Setting a thing down or letting it go is no price: it can be picked up or called back.
const LEFT = /^book\.hp\.school\.borrow_wand$|^book\.worm\.lead\.bus\.put_|^book\.ss\.river\.dismiss_bell$|^book\.ri\.lead\.moonveil\.hide_worm$/;
// The story keeps these losses for the telling. Its own text warns that something will be lost, so the tag says that much.
const UNTOLD = {'book.ri.lead.lightning_lycan.flee_the_lightning_lycan': ['item'], 'book.ri.lead.moonglow.attempt_moonglow': ['item']};

/** Everything countable the player holds in a plan, as `kind:id` → amount. A wound counts as one less than whole. */
export function playerHoldings(plan) {
    const held = new Map(), put = (kind, id, n) => { if (Number.isFinite(n)) held.set(`${kind}:${id}`, n); };
    const me = plan.state.actors?.player, own = plan.gameplay?.player || {};
    put('coins', 'coins', plan.external?.money);
    for (const [key, n] of Object.entries(own.inventory || {})) held.set(`item:${itemId(key)}`, (held.get(`item:${itemId(key)}`) || 0) + n);
    for (const [id, row] of Object.entries(own.skills || {})) put('xp', id, row?.xp);
    for (const [id, n] of Object.entries(me?.resources || {})) put('resource', id, n);
    for (const [id, row] of Object.entries(plan.state.simulation?.energies?.player || {})) put('energy', id, row.reserve);
    for (const id of ['health', 'stamina']) put('vital', id, plan.vitals?.player?.[id]);
    const facts = plan.state.worlds?.[me?.worldId]?.facts || {};
    for (const id of Object.keys(WORLD_STORES)) put('store', id, facts[id]);
    for (const id of Object.keys(WOUNDS)) if (me?.facts && id in me.facts) put('wound', id, -Number(me.facts[id]));
    return held;
}
export const changesFrom = (before, after) => {
    const out = new Map();
    for (const key of new Set([...before.keys(), ...after.keys()])) { const n = (after.get(key) || 0) - (before.get(key) || 0); if (n) out.set(key, Math.round(n * 1e6) / 1e6); }
    return out;
};
const cut = key => { const at = key.indexOf(':'); return [key.slice(0, at), key.slice(at + 1)]; };
/** One thing, by what it is. Its label is the player's word for it; an item's comes from the life's own list of names. */
export function thing(key, amount, state, itemNames = {}) {
    const [kind, id] = cut(key);
    return {kind, id, amount, label: kind === 'energy' ? state.simulation.energies.player[id].policy.label : kind === 'coins' ? 'Coins' : kind === 'item' ? itemNames[id] || id : kind === 'resource' ? resourceLabel(id, amount) || id : kind === 'store' ? WORLD_STORES[id][amount === 1 ? 0 : 1] : kind === 'wound' ? WOUNDS[id] : id};
}

/** What the listed costs take and hand over at the start. An energy is charged through its own policy, so its cost is not the bare amount. */
export function chargedAtStart(costs, state) {
    const took = new Map(), gave = new Map();
    const put = (kind, id, n) => { const key = `${kind}:${id}`, side = n > 0 ? took : gave; if (Number.isFinite(n) && n) side.set(key, (side.get(key) || 0) + Math.abs(n)); };
    for (const e of costs || []) {
        if (e.type === 'transfer' || e.type === 'custody') { if (mine(e.from)) put('item', itemId(e.key), e.count); if (mine(e.to)) put('item', itemId(e.key), -e.count); }
        else if (!mine(e.actor)) continue;
        else if (e.type === 'item') put('item', itemId(e.key), -e.amount);
        else if (e.type === 'resource') put(e.native ? 'coins' : 'resource', e.native ? 'coins' : e.key, -e.amount);
        else if (e.type === 'vital') put('vital', e.key, -e.amount);
        else if (e.type === 'energy' && e.operation === 'use') {
            const policy = state.simulation?.energies?.player?.[e.energyId]?.policy;
            if (policy) put('energy', e.energyId, energyCharge(policy, e));
        }
    }
    return {took, gave};
}
/** The same for a row that cannot be rehearsed, because the act is out of reach just now: what its plain effects say. */
function readBranch(effects, state) {
    const {took, gave} = chargedAtStart(effects.filter(e => e.type !== 'energy' || e.operation === 'use'), state), out = new Map([...gave]);
    for (const [key, n] of took) out.set(key, (out.get(key) || 0) - n);
    const world = state.worlds?.[state.actors?.player?.worldId]?.facts || {};
    for (const e of effects) if (e.type === 'world' && Object.hasOwn(WORLD_STORES, e.key) && Number.isFinite(e.value - world[e.key])) out.set(`store:${e.key}`, e.value - world[e.key]);
    for (const e of effects) if (e.type === 'fact' && e.scope === 'actor' && mine(e.actor) && namedWound(e.key)) out.set(`wound:${e.key}`, -Number(e.value));
    return out;
}

// How a thing leaves the player: set down, handed back, handed over, or used up.
export function partingWord(definition) {
    const handed = new Set(), back = new Set(), put = new Set(effectsOf(definition || {}).filter(e => e.type === 'container' && /^store/.test(e.operation)).map(e => `item:${itemId(e.key)}`));
    for (const e of [...definition?.costs || [], ...effectsOf(definition || {})]) if ((e.type === 'transfer' || e.type === 'custody') && mine(e.from)) (e.returning ? back : handed).add(`item:${itemId(e.key)}`);
    return key => put.has(key) || key.startsWith('item:') && LEFT.test(definition?.id) ? 'leaves' : back.has(key) ? 'returns' : handed.has(key) ? 'gives' : 'uses';
}
const effectsOf = d => [...d.effects || [], ...(d.outcomes || []).flatMap(o => o.effects || [])];
/**
 * Rows of what one job takes: {kind, id, label, amount, use, listed}. `use` is uses, gives, returns, leaves, borrows (it comes back),
 * some (an effort whose size is worked out at the act), or may (it can be lost, or how much is not settled; no amount is given). `listed` is false when nothing in the quoted price says so.
 * `start` is what beginning took; `branches` is what each outcome that can be drawn then changed.
 */
export function describeTakes(definition, {start, branches}, state, itemNames) {
    const rows = [], keys = new Set([...start.keys(), ...branches.flatMap(b => [...b].filter(([, n]) => n < 0).map(([key]) => key))]);
    const parting = partingWord(definition);
    for (const key of keys) {
        const [kind, id] = cut(key), first = start.get(key) || 0;
        if (kind === 'xp' || kind === 'resource' && resourceRole(id) !== 'ours') continue;
        // Effort spent at the start is spent, even when the work later rests you. A thing handed back was only borrowed;
        // stones spent in a week that also pays you stones were spent, so only an exact return counts.
        const effort = kind === 'vital' || kind === 'energy', lost = branches.map(b => { const n = b.get(key) || 0; return Math.round((first - (effort ? Math.min(0, n) : n)) * 1e6) / 1e6; });
        const most = Math.max(...lost), least = Math.min(...lost), row = amount => ({...thing(key, amount, state, itemNames), listed: first > 0});
        if (most <= 0) { if (first > 0) rows.push({...row(first), use: least < 0 ? parting(key) : 'borrows'}); continue; }
        if (UNTOLD[definition.id]?.includes(kind) && !first) { rows.push({...row(most), id: '?', label: 'a Gu', untold: true, amount: null, use: 'may'}); continue; }
        if (least > 0) rows.push({...row(least), use: parting(key)});
        if (least !== most) rows.push({...row(most), amount: null, use: 'may', more: least > 0});
    }
    return rows;
}
/** Measure a rehearsal: give it the plan before, after the costs, and after each outcome. */
export function rehearsal(before) {
    const from = playerHoldings(before); let paid = from; const start = new Map(), branches = [];
    return {
        paid(plan) { paid = playerHoldings(plan); for (const [key, n] of changesFrom(from, paid)) if (n < 0) start.set(key, -n); },
        drawn(plan) { branches.push(changesFrom(paid, playerHoldings(plan))); },
        result: () => ({start, branches: branches.length ? branches : [new Map()]})
    };
}
/** What an act takes. `quote.takes` is its rehearsal; without one (out of reach just now) its written costs and effects are read. */
export function jobTakes(quote, definition, state, itemNames = {}) {
    const outcomes = (definition.outcomes || []).filter(o => o.weight !== 0);
    if (quote?.takes) return describeTakes(definition, quote.takes, state, itemNames);
    // An effort worked out at the moment of the act has no number to read yet, but it is still a price.
    const some = (definition.costs || []).filter(e => mine(e.actor) && e.type === 'vital' && e.amount != null && !Number.isFinite(e.amount)).map(e => ({kind: 'vital', id: e.key, label: e.key, amount: null, use: 'some', listed: true}));
    return [...describeTakes(definition, {start: chargedAtStart(definition.costs, state).took, branches: (outcomes.length ? outcomes : [{}]).map(o => readBranch([...definition.effects || [], ...o.effects || []], state))}, state, itemNames), ...some];
}

const plain = rule => !rule ? [] : rule.all ? rule.all.flatMap(plain) : rule.fact ? [rule] : [];
/** What a standing order goes on taking once it is given: the quiet, certain, repeating rows that run only while its switch is on. */
export function standingTakes(definition, events, state, itemNames = {}) {
    const rows = new Map();
    for (const e of definition.effects || []) if (e.type === 'fact' && e.scope === 'actor' && mine(e.actor) && e.value) for (const event of events) {
        if (!mine(event.actorId) || !event.automatic || event.mode !== 'ambient' || event.chance !== 1 || !event.interval) continue;
        if (!plain(event.requires).some(r => r.fact === `actor.${e.key}` && (r.op || 'eq') === 'eq' && r.value === e.value)) continue;
        for (const [key, n] of chargedAtStart(event.effects, state).took) rows.set(`${key}@${event.interval}`, {...thing(key, n, state, itemNames), use: 'each', every: event.interval, listed: false});
    }
    return [...rows.values()];
}
