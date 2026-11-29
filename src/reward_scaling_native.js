import {registerDomain} from './domain_registry.js';
import {character} from './data/character.js';
import {VILLAGE_REWARD as rule} from './data/reward_scaling.js';
import {emptyFamiliarity, readFamiliarity, readRewardRule, recordKill, scaleReward} from './reward_scaling.js';

readRewardRule(rule);
let state = emptyFamiliarity();

const pct = n => Math.round(n * 100) + '%';
const trim = n => String(Math.round(n * 100) / 100);

// One settled defeat of an opponent kind. Returns the scaled XP and the Reports
// line that names it. Familiarity moves once per settled kill, at the kill.
export function settleDefeatXp({kind, rank, base}) {
    if (!(base > 0) || !Number.isFinite(rank)) return {amount: base};
    const holderLevel = character.getLevelableComponent().current_level || 0;
    const opponentLevel = (rank - 1) * rule.levelPerRank, seen = state.kills[kind] ?? 0;
    const result = scaleReward(rule, base, {holderLevel, opponentLevel, familiarity: seen});
    state = recordKill(state, kind);
    return {amount: result.amount, line: rewardLine(kind, result, opponentLevel, holderLevel, seen)};
}

function rewardLine(kind, r, opponentLevel, holderLevel, seen) {
    if (Math.abs(r.factor - 1) < .05) return undefined;
    const why = [];
    if (Math.abs(r.byGap - 1) >= .05) why.push(r.gap > 0 ? `it stands ${r.gap} levels above you` : `it is ${-r.gap} levels below you`);
    if (r.byFamiliarity < .95) why.push(`you have beaten ${seen} of its kind`);
    return `${kind}: ${trim(r.amount)} XP instead of ${trim(r.base)} (${pct(r.factor)}) because ${why.join(' and ')}.`;
}

registerDomain({id: 'reward_familiarity', initialState: emptyFamiliarity,
    validate: saved => readFamiliarity(saved), load: saved => { state = readFamiliarity(saved); },
    save: () => Object.keys(state.kills).length ? structuredClone(state) : undefined});
