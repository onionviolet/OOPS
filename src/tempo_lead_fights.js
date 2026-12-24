// One live fight in each lead's world (Weibao, 2026-11-14: "refining combat system to account for new possiblity while still being
// familar? and transfering across all the worlds"). The same tempo fight, card and result line run in Klein's Tingen, Harry's Hogwarts and
// Fang Yuan's mountain; each world supplies its usual frame (PROCEDURAL_CARRY_OUT round 2, WS1-WS3) as a preset with its reasons, and its
// own means as kit rows (tempo_kit.js). Proposals under AD32/AD56: the openers are original encounters beside canon, not book scenes, and
// every number is an authored dial with its reason (AD49 calibration against held-back source fights is the next step, WS5).
// Leaf of the world packs: reads each world's own facts, registers through tempo_starters.js, writes back in the fight's own commit.
import {registerTempoOpener} from './tempo_starters.js';
import {lotmLight} from './book_world_lotm_events.js';
import {practiseDuelKit} from './hp_duel_mastery.js';
import {riLeadDayFacts, RI_LEAD_DAY, RI_DAY_DIETS, RI_DAY_ITEMS, RI_WOLF_AT_WALL, RI_WOLF_PART_ITEMS, RI_MEAT_NOTE} from './ri_lead_day_facts.js';
import {riWolfFoe, riWolfParts, riRecordWolfKill, riWolfTideView, RI_WOLF_TIDE_FACT, RI_WOLF_TIDE_DIALS, RI_WOLF_SPECIES} from './ri_wolf_tide.js';

const key = id => JSON.stringify({id});
const held = (context, id) => Number(context.gameplay?.player?.inventory?.[key(id)] || 0);
const busy = state => !!(state.simulation?.sessions && Object.keys(state.simulation.sessions).length);
const you = ({me, vitals, parts}, extra = {}) => ({id: 'player', name: 'You', side: 'a', speed: 100, parts, hp: vitals.health, maxHp: vitals.max_health,
    stamina: vitals.stamina, maxStamina: vitals.max_stamina, profile: me, perception: me.stats.intuition ?? 5, stealth: me.stats.agility ?? 5, ...extra});
const foe = (helpers, {id, name, hp, body, ...extra}) => ({id, name, side: 'b', speed: 100, hp, maxHp: hp, stamina: 10, maxStamina: 10,
    profile: helpers.enemyProfile({...body, health: hp, max_stamina: 10}, name, id), perception: 5, stealth: 5, ...extra});
const PLAIN = ['jab', 'swing', 'guard', 'tend', 'withdraw', 'yield'];

// --- Lord of the Mysteries: Tingen. WS3 (inference): open fights are rare and dangerous, and a death brings the police and the
// Nighthawks' attention. The usual frame for an ordinary man is a street robbery that goes wrong: no rules, knives out.
export const TINGEN_BRAWL = Object.freeze({
    foeHp: {value: 24, why: 'A desperate dock labourer: tougher than a clerk, no trained fighter (tempo scale, as the road rival).'},
    temper: {value: .7, why: 'Authored: he keeps the knife under his coat until he has taken about a third of a beating; then his temper goes.'},
    knife: {value: 1.3, why: 'A short knife cuts harder than a fist and is as quick; it does not reach further.'},
});
// The stakes move during the fight (Weibao, 2026-11-14: "Can change mid way through"): it starts as a robbery, and the knife comes out when
// he is hurt or you go for the kill. Once it can kill, a man you drop waits for your choice.
const TINGEN_STAKES = {preset: 'mugging', stakes: 'your purse',
    text: 'A robbery in a back lane. He wants your purse, not your life, and keeps a knife under his coat. Hurt him and it may come out.',
    why: 'WS3: open fights in Tingen are rare and dangerous. A drawn knife makes it a fight that can kill; a plea can take it back. A death in a Tingen lane brings the police.'};
registerTempoOpener({id: 'lotm.lane.knife', label: 'Face the knifeman in the back lane', meets: {kind: 'person', preset: 'mugging'},
    text: 'A man with a knife steps out of an alley off Iron Cross Street and wants your purse. It can turn deadly either way.',
    owns: id => id === 'lotm-lane-knife',
    quote(state) {
        if(state.actors?.player?.worldId !== 'book.lotm.tingen' || !state.lotm) return {visible: false};
        if(busy(state)) return {visible: true, eligible: false, reason: 'Another encounter is already open.'};
        return {visible: true, eligible: true, reason: 'A robbery, until the knife comes out. Then whether he lives is your choice. If he drops you, you wake hurt.'};
    },
    spec: (state, context, helpers) => ({id: 'lotm-lane-knife', title: 'A knifeman in the back lane', floor: 1, stakes: TINGEN_STAKES,
        conditions: {light: lotmLight(state).night ? 'dark' : 'day', place: 'Tingen back lane'},
        fighters: [you(helpers, {moves: PLAIN}),
            foe(helpers, {id: 'lotm.lane.knifeman', name: 'The knifeman', hp: TINGEN_BRAWL.foeHp.value, body: {attack: 6, agility: 5, dexterity: 6, intuition: 5, attack_speed: .9, defense: 1, crit_rate: .08, crit_multiplier: 1.5, attack_count: 1},
                goals: {survive: .7, aim: .3}, tags: ['person'], wants: 'He wants your purse, not your life. Hurt him and the knife may come out.',
                heard: {atk: 12, from: 'A lamplighter swears the knifeman of the back lanes hits like a dock porter.'},
                // PS48: what he carries if you go through his pockets: a few pence from the night's work (authored; dial).
                purse: 7,
                fateText: {finish: 'He dies in the lane. A death in Tingen brings the police, and someone may have seen.', spare: 'He crawls off into the alley. He will remember your face.'},
                kit: {knife: {label: 'Knife thrust', text: 'A short, quick stab.', cost: 3, power: TINGEN_BRAWL.knife.value, escalates: true, whenHurt: TINGEN_BRAWL.temper.value, why: TINGEN_BRAWL.knife.why}}})]}),
});

// --- Harry Potter: Hogwarts. WS1: fights end in disarming, a jinx, a bind or a teacher arriving. A student's repertoire is jinxes; adults
// step in; a wand keeps a record of its casts and the Ministry answers serious harm. Not lethal by default.
export const HOGWARTS_DUEL = Object.freeze({
    stopAt: {value: 60, why: 'A corridor is never empty for long: about a minute of fighting before a teacher rounds the corner (WS1).'},
    snatch: {value: .9, why: 'Grabbing a wand hand at arm\'s reach is a plain struggle, a little harder than landing a punch.'},
});
const SPELL = {
    legLock: {label: 'Locomotor Mortis', text: 'The Leg-Locker Curse: the legs snap together.', cost: 4, power: 0, hit: 1.2, needs: {wand: 1}, stun: 8,
        why: 'The Leg-Locker Curse (B1 p175, p178): the target hops or falls and loses time. Taught as a first-year jinx; holds about two moves (authored).'},
    bind: {label: 'Petrificus Totalus', text: 'The Full Body-Bind: the body locks rigid and topples.', cost: 6, power: 0, hit: .8, needs: {wand: 1}, binds: true,
        why: 'The Full Body-Bind (B1 p219): the body stays rigid after it falls. Harder to land than a jinx; it ends their part in the fight unharmed.'},
    snatch: {label: 'Snatch the wand', text: 'Close in and wrench the wand out of their hand.', cost: 4, power: 0, hit: HOGWARTS_DUEL.snatch.value, takes: {wand: 1},
        why: 'Disarming by hand: a first-year does not yet know the Disarming Charm (taught at the Duelling Club, B2), but a wand can be grabbed. In a duel, losing the wand ends it. ' + HOGWARTS_DUEL.snatch.why},
};
const HOGWARTS_STAKES = {preset: 'duel', stopAt: HOGWARTS_DUEL.stopAt.value, stakes: 'house pride',
    stopText: 'Professor McGonagall rounds the corner. "Wands away, both of you!" The duel is over.',
    text: 'A corridor duel: it ends when someone loses their wand, is bound, gives way, or a teacher arrives. Nobody dies in a school corridor.',
    why: 'WS1: students know jinxes, adults step in, and the Ministry answers serious harm, so this frame is not lethal.'};
registerTempoOpener({id: 'hp.corridor.draco', label: 'Answer Malfoy in the corridor (duel)', meets: {kind: 'person', preset: 'duel'},
    text: 'Malfoy blocks the third-floor corridor with his wand out. A schoolyard duel: wands, jinxes, and a teacher never far.',
    owns: id => id === 'hp-corridor-draco',
    quote(state) {
        const a = state.actors?.player;
        if(a?.worldId !== 'book.hp.lead.world' || !a.facts?.['hp.lead.atSchool']) return {visible: false};
        if(busy(state)) return {visible: true, eligible: false, reason: 'Another encounter is already open.'};
        return {visible: true, eligible: true, reason: 'Not deadly: a teacher stops it within about a minute. Losing your wand ends it.'};
    },
    spec: (state, context, helpers) => ({id: 'hp-corridor-draco', title: 'Malfoy in the corridor', floor: 1, stakes: HOGWARTS_STAKES,
        conditions: {light: 'day', place: 'Third-floor corridor'},
        // Practice counts (foundation run, hp_duel_mastery.js): Harry's jinx practice raises his own Leg-Locker and Body-Bind, under the kit cap.
        fighters: practiseDuelKit(state, [you(helpers, {moves: [...PLAIN, 'leg_lock', 'body_bind', 'snatch'], kit: {leg_lock: SPELL.legLock, body_bind: SPELL.bind, snatch: SPELL.snatch}, means: {wand: 1}}),
            foe(helpers, {id: 'hp.corridor.draco', name: 'Draco Malfoy', hp: 20, body: {attack: 4, agility: 6, dexterity: 6, intuition: 5, attack_speed: 1, defense: 1, crit_rate: .05, crit_multiplier: 1.3, attack_count: 1},
                goals: {survive: .6, aim: .4}, means: {wand: 1}, tags: ['person'], wants: 'He wants to beat you in front of the others, not to hurt you badly.', kit: {leg_lock: SPELL.legLock, snatch: SPELL.snatch}})], {leg_lock: 'leg-lock', body_bind: 'body-bind'})}),
});

// --- Reverend Insanity: the wolf tide (Fang Yuan's lead life). WS2: killing is common outside the walls. His Gu are items in his own
// inventory and his essence is his own reserve; the fight spends both for real and writes them back once, in its own commit.
export const WOLF_HUNT = Object.freeze({
    heavySwingRecovery: {value: 2, why: 'Authored: planting your feet again beyond the wall takes about one Brace worth of time after a heavy swing.'},
    bladeForce: {value: 12, why: 'A Moonglow blade cuts by the Gu, not the arm: about two fifths of a wolf, so three clean throws kill one (the contest pack\'s moonglow_blade drops a crippled wolf in one; a healthy one takes more).'},
    boarForce: {value: 6, why: 'Authored: a boar\'s strength behind a fist, half a blade. Enough to kill a hurt wolf.'},
    moonblade: {value: 4, why: 'Four parts a throw (the contest pack\'s moonglow_blade row, ch122-123).'},
    jade: {value: 2, why: 'Authored: White Jade Gu holds while it is fed essence; two parts keep it up for one blow.'},
    boar: {value: 1, why: 'Authored: Black Boar Gu\'s strength is cheap to call on, one part a blow.'},
    woundCarried: {value: .7, why: 'Authored: a wound from the same night\'s patrol (the day report\'s injured fact) leaves about seven tenths of your health for the fight.'},
    hidden: {value: 7, why: 'Authored: the killer move pays both Gu at once, the blade\'s four and three for the Stealth Rock Gu to hide the gathering.'},
    feed: {value: 4, why: 'Authored (FCD6): a meal is handed over at once at home, but in a fight you take your eyes off the wolves to do it, about a Brace and a half.'},
});
// Feeding the Moonglow Gu mid-fight (FCD6, FCD7) is the day extension's own meal rule (RI_DAY_DIETS, the row its Feed command is built from):
// the same food, the same count, and the same fed note, written once at settlement. Offered only while the Gu is hungry, since that is when it
// blocks the blade; when it is only due, the petals are not fight-relevant and stay behind Open pack.
const MOONGLOW_DIET = RI_DAY_DIETS.find(d => d.slot === 'moonglow');
const FEED = 'feed_moonglow', PETALS = 'petals';
const moonglowHungry = state => !!riLeadDayFacts(state)[`book.ri.lead.day.${MOONGLOW_DIET.slot}.hungry`];
// The meal rule and its fed note belong to his day extension (its Feed command declares the note), so the fight offers the meal only in a
// life that adopted it; a save holding the note without the extension's pin is refused on load. Without it nothing changes: no meal row.
const dayKept = context => !!context?.structuredNative?.extensions?.some(pin => pin.id === RI_LEAD_DAY);
const offersMeal = (state, context) => held(context, GU.moonglow) > 0 && moonglowHungry(state) && dayKept(context);
// What the player carries into a wolf fight beside essence: the petals a hungry Moonglow eats, as a means with its inventory key.
function wolfCarry(state, context, startEssence) {
    const means = {essence: startEssence}, meansLabels = {essence: 'essence'};
    if(!offersMeal(state, context)) return {means, meansLabels};
    const n = held(context, MOONGLOW_DIET.food);
    return {means: {...means, [PETALS]: n}, meansLabels: {...meansLabels, [PETALS]: MOONGLOW_DIET.foodLabel}, carries: {[PETALS]: {key: key(MOONGLOW_DIET.food), start: n}}};
}
// The fed note goes in once, in the fight's own commit, with the clock the day extension's hunger reads (riDayNeed reads its `at`).
function settleFeed(plan, b) {
    if(!b.fighters.player.used?.[FEED]) return;
    ((plan.state.simulation.knowledge ||= {}).player ||= {})[MOONGLOW_DIET.fed] = {stage: 'understood', value: `The ${MOONGLOW_DIET.label} has eaten. ${MOONGLOW_DIET.fedLine}`, at: plan.state.clock, cause: `tempo:${b.id}`};
}
const ESSENCE = 'book.ri.lead.primeval';
const GU = {moonglow: RI_DAY_ITEMS.moonglow, jade: RI_DAY_ITEMS.whiteJade, boar: 'book.ri.lead.river_toad.refined_black_boar_gu', rock: 'book.ri.lead.stone_forest.stealth_rock_gu'};
const reserve = state => Number(state.simulation?.energies?.player?.[ESSENCE]?.reserve || 0);
// The patrol's report can say he came back hurt (daily-loops lane: fact `book.ri.lead.day.injured`); the fight then starts from that wound.
const INJURED = 'book.ri.lead.day.injured';
// The patrol's report can leave a wolf at the wall (daily-loops lane, RI_WOLF_AT_WALL owns its fact and merit). The patrol is pack data and
// cannot open a fight, so this opener is the trigger: with a wolf waiting it fights that wolf at night and settles the patrol's facts.
const wolfWaiting = state => !!riLeadDayFacts(state)['book.ri.lead.day.wolf_waiting'];
const PATROL_ID = 'ri-wolf-tide-patrol';
// Which wolf comes close is one keyed draw on the world's seed and the hour (same hour, same wolf on a replay).
// The wolf's size, health and bite come from the wolf tide's own table (ri_wolf_tide.js riWolfFoe: one keyed draw per hour, big wolves can be hunted out).
export const woundCarried = state => !!(state.actors?.player?.facts?.[INJURED] || riLeadDayFacts(state)[INJURED]);
export function wolfKit(state, context) {
    const hungry = !!riLeadDayFacts(state)['book.ri.lead.day.moonglow.hungry'];
    const blocked = hungry ? {blocked: 'The Moonglow Gu is hungry and will not cut. Feed it first.'} : {};
    const kit = {};
    if(held(context, GU.moonglow)) kit.moonblade = {label: 'Moonblade', text: 'Moonglow Gu throws a crescent of moonlight.', cost: 5, force: WOLF_HUNT.bladeForce.value, hit: 1.7, spends: {essence: WOLF_HUNT.moonblade.value}, ...blocked,
        why: `A thrown crescent of light from the Moonglow Gu. ${WOLF_HUNT.moonblade.why}`};
    if(held(context, GU.moonglow) && held(context, GU.rock)) kit.hidden_blade = {label: 'Stone-hidden moonblade', text: 'Killer move: the Stealth Rock Gu hides the gathering, then the Moonglow Gu cuts.', cost: 7, force: WOLF_HUNT.bladeForce.value, hit: 2.4,
        spends: {essence: WOLF_HUNT.hidden.value}, roles: [{role: 'hide the gathering', by: 'Stealth Rock Gu'}, {role: 'cut', by: 'Moonglow Gu'}], ...blocked,
        why: `A killer move as roles filled by Gu you hold (GP4; authored, not a book move): a wolf cannot dodge what it does not see coming. ${WOLF_HUNT.hidden.why}`};
    if(held(context, GU.boar)) kit.boar_fist = {label: 'Black Boar fist', text: 'A fist with a boar\'s strength behind it.', cost: 3, force: WOLF_HUNT.boarForce.value, spends: {essence: WOLF_HUNT.boar.value},
        why: `Black Boar Gu lends raw strength. A fist like that can kill. ${WOLF_HUNT.boar.why}`};
    if(offersMeal(state, context)) kit[FEED] = {label: `Feed the ${MOONGLOW_DIET.label}`, text: `${MOONGLOW_DIET.perMeal} ${MOONGLOW_DIET.foodLabel}, so its blade will cut.`, cost: WOLF_HUNT.feed.value,
        use: true, spends: {[PETALS]: MOONGLOW_DIET.perMeal}, clears: ['moonblade', 'hidden_blade'].filter(id => kit[id]), once: `The ${MOONGLOW_DIET.label} has eaten. ${MOONGLOW_DIET.fedLine}`,
        why: `${MOONGLOW_DIET.say} A hungry Moonglow will not cut; fed, it will. ${WOLF_HUNT.feed.why}`};
    if(held(context, GU.jade)) kit.jade_skin = {label: 'White Jade skin', text: 'White Jade Gu hardens your skin against the next bite.', cost: 2, ward: 7, spends: {essence: WOLF_HUNT.jade.value},
        why: `A guarding Gu: the next blow mostly glances off, and a cast at you is harder to land. ${WOLF_HUNT.jade.why}`};
    return kit;
}
registerTempoOpener({id: 'ri.wolf.tide', label: 'Hunt a lightning wolf on the tide (play it out)', meets: {kind: 'beast', preset: 'hunt', lethal: true},
    text: 'Instead of a compressed patrol, meet one lightning wolf beyond the wall and fight it move by move. A killed wolf leaves an eye for the alliance board.',
    owns: id => id === 'ri-wolf-tide' || id === PATROL_ID,
    quote(state, context) {
        if(state.actors?.player?.worldId !== 'book.ri.lead.world') return {visible: false};
        if(!held(context, GU.moonglow)) return {visible: false};
        if(busy(state)) return {visible: true, eligible: false, reason: 'Another encounter is already open.'};
        const parts = reserve(state), kit = wolfKit(state, context), waiting = wolfWaiting(state) ? 'The wolf from tonight\'s watch is at the wall. ' : '';
        if(kit.moonblade.blocked) return {visible: true, eligible: true, reason: `${waiting}${kit.moonblade.blocked} You can still go out with fists.${woundCarried(state) ? ' You carry tonight\'s wound into it.' : ''}`};
        return {visible: true, eligible: true, reason: `${waiting}${parts} parts of essence in your sea; a moonblade costs ${WOLF_HUNT.moonblade.value}.${woundCarried(state) ? ' You carry tonight\'s wound into it.' : ''} Outside the wall a blow that drops the wolf kills it.`};
    },
    spec(state, context, helpers) {
        const kit = wolfKit(state, context);
        const patrol = wolfWaiting(state), wolf = riWolfFoe(state), large = wolf.large;
        const startEssence = reserve(state);
        return {id: patrol ? PATROL_ID : 'ri-wolf-tide', title: patrol ? 'The wolf at the wall' : 'A lightning wolf beyond the wall', floor: 1, startEssence,
            conditions: {light: patrol ? 'dark' : 'day', footing: 'bad', place: patrol ? 'The village wall' : 'Beyond the wall',
                ...(!patrol ? {heavySwingRecovery: WOLF_HUNT.heavySwingRecovery.value} : {})},
            stakes: {preset: 'hunt', stakes: 'the wolf\'s life, and wolf parts for the board', text: 'A hunt beyond the wall: the wolf fights for its life. A blow that drops it kills it; if it drops you, you wake badly hurt.',
                why: 'WS2: killing is common outside the walls; the tide is why you are here.'},
            fighters: [you(helpers, {moves: [...PLAIN, ...Object.keys(kit)], kit, ...wolfCarry(state, context, startEssence),
                ...(woundCarried(state) ? {hp: Math.max(1, Math.round(helpers.vitals.health * WOLF_HUNT.woundCarried.value * 10) / 10)} : {})}),
                foe(helpers, {id: 'ri.wolf.tide.wolf', name: large ? 'A large lightning wolf' : 'A lightning wolf', hp: wolf.hp, tags: large ? ['beast', 'large'] : ['beast'],
                    body: {attack: wolf.attack, agility: 5, dexterity: 6, intuition: 4, attack_speed: 1.1, defense: 1, crit_rate: .1, crit_multiplier: 1.5, attack_count: 1},
                    goals: {survive: .4, aim: .6}, moves: ['jab', 'swing', 'withdraw'], wants: 'It fights to eat, and runs when it is hurt enough.',
                    fateText: {finish: 'It dies. You can cut out its eye; the board pays for the eye.', spare: 'It limps back into the trees. The woods keep one more wolf.',
                        detail: 'One wolf eye to hand in at the alliance board.'}})]};
    },
    // Essence spent in the fight leaves the reserve once; a killed wolf leaves an eye the day's alliance board reads (FLR4: hand_in_eye).
    // From the patrol, it clears the wolf at the wall and leaves him injured when he was hurt or did not win (plain facts the
    // pack's rules read), plus a readable record for Reports and later readers.
    after(plan, result, b) {
        settleFeed(plan, b);
        const me = b.fighters.player, left = me.means?.essence, pool = plan.state.simulation?.energies?.player?.[ESSENCE];
        const start = b.startEssence ?? reserve(plan.state);
        const spent = Number.isFinite(left) ? Math.max(0, start - left) : 0;
        if(pool && Number.isFinite(left)) pool.reserve = Math.max(0, pool.reserve - spent);
        const wolf = b.fighters['ri.wolf.tide.wolf'], killed = result === 'won' && wolf?.end === 'killed' ? 1 : 0;
        const inv = ((plan.gameplay ||= {}).player ||= {}).inventory ||= {}, add = (id, n) => { inv[key(id)] = (inv[key(id)] || 0) + n; };
        // Weibao, 2026-11-14: "Rather than merit immediately it could be like part of the wolf drops and then I can trade that in for merit".
        // A kill drops the wolf's parts (riWolfParts: eye, hide, meat in jin); the board pays for the eye. A wolf that lives (spared, held back,
        // driven off) leaves only the watch's tally from a patrol. No merit is written here: the alliance board is the one merit writer.
        const large = !!wolf?.tags?.includes('large'), parts = killed ? riWolfParts({large}) : {};
        for(const [part, n] of Object.entries(parts)) if(n > 0 && RI_WOLF_PART_ITEMS[part]) add(RI_WOLF_PART_ITEMS[part], n);
        if(parts.meat > 0) ((plan.state.simulation.knowledge ||= {}).player ||= {})[RI_MEAT_NOTE] = {stage: 'understood', value: `You carried ${parts.meat} jin of wolf meat back from beyond the wall.`, at: plan.state.clock, cause: `tempo:${b.id}`};
        if(killed) plan.state.actors.player.facts[RI_WOLF_TIDE_FACT] = riRecordWolfKill(plan.state, {large});
        // What he carries away, in player words, for the result line (PS26).
        plan.fightCarry = killed ? [`A wolf eye for the board${parts.pelt ? ', its hide' : ''}${parts.meat ? ` and ${parts.meat} jin of meat` : ''} are in your pack.`]
            : wolf?.end === 'knocked_out' ? ['The wolf limped off into the trees.'] : [];
        const facts = plan.state.actors.player.facts, wounded = Object.keys(me.parts || {}).length > 0;
        if(b.id === PATROL_ID) {
            facts[RI_WOLF_AT_WALL.fact] = false;
            // A wolf that lived still leaves the captain's word that you held the wall: one watch tally (the board pays it).
            if(!killed && result === 'won') { add(RI_WOLF_AT_WALL.tally, 1); plan.fightCarry.push('The watch captain gives you a tally for holding the wall.'); }
            if(wounded || result === 'lost' || result === 'withdrawn' || result === 'yielded') facts[INJURED] = true;
        }
        const patrol = b.id === PATROL_ID;
        const loss = (before, after) => Math.max(0, Math.round(((before ?? after) - after) * 10) / 10);
        const petals = me.carries?.petals;
        plan.fightAftermath = {
            kind: patrol ? 'ri-patrol' : 'ri-hunt', result, killed: !!killed, injured: patrol && facts[INJURED] === true,
            gains: killed || (patrol && result === 'won') ? plan.fightCarry.join(' ') : '',
            health: loss(me.startVitals?.health, me.hp), stamina: loss(me.startVitals?.stamina, me.stamina),
            essence: spent, petals: petals ? loss(petals.start, me.means?.petals ?? petals.start) : 0,
        };
        facts['book.ri.lead.day.wolf_fight'] = JSON.stringify({from: b.id === PATROL_ID ? 'patrol' : 'hunt', result, killed, wolf: wolf?.end ?? (wolf?.status === 'left' ? 'withdrew' : 'stood'),
            essenceSpent: spent, healthMissing: Math.max(0, Math.round((me.maxHp - me.hp) * 10) / 10), wounded, at: plan.state.clock});
    },
});

// A wolf pack at a gap in the wall (TF4, MS7; Weibao, 2026-11-21: "implement entirely"). The tide's wolves come as one crowd: a blow lands
// on the wolf in front, Sweep reaches the front two, Single out drives a chosen wolf forward, and a hurt wolf at the front gives way to a
// fresher one. Each wolf is its own body, so every kill drops its own parts and counts against the tide (MS9). An original encounter beside
// canon (AD32), with authored dials.
export const WOLF_PACK = Object.freeze({
    size: {value: 5, why: 'Authored: a pack of five pressing a gap is a real crowd for one Gu Master, not a tide; fewer if the wall is thinned.'},
    least: {value: 2, why: 'Two or more wolves make a crowd; with fewer about, there is no pack to meet.'},
});
const PACK_ID = 'ri-wolf-pack';
const packSize = state => Math.min(WOLF_PACK.size.value, riWolfTideView(state).rows.find(r => r.id === RI_WOLF_SPECIES.ordinary)?.left ?? 0);
registerTempoOpener({id: 'ri.wolf.pack', label: 'Hold a gap in the wall against a wolf pack', meets: {kind: 'beast', preset: 'hunt', lethal: true},
    text: 'A pack of lightning wolves presses a gap in the wall. They come as one target. A strike hits the front wolf; a sweep reaches the next one too.',
    owns: id => id === PACK_ID,
    crowdTargeting: 'pack',
    quote(state, context) {
        if(state.actors?.player?.worldId !== 'book.ri.lead.world') return {visible: false};
        if(!held(context, GU.moonglow)) return {visible: false};
        if(busy(state)) return {visible: true, eligible: false, reason: 'Another encounter is already open.'};
        const n = packSize(state);
        if(n < WOLF_PACK.least.value) return {visible: true, eligible: false, reason: 'The wolves at this stretch of wall are thinned; no pack is pressing the gap.'};
        return {visible: true, eligible: true, reason: `${n} wolves at the gap, coming as one pack. ${reserve(state)} parts of essence in your sea.${woundCarried(state) ? ' You carry tonight\'s wound into it.' : ''}`};
    },
    spec(state, context, helpers) {
        const kit = wolfKit(state, context), startEssence = reserve(state), n = packSize(state);
        const wolves = Array.from({length: n}, (_, i) => foe(helpers, {id: `ri.wolf.pack.${i + 1}`, name: 'Lightning wolf', hp: RI_WOLF_TIDE_DIALS.ordinaryHp.value, tags: ['beast'],
            body: {attack: RI_WOLF_TIDE_DIALS.ordinaryAttack.value, agility: 5, dexterity: 6, intuition: 4, attack_speed: 1.1, defense: 1, crit_rate: .1, crit_multiplier: 1.5, attack_count: 1},
            goals: {survive: .4, aim: .6}, moves: ['jab', 'swing'], wants: 'They fight to eat, as a pack; the front wolf takes the blows.',
            fateText: {finish: 'It dies. You can cut out its eye; the board pays for the eye.', spare: 'It limps back into the trees.', detail: 'One wolf eye to hand in at the alliance board.'}}));
        return {id: PACK_ID, title: 'A wolf pack at the gap', floor: 1, startEssence,
            conditions: {light: 'day', footing: 'bad', place: 'A gap in the wall'},
            stakes: {preset: 'hunt', stakes: 'the gap, and wolf parts for the board', text: 'A pack at a gap in the wall: the wolves fight for their lives, as one crowd. A blow that drops one kills it; if they drop you, you wake badly hurt.',
                why: 'WS2: killing is common outside the walls; the tide is why you are here.'},
            terms: {beast: 'finish'},
            crowds: [{id: 'pack', name: 'The wolf pack', members: wolves.map(w => w.id)}],
            fighters: [you(helpers, {moves: [...PLAIN, ...Object.keys(kit)], kit, ...wolfCarry(state, context, startEssence),
                ...(woundCarried(state) ? {hp: Math.max(1, Math.round(helpers.vitals.health * WOLF_HUNT.woundCarried.value * 10) / 10)} : {})}), ...wolves]};
    },
    // Essence leaves the reserve once; each killed wolf drops its own parts and counts against the tide.
    after(plan, result, b) {
        settleFeed(plan, b);
        const me = b.fighters.player, left = me.means?.essence, pool = plan.state.simulation?.energies?.player?.[ESSENCE];
        const spent = Number.isFinite(left) ? Math.max(0, (b.startEssence ?? reserve(plan.state)) - left) : 0;
        if(pool && Number.isFinite(left)) pool.reserve = Math.max(0, pool.reserve - spent);
        const killed = Object.keys(b.fighters).filter(id => id.startsWith('ri.wolf.pack.') && b.fighters[id].end === 'killed').length;
        const inv = ((plan.gameplay ||= {}).player ||= {}).inventory ||= {}, add = (id, n) => { inv[key(id)] = (inv[key(id)] || 0) + n; };
        const parts = riWolfParts({large: false});
        // No kill, no parts: a zero count is not an inventory row, and writing one refused the commit, so a pack fight lost or left
        // without a kill could never end (found by the FCD7 browser proof, 2026-11-21).
        if(killed) for(const [part, n] of Object.entries(parts)) if(n > 0 && RI_WOLF_PART_ITEMS[part]) add(RI_WOLF_PART_ITEMS[part], n * killed);
        if(killed && parts.meat > 0) ((plan.state.simulation.knowledge ||= {}).player ||= {})[RI_MEAT_NOTE] = {stage: 'understood', value: `You carried ${parts.meat * killed} jin of wolf meat back from the gap.`, at: plan.state.clock, cause: `tempo:${b.id}`};
        if(killed) plan.state.actors.player.facts[RI_WOLF_TIDE_FACT] = riRecordWolfKill(plan.state, {n: killed});
        plan.fightCarry = killed ? [`${killed === 1 ? 'A wolf eye' : `${killed} wolf eyes`} for the board${parts.pelt ? ', hides' : ''}${parts.meat ? ` and ${parts.meat * killed} jin of meat` : ''} are in your pack.`] : [];
        const facts = plan.state.actors.player.facts;
        if(Object.keys(me.parts || {}).length || result === 'lost') facts['book.ri.lead.day.injured'] = true;
        facts['book.ri.lead.day.wolf_fight'] = JSON.stringify({from: 'pack', result, killed, essenceSpent: spent, healthMissing: Math.max(0, Math.round((me.maxHp - me.hp) * 10) / 10), at: plan.state.clock});
    },
});


// Original encounter at the wall, alongside the wolf fights.
function settleWallEncounter(plan, result, battle) {
    settleFeed(plan, battle);
    const pool = plan.state.simulation?.energies?.player?.[ESSENCE];
    const left = battle.fighters.player.means?.essence;
    if(pool && Number.isFinite(left)) pool.reserve = Math.max(0, pool.reserve - Math.max(0, battle.startEssence - left));
}

const GUARDIAN_ID = 'ri-stone-guardian';
registerTempoOpener({
    id: 'ri.stone.guardian', label: 'Challenge the stone guardian', owns: id => id === GUARDIAN_ID,
    text: 'Beyond the wall, a stone guardian blocks an old path. Light moves in the cracks between its plates.',
    quote(state) {
        if(state.actors?.player?.worldId !== 'book.ri.lead.world') return {visible: false};
        return {visible: true, eligible: !busy(state), reason: busy(state) ? 'Another encounter is already open.' : 'Its stone shell covers something that moves much faster.'};
    },
    spec(state, context, helpers) {
        const kit = wolfKit(state, context), startEssence = reserve(state);
        return {id: GUARDIAN_ID, title: 'The stone guardian', startEssence, floor: 0,
            conditions: {place: 'Old path beyond the wall'}, terms: {beast: 'finish'},
            stakes: {preset: 'hunt', lethal: true, stakes: 'passage beyond the wall', text: 'The guardian bars the old path.'},
            fighters: [you(helpers, {moves: [...PLAIN, ...Object.keys(kit)], kit, ...wolfCarry(state, context, startEssence)}),
                foe(helpers, {id: 'stone.guardian', name: 'The stone guardian', hp: 30, speed: 60, tags: ['large'],
                    shell: {coreHp: 18, coreSpeed: 135}, moves: ['jab', 'swing'],
                    body: {attack: 3, agility: 4, dexterity: 5, intuition: 4, attack_speed: 1, defense: 0, crit_rate: 0, crit_multiplier: 1.5, attack_count: 1}})]};
    },
    after: settleWallEncounter,
});

const SENTINEL_ID = 'ri-wardbound-sentinel';
const wardBody = {attack: 2, agility: 4, dexterity: 5, intuition: 4, attack_speed: 1, defense: 0,
    crit_rate: 0, crit_multiplier: 1.5, attack_count: 1};
registerTempoOpener({
    id: 'ri.ward.sentinel', label: 'Challenge the wardbound sentinel', owns: id => id === SENTINEL_ID,
    text: 'At the abandoned watchpost, light runs from a standing stone into a sentinel. The light bends around each blow.',
    quote(state) {
        if(state.actors?.player?.worldId !== 'book.ri.lead.world') return {visible: false};
        return {visible: true, eligible: !busy(state), reason: busy(state) ? 'Another encounter is already open.' : 'A wardstone is feeding the sentinel’s protection.'};
    },
    spec(state, context, helpers) {
        const kit = wolfKit(state, context), startEssence = reserve(state);
        return {id: SENTINEL_ID, title: 'The wardbound sentinel', startEssence,
            conditions: {place: 'Abandoned watchpost'}, terms: {beast: 'finish'},
            stakes: {preset: 'hunt', lethal: true, stakes: 'the old watchpost', text: 'The sentinel will keep the watchpost as long as the ward holds.'},
            fighters: [
                you(helpers, {moves: [...PLAIN, ...Object.keys(kit)], kit, ...wolfCarry(state, context, startEssence)}),
                foe(helpers, {id: 'ward.sentinel', name: 'The wardbound sentinel', hp: 20, speed: 70, tags: ['large'], moves: ['jab'],
                    healthAnchor: {id: 'ward.stone', pool: 34, max: 34}, body: wardBody}),
                foe(helpers, {id: 'ward.stone', name: 'The wardstone', hp: 9, speed: 45, tags: ['large'], moves: ['jab'],
                    wants: 'Light leaves the stone in pulses. Breaking it would cut off the sentinel’s ward.', body: {...wardBody, attack: 1}}),
            ]};
    },
    after: settleWallEncounter,
});

// Three bar trials in Fang Yuan's Notebook, each with one decision to learn.
const BAR_TRIALS = [
    {id: 'prism', title: 'The prism sentry', place: 'Prism alcove', option: 'Try the prism sentry',
        hint: 'One band gives way to a physical strike. The one beneath it responds to powers.',
        hp: 15, foe: {facets: [{id: 'impact', hp: 2, max: 2}, {id: 'power', hp: 4, max: 4}]}},
    {id: 'tear', title: 'The gully stalker', place: 'Thorn gully', option: 'Enter the thorn gully',
        hint: 'A thorn tears your side at the entrance. You can fight, tend the wound, or bind the tear first.',
        hp: 18, playerMoves: ['bind_wound'], torn: true},
    {id: 'ink', title: 'The veiled duelist', place: 'Mist bridge', option: 'Face the veiled duelist',
        hint: 'Mist hides the duelist’s condition. Read their stance to find an opening.',
        hp: 18, playerMoves: ['read_stance', 'strike_opening'], foe: {ink: 'unread'}},
];

for (const trial of BAR_TRIALS) {
    const battleId = 'ri-bar-' + trial.id;
    registerTempoOpener({
        id: 'ri.bar.' + trial.id, label: trial.option, owns: id => id === battleId,
        text: trial.hint,
        quote(state, context) {
            if(state.actors?.player?.worldId !== 'book.ri.lead.world') return {visible: false};
            if(trial.id === 'prism') {
                if(!held(context, GU.moonglow)) return {visible: false};
                if(reserve(state) < WOLF_HUNT.moonblade.value) return {visible: true, eligible: false, reason: 'Bring enough essence for Moonblade.'};
                if(moonglowHungry(state) && (!offersMeal(state, context) || held(context, MOONGLOW_DIET.food) < MOONGLOW_DIET.perMeal)) {
                    return {visible: true, eligible: false, reason: 'Feed the Moonglow Gu first, or bring two petals with Fang Yuan’s day open.'};
                }
            }
            return {visible: true, eligible: !busy(state), reason: busy(state) ? 'Another encounter is already open.' : trial.hint};
        },
        spec(state, context, helpers) {
            const kit = wolfKit(state, context), startEssence = reserve(state);
            const player = you(helpers, {moves: [...PLAIN, ...(trial.playerMoves ?? []), ...Object.keys(kit)],
                kit, ...wolfCarry(state, context, startEssence)});
            if(trial.torn) {
                player.torn = Math.floor(player.maxHp * .3);
                player.hp = Math.min(player.hp, player.maxHp - player.torn);
            }
            return {id: battleId, title: trial.title, startEssence,
                conditions: {place: trial.place}, terms: {beast: 'finish'},
                stakes: {preset: 'brawl', lethal: false, stakes: 'the passage', text: trial.hint},
                fighters: [player, foe(helpers, {id: 'trial.' + trial.id, name: trial.title, hp: trial.hp,
                    speed: 52, tags: ['large'], moves: ['jab'], body: {...wardBody, attack: 1}, ...trial.foe})]};
        },
        after: settleWallEncounter,
    });
}
