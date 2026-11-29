// World rows for the opponent-relative reward law. Each number is a dial with a
// reason; a held-out case cites census records (ids and locators only).
// Gap points are [opponent level minus holder level, multiplier].

// Village. Gentle on purpose: the old flat payout is the gap-zero, first-kill value.
// Opponent level derives from the bestiary rank: 2 levels per rank above the first.
export const VILLAGE_REWARD = {
    world: 'base.frontier',
    levelPerRank: 2,
    gap: [[-10, .2], [-5, .5], [-2, .85], [0, 1], [3, 1.25], [6, 1.6], [12, 2.5]],
    familiarity: {decay: .96, floor: .4},
    floor: .1,
};

// Held-out cases. Thresholds are the stated scene gaps (AZ12); multipliers are our dials.
export const rewardCases = [
    {id: 'azarinth', sources: [['az.custom.defeat-rewards', 'zh ch4 p91'], ['az.custom.level-reward-system', 'zh ch38 p72'],
        ['az.law.kingsguard-bonus-experience', 'en b3 c81 p23'], ['az.custom.level-advancement', 'zh ch44 p8']],
        rule: {gap: [[-20, .3], [0, 1], [10, 1.4], [30, 2], [50, 3], [100, 5], [200, 8]], familiarity: {decay: .9, floor: .2}, floor: .05},
        gaps: [-20, 0, 10, 50, 140]},
    {id: 'primal-hunter', sources: [['ph.law.bonus-experience-higher-level-kill', 'en b8 c40 p42'], ['ph.other.kill-bonus-experience', 'en b10 c29 p43']],
        rule: {gap: [[-10, .3], [0, 1], [5, 1.5], [15, 2.5], [40, 4]], familiarity: {decay: .95, floor: .5}, floor: .1},
        gaps: [-10, 0, 5, 40]},
    {id: 'dragoneye', sources: [['bdm.custom.class-experience', 'bdmc023 zh23 p30'], ['bdm.rule.class-experience', 'bdmc013']],
        rule: {gap: [[-5, .05], [0, 1], [5, 1.8]], familiarity: {decay: .7, floor: .05}, floor: .02},
        gaps: [-5, 0, 5]},
];
