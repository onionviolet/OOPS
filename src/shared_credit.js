// SM3 · Shared defeat credit. World-neutral law over data rows, built on the SM2
// gap curve. A defeat pays a pool: one holder takes the whole reward, a party's pool
// grows as members ^ pool (so each member's slice dilutes) and each member reads the
// gap with a group shift. Bonded pairs add a fraction of each other's slice, both
// ways. Only members present at settlement are credited, and a share is never zero.
import {readRewardRule, rewardFactor} from './reward_scaling.js';

export function readCreditRule(rule) {
    const {pool, groupGap, bond, reward} = rule ?? {};
    if (!Number.isFinite(pool) || pool < 0 || pool > 1) throw Error('A credit row needs a pool exponent from 0 to 1.');
    if (!Number.isFinite(groupGap) || groupGap < 0) throw Error('A credit row needs a non-negative group gap shift.');
    if (!Number.isFinite(bond) || bond < 0 || bond > 1) throw Error('A credit row needs a bond fraction from 0 to 1.');
    readRewardRule(reward);
    return rule;
}

// members: [{id, level, present}], bonded: [[idA, idB]]. Returns one entry per credited member.
export function shareCredit(rule, {base, opponentLevel, members, bonded = []}) {
    const credited = members.filter(m => m.present);
    const n = credited.length;
    if (!n) return {pool: 0, shares: []};
    const pool = base * n ** rule.pool, slice = pool / n, shift = n > 1 ? rule.groupGap : 0;
    const own = Object.fromEntries(credited.map(m => {
        const r = rewardFactor(rule.reward, {holderLevel: m.level - shift, opponentLevel});
        return [m.id, {id: m.id, slice, factor: r.factor, gap: opponentLevel - m.level, xp: slice * r.factor}];
    }));
    const shares = credited.map(m => {
        const mates = bonded.filter(pair => pair.includes(m.id)).map(pair => pair.find(id => id !== m.id)).filter(id => own[id]);
        const fromPartner = mates.reduce((sum, id) => sum + rule.bond * own[id].xp, 0);
        return {...own[m.id], fromPartner, xp: own[m.id].xp + fromPartner};
    });
    return {pool, shares};
}
