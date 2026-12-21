import {check} from './basics.js';
import {validateAlly} from './tempo_allies.js';
import {validateParts} from './tempo_location.js';
import {validateGoals, validateExit} from './tempo_exit.js';
import {CHANNEL_IDS} from './channels.js';
import {validateTempoKit, validateTempoStakes} from './tempo_kit.js';

// Saved-fight contract for tempo fights (schema 7). Stakes, kit rows, means, hold back and a fighter's end (tempo_kit.js, 2026-11-14) are
// optional fields, like stock and channels before them: a fight saved without them reads as before, so the schema stays 7. light so native_battle_contracts can import it without cycles.
export const TEMPO_SCHEMA = 7;
export const TEMPO_LOG_LINES = 12;
export const TEMPO_MOVE_IDS = ['jab', 'swing', 'guard', 'tend', 'withdraw', 'yield', 'order', 'bind_wound', 'read_stance', 'strike_opening'];
// Stock moves (FD3/FD17, AT15): granted per fighter, never in the default list, so fights that do not name them are unchanged.
export const RAT_STEP_MOVE = 'rat_step';
export const TEMPO_STOCK_MOVE_IDS = ['shoot', 'reload'];
export const TEMPO_ALLOWED_MOVE_IDS = [...TEMPO_MOVE_IDS, ...TEMPO_STOCK_MOVE_IDS, RAT_STEP_MOVE];
export const TEMPO_FACT_HELD = 'tempo.held_minutes';

// Away minutes during an open fight are banked in memory by the clock and folded
// into the saved fight (LSD317). With the open fight passed they go straight into
// its saved `held`, so a save and reload keeps them; without it they wait in memory.
let pendingHold = 0;
export function recordTempoHold(minutes, battle) {
    const m = Number.isFinite(minutes) && minutes > 0 ? Math.floor(minutes) : 0;
    if(battle) battle.held = Math.min(7 * 24 * 60, (battle.held || 0) + m); else pendingHold += m;
}
export function takeTempoHold() {const m = pendingHold; pendingHold = 0; return m;}

const natural = n => Number.isSafeInteger(n) && n >= 0;
const nonnegative = n => Number.isFinite(n) && n >= 0;
// Ready stock carried into a fight (FD3): counts live in the fight record; `keys` (player only) names the actor resources written back once at the end.
const chance = n => Number.isFinite(n) && n >= 0 && n <= 1;
// N7: `holder` names the fighter who carries the stock (stamped at begin; absent in older saves). Only the player's stock may carry `keys`:
// a foe's rounds live and die inside the fight record and are never written to an actor (a foe is not persistent stock).
export function validateTempoStock(st, ids, holder) {
    if(st === undefined) return true;
    const keysOk = st.keys === undefined || (holder === 'player' && st.keys && typeof st.keys.loaded === 'string' && typeof st.keys.carried === 'string' && st.start && natural(st.start.loaded) && natural(st.start.carried));
    return !!st && (st.holder === undefined || st.holder === holder) && typeof st.kind === 'string' && natural(st.loaded) && natural(st.carried) && Number.isSafeInteger(st.capacity) && st.capacity > 0 && st.loaded <= st.capacity &&
        Number.isSafeInteger(st.batch) && st.batch > 0 && keysOk && st.vs && typeof st.vs === 'object' &&
        Object.entries(st.vs).every(([id, v]) => ids.includes(id) && chance(v?.chance) && Number.isFinite(v.downIn) && v.downIn >= 1);
}
// Channel effects of moves (lane W7-B): `channels` maps a move this fighter holds to the effect line it leaves in the log; `conceal` (notches, 0 or absent = in the open)
// is how hard the effect is to notice; `perceive` (notches) is this fighter's noticing, absent = no edge. Lines are resolved when written, never stored hidden.
export function validateTempoChannels(f) {
    if(f.perceive !== undefined && !Number.isFinite(f.perceive)) return false;
    if(f.channels === undefined) return true;
    return !!f.channels && typeof f.channels === 'object' && Object.entries(f.channels).every(([m, c]) => f.moves.includes(m) && c && CHANNEL_IDS.includes(c.channel) &&
        typeof c.text === 'string' && c.text.length > 0 && c.text.length <= 200 && (c.neutral === undefined || (typeof c.neutral === 'string' && c.neutral.length <= 200)) && (c.conceal === undefined || (Number.isFinite(c.conceal) && c.conceal >= 0)));
}
const active = (b, side) => Object.keys(b.fighters).filter(id => b.fighters[id].status === 'active' && (!side || b.fighters[id].side === side));

export function validateTempoBattle(b, session, state) {
    check(b?.schema === TEMPO_SCHEMA && session && typeof session.definitionId === 'string' && typeof b.id === 'string' && b.id, 'Invalid tempo fight binding.');
    check(natural(b.seed) && b.seed > 0 && b.seed <= 0xffffffff && natural(b.actions) && natural(b.now) && natural(b.seconds) && natural(b.held) && natural(b.floor), 'Invalid saved tempo fight.');
    const recovery = b.conditions?.heavySwingRecovery;
    check(recovery === undefined || natural(recovery), 'Invalid heavy swing recovery.');
    check(b.worst === undefined || (b.worst && typeof b.worst === 'object' && Object.values(b.worst).every(w => typeof w.holder === 'string' && typeof w.subject === 'string' && Number.isSafeInteger(w.severity) && w.severity >= 0 && w.severity <= 4 && Number.isFinite(w.amount) && w.amount >= 0 && typeof w.place === 'string')), 'Invalid tempo witness record.');
    check(b.hits === undefined || (Array.isArray(b.hits) && b.hits.length <= TEMPO_LOG_LINES && b.hits.every(h => typeof h.actor === 'string' && typeof h.target === 'string' && typeof h.slot === 'string' && Number.isFinite(h.dmg) && Number.isFinite(h.stopped) && Number.isFinite(h.multiplier ?? 1) && (h.split === undefined || (h.split && typeof h.split === 'object')) && (h.injury === undefined || typeof h.injury === 'string'))), 'Invalid tempo hit record.');
    check(validateExit(b.exit), 'Invalid tempo exit record.');
    check(validateTempoStakes(b.stakes), 'Invalid tempo stakes.');
    check(b.terms === undefined || (b.terms && typeof b.terms === 'object' && Object.entries(b.terms).every(([k, v]) => ['beast', 'person', 'other'].includes(k) && ['finish', 'spare', 'take_alive', 'ask'].includes(v))), 'Invalid tempo terms.');
    check(b.fate === undefined || (b.fate && typeof b.fate === 'object' && Object.entries(b.fate).every(([id, by]) => b.fighters?.[id]?.end === 'downed' && b.fighters?.[by])), 'Invalid tempo fate window.');
    check(Array.isArray(b.log) && b.log.length <= TEMPO_LOG_LINES && typeof b.last === 'string' && b.last.length <= 500 && b.result === null, 'Invalid tempo log.');
    const ids = Object.keys(b.fighters || {});
    // Crowds (TF4, 2026-11-21): optional, so a fight saved without one reads as before and the schema stays 7. Each names its members
    // once, front first; every member is a fighter on the far side of the player.
    const inCrowds = Object.values(b.crowds || {}).flatMap(c => c?.order || []);
    check(b.crowds === undefined || (b.crowds && typeof b.crowds === 'object' && Object.values(b.crowds).every(c => c && typeof c.name === 'string' && c.name.length > 0 && c.name.length <= 80 &&
        Array.isArray(c.order) && c.order.length > 1 && c.order.every(m => b.fighters?.[m]?.side === 'b')) && new Set(inCrowds).size === inCrowds.length), 'Invalid tempo crowd.');
    check(ids.includes('player') && b.fighters.player.side === 'a' && ids.some(id => b.fighters[id].side === 'b'), 'Invalid tempo roster.');
    const essence = b.fighters.player.means?.essence;
    check(b.startEssence === undefined || (natural(b.startEssence) && natural(essence) && essence <= b.startEssence), 'Invalid tempo starting essence.');
    for(const id of ids) {
        const f = b.fighters[id];
        const start = f.startVitals;
        check(start === undefined || (start && nonnegative(start.health) && nonnegative(start.stamina)), 'Invalid tempo starting vitals.');
        check(['a', 'b'].includes(f.side) && natural(f.ready) && f.speed > 0 && Number.isFinite(f.hp) && f.hp >= 0 && f.hp <= f.maxHp && f.stamina >= 0 && f.stamina <= f.maxStamina &&
            ['active', 'down', 'left'].includes(f.status) && Array.isArray(f.moves) && f.moves.every(m => TEMPO_ALLOWED_MOVE_IDS.includes(m) || !!f.kit?.[m]) && validateTempoKit(f, TEMPO_ALLOWED_MOVE_IDS) && validateTempoStock(f.stock, ids, id) && (f.tags === undefined || (Array.isArray(f.tags) && f.tags.length <= 8 && f.tags.every(t => typeof t === 'string' && t.length > 0 && t.length <= 32))) && validateTempoChannels(f) && f.profile?.stats && (f.ally === undefined || (f.side === 'a' && validateAlly(f.ally))) && validateParts(f.parts) && validateGoals(f.goals) && (f.learned === undefined || (f.learned && typeof f.learned === 'object' && Object.values(f.learned).every(v => typeof v === 'string'))) && (f.tries === undefined || natural(f.tries)) && (f.purse === undefined || natural(f.purse)) && (f.robbed === undefined || natural(f.robbed)) && (f.heard === undefined || (Number.isFinite(f.heard.atk) && f.heard.atk >= 0 && typeof f.heard.from === 'string' && f.heard.from.length > 0 && f.heard.from.length <= 200)) && (f.seen === undefined || (natural(f.seen.blows) && f.seen.blows > 0 && Number.isFinite(f.seen.total) && f.seen.total >= 0)), 'Invalid saved tempo fighter.');
        check(f.shell === undefined || (f.side === 'b' && f.shell && natural(f.shell.coreHp) && f.shell.coreHp > b.floor &&
            f.shell.coreHp < f.maxHp && natural(f.shell.coreSpeed) && f.shell.coreSpeed > 0), 'Invalid tempo shell.');
        check(f.ink === undefined || (f.side === 'b' && ['unread', 'read', 'spent'].includes(f.ink)), 'Invalid stance reading.');
        check(f.torn === undefined || (id === 'player' && natural(f.torn) && f.torn < f.maxHp && f.hp <= f.maxHp - f.torn), 'Invalid torn health.');
        check(f.facets === undefined || (f.side === 'b' && Array.isArray(f.facets) && f.facets.length === 2 &&
            f.facets.every((facet, index) => facet && facet.id === ['impact', 'power'][index] &&
                natural(facet.max) && facet.max > 0 && nonnegative(facet.hp) && facet.hp <= facet.max)), 'Invalid prism defenses.');
        const anchor = f.healthAnchor;
        check(anchor === undefined || (anchor && typeof anchor.id === 'string' && anchor.id !== id &&
            b.fighters[anchor.id]?.side === f.side && f.side === 'b' &&
            nonnegative(anchor.pool) && natural(anchor.max) && anchor.max > 0 && anchor.pool <= anchor.max), 'Invalid tempo health anchor.');
        // Carried things (FCD7, optional, so the schema stays 7): `carries` (player only) names the inventory key behind a means and its count at
        // the start; the spent difference is written back once at settlement. `used` counts each use row's uses.
        check(f.carries === undefined || (id === 'player' && f.carries && typeof f.carries === 'object' && Object.entries(f.carries).every(([q, c]) =>
            c && typeof c.key === 'string' && c.key.length > 0 && natural(c.start) && natural(f.means?.[q]) && f.means[q] <= c.start)), 'Invalid carried things in a tempo fight.');
        check(f.used === undefined || (f.used && typeof f.used === 'object' && Object.entries(f.used).every(([m, n]) => f.kit?.[m]?.use && natural(n) && n > 0)), 'Invalid tempo item uses.');
        check(f.ratStep === undefined ? !f.moves.includes(RAT_STEP_MOVE) :
            id === 'player' && f.moves.includes(RAT_STEP_MOVE) && typeof f.ratStep.mastered === 'boolean' &&
            (f.ratStep.opening === null || (b.fighters[f.ratStep.opening]?.side === 'b' && typeof f.ratStep.opening === 'string')), 'Invalid Rat-step record.');
        if(state && id !== 'player') check(!state.simulation.people[id] || state.simulation.people[id].life === 'alive', 'Unavailable tempo fighter.');
    }
    // An open fight can also be waiting on the fate of a downed body (CBC4 window) with no foe still standing.
    check(active(b, 'a').length && (active(b, 'b').length || Object.keys(b.fate || {}).length), 'A tempo fight needs fighters on both sides while open.');
    return b;
}
