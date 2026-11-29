// World rows for the shared defeat credit law. `pool` is the exponent on party size
// (0 = a fixed pool split evenly, 1 = every member earns a full reward); `groupGap`
// shifts a member's gap up when fighting in a group; `bond` is the fraction of a
// bonded partner's slice that also reaches the other. `reward` is an SM2 row.
// Numbers are dials with reasons; held-out cases cite census records only.
import {VILLAGE_REWARD} from './reward_scaling.js';

// Village. The road contest pays a small base; Mara is a few levels above a fresh hero and
// Lio, an association porter, is a level-one fighter. A pair splits a pool of base times root two.
export const VILLAGE_CREDIT = {
    world: 'base.frontier',
    pool: .5, groupGap: 3, bond: .5,
    reward: {...VILLAGE_REWARD, familiarity: {decay: 1, floor: 1}},
    bonded: [['player', 'partyPartner']],
    levels: {partyPartner: 1},
    contest: {opponent: 'roadRival', base: 12, level: 3, credited: ['active', 'yielded', 'exhausted']},
};

const flat = {decay: 1, floor: 1};
export const creditCases = [
    {id: 'azarinth', sources: [['az.rule.skill-growth', 'zh ch10 p11-13'], ['az.custom.skill-progression', 'zh ch15 p4'],
        ['az.custom.level-and-defeat-rewards', 'zh ch50'], ['az.custom.level-progression', 'zh ch56 p47,p124']],
        rule: {pool: 0, groupGap: 10, bond: 0, reward: {gap: [[-20, .3], [0, 1], [10, 1.4], [30, 2], [50, 3]], familiarity: flat, floor: .05}},
        party: 5, solo: 5},
    {id: 'dragoneye', sources: [['bdm.custom.beast-tamer', 'bdmc039 zh40 p40']],
        rule: {pool: .5, groupGap: 2, bond: .5, reward: {gap: [[-5, .1], [0, 1], [5, 1.8]], familiarity: flat, floor: .02}},
        bonded: [['holder', 'beast']], pair: true},
    {id: 'dungeon-crawler', sources: [['dcc.other.party', 'en b1 c4 p102']],
        rule: {pool: .5, groupGap: 0, bond: 0, reward: {gap: [[-10, .3], [0, 1], [10, 2]], familiarity: flat, floor: .1}}},
    {id: 'randidly', sources: [['rg.other.party-experience-share', 'en b5 c9 p11']],
        rule: {pool: .5, groupGap: 0, bond: 0, reward: {gap: [[-10, .3], [0, 1], [10, 2]], familiarity: flat, floor: .1}}},
];
