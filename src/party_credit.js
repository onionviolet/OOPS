import {VILLAGE_CREDIT as rule} from './data/shared_credit.js';
import {readCreditRule, shareCredit} from './shared_credit.js';

readCreditRule(rule);
const trim = n => String(Math.round(n * 10) / 10);
const names = {player: 'you', partyPartner: 'Lio'};

// Settles one won road contest from who was still part of it at the end.
// Returns what each participant earned and the Reports line that names it.
export function partyCredit({playerLevel = 0, helperStatus, result}) {
    if (result !== 'won') return null;
    const {contest} = rule, partner = 'partyPartner';
    const members = [{id: 'player', level: playerLevel, present: true},
        {id: partner, level: rule.levels[partner], present: contest.credited.includes(helperStatus)}];
    const {pool, shares} = shareCredit(rule, {base: contest.base, opponentLevel: contest.level, members, bonded: rule.bonded});
    const part = shares.map(s => `${names[s.id]} ${trim(s.xp)} XP`);
    const why = shares.length > 1
        ? `a pool of ${trim(pool)} split two ways, and the partner bond adds ${trim(shares[0].fromPartner)} to you and ${trim(shares[1].fromPartner)} to Lio`
        : `Lio had stepped out (${helperStatus}), so the whole reward is yours`;
    return {session: 'road-contest', shares, line: `Shared credit for Mara's yield: ${part.join(', ')}. ${why[0].toUpperCase() + why.slice(1)}.`};
}
