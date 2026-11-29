// SM2 · Opponent-relative reward scaling. World-neutral law over data rows.
// A defeat reward is the base reward times a continuous factor from the level gap
// (opponent minus holder) and from how often the holder has already beaten this
// kind. Conditions scale the effect; the factor never drops below the row's floor.
export const REWARD_FAMILIARITY_SCHEMA = 'reward.familiarity@1';
export const FAMILIARITY_KINDS = 64;
export const FAMILIARITY_COUNT = 999;

export function readRewardRule(rule) {
    const {gap, familiarity, floor, cap} = rule ?? {};
    if (!Array.isArray(gap) || gap.length < 2 || gap.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || p[1] <= 0) ||
        gap.some((p, i) => i && p[0] <= gap[i - 1][0])) throw Error('A reward row needs ascending gap points with positive multipliers.');
    if (!Number.isFinite(floor) || floor <= 0 || floor > 1) throw Error('A reward row needs a floor above zero.');
    if (cap !== undefined && !(cap >= floor)) throw Error('A reward cap sits at or above the floor.');
    if (!familiarity || !(familiarity.decay > 0 && familiarity.decay <= 1) || !(familiarity.floor > 0 && familiarity.floor <= 1)) throw Error('A reward row needs a familiarity decay and floor.');
    return rule;
}

// Piecewise linear, clamped at the outer points.
export function levelGapFactor(rule, gap) {
    const points = rule.gap;
    if (gap <= points[0][0]) return points[0][1];
    if (gap >= points.at(-1)[0]) return points.at(-1)[1];
    const i = points.findIndex(p => p[0] >= gap), [x0, y0] = points[i - 1], [x1, y1] = points[i];
    return y0 + (y1 - y0) * (gap - x0) / (x1 - x0);
}

// Exponential approach from 1 down to the familiarity floor.
export function familiarityFactor(rule, count) {
    const {decay, floor} = rule.familiarity;
    return floor + (1 - floor) * decay ** Math.max(0, count);
}

export function rewardFactor(rule, {holderLevel, opponentLevel, familiarity = 0}) {
    const gap = opponentLevel - holderLevel, byGap = levelGapFactor(rule, gap), byFamiliarity = familiarityFactor(rule, familiarity);
    const raw = byGap * byFamiliarity, capped = Math.min(rule.cap ?? Infinity, raw);
    return {gap, byGap, byFamiliarity, factor: Math.max(rule.floor, capped), floored: capped < rule.floor};
}

export function scaleReward(rule, base, facts) {
    const result = rewardFactor(rule, facts);
    return {...result, base, amount: base * result.factor};
}

export const emptyFamiliarity = () => ({schema: REWARD_FAMILIARITY_SCHEMA, kills: {}});

export function readFamiliarity(value) {
    if (value === undefined || value === null) return emptyFamiliarity();
    if (value.schema !== REWARD_FAMILIARITY_SCHEMA || !value.kills || typeof value.kills !== 'object' || Array.isArray(value.kills)) throw Error('Invalid kill familiarity.');
    const entries = Object.entries(value.kills);
    if (entries.length > FAMILIARITY_KINDS || entries.some(([kind, n]) => !kind || !Number.isInteger(n) || n < 1 || n > FAMILIARITY_COUNT)) throw Error('Invalid kill familiarity.');
    return {schema: REWARD_FAMILIARITY_SCHEMA, kills: Object.fromEntries(entries)};
}

// One settled kill. The map keeps the most recent kinds when it is full, so
// object order is recency order.
export function recordKill(state, kind) {
    const {[kind]: seen = 0, ...rest} = state.kills;
    const entries = Object.entries({...rest, [kind]: Math.min(FAMILIARITY_COUNT, seen + 1)}).slice(-FAMILIARITY_KINDS);
    return {schema: REWARD_FAMILIARITY_SCHEMA, kills: Object.fromEntries(entries)};
}
