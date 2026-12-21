// Reading profiles by kind of book (schema 1.7). One shared schema for every book; a profile only picks which passes run and adds
// one emphasis paragraph per pass, so the rows stay comparable across books. Proposal: docs/research/reader-audit-2026-12-11/READER_REDESIGN_PROPOSAL.md.
// The world-to-profile map is an agent classification (2026-12-11), not Weibao's ruling; change a world's profile here and re-plan.

const NARRATIVE = ['census', 'scenes', 'rules', 'people', 'texture', 'story'];

export const PROFILES = Object.freeze({
    scheme: {
        label: 'Mystery and scheming (hidden systems, investigation, plans)',
        passes: NARRATIVE,
        emphasis: {
            story: 'This book hides its system. Weight clues, questions and payoffs, and the lead\'s hypotheses, tests and corrections (record each as a thread step or a clue with its own locator). In fights, record the information or preparation that decided it.',
            rules: 'Record partial or rumoured rules too, labelled U or I, with the source who states them; later shards may confirm or contradict them.',
        },
    },
    progression: {
        label: 'Progression, LitRPG and cultivation (ranks, skills, numbers)',
        passes: NARRATIVE,
        emphasis: {
            rules: 'For every skill, class, technique or rank shown, fill the ability block: rank or tier as printed, how it grows, its cost, its limits and what counters it. Record numbers exactly as printed (levels, stats, cooldowns).',
            story: 'Fights are central. Record each exchange and which ability, item or preparation decided it, and whether that factor was shown earlier in this shard.',
        },
    },
    loop: {
        label: 'Time loop, regression and instance structures',
        passes: NARRATIVE,
        emphasis: {
            rules: 'Record reset rules exactly: trigger, span, what resets, what is kept, who remembers. Record what the lead carries across resets.',
            story: 'Record plans that span resets as threads, and knowledge the lead gains or loses at a reset as clues or payoffs.',
        },
    },
    cozy: {
        label: 'Slice of life and cozy (community, routine, economy)',
        passes: NARRATIVE,
        emphasis: {
            story: 'Fights may be rare; do not invent them. Weight threads about relationships, work and community, and each new place or institution as a world layer.',
            texture: 'Routines, prices, trades and customs matter most in this book; record every one shown.',
        },
    },
    epic: {
        label: 'General fantasy and adventure',
        passes: NARRATIVE,
        emphasis: {},
    },
    rulebook: {
        label: 'Tabletop rulebook (no plot)',
        passes: ['census', 'rules', 'texture'],
        emphasis: {
            rules: 'This is a rulebook: record each rule\'s numbers, tables and procedures exactly, and the ability block for each power, skill or item with rank, cost, limits and counters.',
        },
    },
});

const WORLD_PROFILE = Object.freeze({
    lotm: 'scheme', coi: 'scheme', ri: 'scheme', worm: 'scheme', pge: 'scheme', pl: 'scheme', gc: 'scheme',
    // ttks1 to ttks4 titles are unchecked: epic (no emphasis) until someone confirms them. ttks5 is Life Instance Game (instances).
    ttks1: 'epic', ttks2: 'epic', ttks3: 'epic', ttks4: 'epic', ttks5: 'loop',
    mol: 'loop', mnl: 'loop', sg: 'loop', rtoc: 'loop', pr: 'loop', wtc: 'loop',
    ph: 'progression', hwfwm: 'progression', dcc: 'progression', az: 'progression', poa: 'progression', bdm: 'progression',
    chry: 'progression', mlm: 'progression', rg: 'progression', toa: 'progression', motf: 'progression', sup: 'progression',
    fod: 'progression', stc: 'progression', rune: 'progression', thr: 'progression', ark: 'progression', mb: 'progression',
    eld: 'progression', mm: 'progression', dc: 'progression', ss: 'progression',
    boc: 'cozy', twi: 'cozy', dl: 'cozy', cbun: 'cozy', asl: 'cozy',
    hp: 'epic', yas: 'epic', wus: 'epic', rak: 'epic', vs: 'epic', sth: 'epic',
    cyberpunk: 'rulebook', shadowrun: 'rulebook',
});

/** Profile id for a world; a book typed as a PDF rulebook falls back to `rulebook`, anything else unknown to `epic`. */
export function profileId(world, {type} = {}) {
    if (WORLD_PROFILE[world]) return WORLD_PROFILE[world];
    return type === 'pdf-pages' ? 'rulebook' : 'epic';
}

export function readingProfile(world, opts) {
    const id = profileId(world, opts);
    return {id, ...PROFILES[id]};
}

/** The emphasis paragraph for one pass, or '' when the profile has none. */
export function profileEmphasis(world, pass, opts) {
    const p = readingProfile(world, opts), text = p.emphasis[pass];
    return text ? `Reading profile: ${p.label}. ${text}` : '';
}
