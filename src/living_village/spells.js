// Spells (v.spells), part one: the laws as data, the sentence a player builds, and how it is said.
//
// A spell is a pair of cupped hands. You TAKE a stuff out of something and you PUT it down somewhere,
// in the order you say. Nothing is ever made, so every spell has two ends, and the second end is where
// the trouble and the cleverness are. Whatever is still in your hands when the words run out lands on
// you, or slides back where it came from. Words can wrap other words: WHEN waits for something, UNTIL
// does it over and over, BAR stands in a doorway.
//
// A spell only moves matter's own amounts. What drying does to grain or to a bean plant is matter's
// business, so no line in these files knows one target from another.
//
// Left to itself a stuff runs downhill, from where there is much of it to where there is little. Plain words push
// it a little way up the far side and then let go; a word for where to stop (`stop`) can push further, at a price.
//
// Steps (plain data, saved as they are):
//   {do: 'take', what, from, how?, stop? | much?}     how: 'skin' reaches only the outside
//   {do: 'put', what?, into, how?, stop?}             no `what` puts down everything in hand
//   {do: 'bar', what, way: 'in' | 'out', on}
//   {do: 'when', cue, each?, feed?, then: [steps]}    {do: 'until', cue, feed?, then: [steps]}
//   {do: 'tug'}  {do: 'loosen', on}
// A place in a sentence: it, other, me, here, box, inside, all, them; or {at: 'all', only: 'living'}.
// A cue: 'touched', 'comes', 'noise', 'dusk', 'dawn', {hours}, {days}, or {of: 'it', is: 'dry'}.
import {KINDS} from './vocabulary.js';

export const SPELLS = 'v.spells';
export const HANDLED = 'thing.handled';   // somebody opened, lifted or knocked something: detail {holder, how, sound}, by
export const TUG = 'spell.tug', ENDED = 'spell.ended', STIRRED = 'spell.stirred';

const deep = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(deep); } return x; };

/** Every number and every world's oddities. `createSpells({laws})` lays a world's own rows over these. */
export const SPELL_LAWS = deep({
    // ease: how much of it is one handful, in the stuff's own units. steep: how much of a climb doubles the work.
    // reach: how far uphill plain words will push it.
    // thin: how much further apart it lies in the air, so a handful from the air is that much smaller.
    // falls: where it goes if you never put it down. share: a percent all through a thing, so a big thing holds more.
    stuffs: {
        heat: {ease: 100, steep: 10, reach: 20, falls: 'me', floor: 0, bar: ['temperature', 'heat']},
        water: {ease: 100, steep: 25, reach: 50, falls: 'me', floor: 0, thin: 10, bar: ['humidity', 'film', 'stock:water']},
        rot: {ease: 100, steep: 25, falls: 'back', share: 'residue:mould', bar: ['residue:mould']},
        salt: {ease: 40, steep: 25, falls: 'me', share: 'residue:salt', bar: ['residue:salt']},
        smoke: {ease: 40, steep: 25, falls: 'me', share: 'residue:smoke', bar: ['residue:smoke']},
        growth: {ease: 25, steep: 25, falls: 'back', share: 'growth'},
        wear: {ease: 100, steep: 50, falls: 'back', share: 'condition'},
        hurt: {ease: 5, steep: 50, falls: 'me'},
        sound: {ease: 4, steep: 100, falls: 'back', bar: ['noise']},
        push: {ease: 10, steep: 100, falls: 'me', bar: ['force']},
    },
    own: 3,               // a person's warmth and water are their own, and cost this much more to part with
    cling: [],            // {stuff, material, times}: this stuff comes out of that material so many times harder
    // What practice buys: handfuls at once, percent spilled on the way, percent of the breath it takes.
    skill: [{tries: 0, hand: 6, spill: 25, cost: 100, word: 'rough'}, {tries: 3, hand: 10, spill: 12, cost: 90, word: 'shaky'},
        {tries: 8, hand: 16, spill: 4, cost: 75, word: 'steady'}, {tries: 20, hand: 24, spill: 0, cost: 60, word: 'sure'}],
    // What a person can have put on them. Hands let go of more than this before it does real harm, and the rest goes
    // into the room. `own` is the caster, or somebody who said yes; `other` is somebody who did not: a start, no more.
    bears: {heat: {deep: 40, own: 100, other: 58, chill: 24}, push: {own: 20, other: 5}, salt: {own: 6, other: 3}, rot: {own: 20}, hurt: {keep: 15}},
    word: 100,            // hundredths of a breath for each word said
    feed: 8, most: 40,    // breath left in a lasting spell when none is named, and the most one will take
    beat: 60,             // minutes between one go and the next in an `until`
    bar: {hours: 3, size: 40}, // one breath bars a thing this size for this long
    standing: 3,          // lasting spells one person can keep in mind
    slow: {cost: 50, minutes: 8}, focus: 20, carry: 15, // paying with patience, or by letting a thing you can carry wear out for half of it
    breath: 40, rest: 3,  // a grown person's breath, and what an hour gives back
    words: 9, nest: 3,
    jar: 24,              // sounds one vessel holds
});

/** Words for how far along something is. `stop` is where a take or put leaves off; `cue` is when a wait is over. */
export const GAUGES = deep({
    dry: {stuff: 'water', stop: 12, cue: ['<=', 14]}, damp: {stuff: 'water', stop: 30, cue: ['>=', 25]},
    moist: {stuff: 'water', stop: 58, cue: ['>=', 45]}, soaked: {stuff: 'water', stop: 80, cue: ['>=', 70]},
    wet: {stuff: 'water', stop: 60, skin: true, cue: ['>=', 20]},
    freezing: {stuff: 'heat', stop: -8, cue: ['<=', 0]}, cold: {stuff: 'heat', stop: 5, cue: ['<=', 5]}, cool: {stuff: 'heat', stop: 12, cue: ['<=', 12]},
    warm: {stuff: 'heat', stop: 28, cue: ['>=', 25]}, hot: {stuff: 'heat', stop: 65, cue: ['>=', 55]}, scorching: {stuff: 'heat', stop: 180, cue: ['>=', 120]},
    spotted: {stuff: 'rot', stop: 8, cue: ['>=', 8]}, rotten: {stuff: 'rot', stop: 30, cue: ['>=', 30]},
    clean: {stuff: 'rot', stop: 0, cue: ['<=', 3]}, whole: {stuff: 'wear', stop: 0, cue: ['<=', 20]}, well: {stuff: 'hurt', stop: 0, cue: ['<=', 10]},
    salted: {stuff: 'salt', stop: 12, cue: ['>=', 10]}, smoked: {stuff: 'smoke', stop: 25, cue: ['>=', 20]},
    halfgrown: {stuff: 'growth', stop: 50, cue: ['>=', 50], say: 'half grown'}, ripe: {stuff: 'growth', stop: 100, cue: ['>=', 100]},
    worn: {stuff: 'wear', stop: 30, cue: ['>=', 30]}, cracked: {stuff: 'wear', stop: 55, cue: ['>=', 51]},
    hurting: {stuff: 'hurt', stop: 20, cue: ['>=', 15]},
});

/** What magic never does. Said once, here, and kept by the code that moves things. */
export const NEVER = deep([
    'It never makes anything. What you put down, you picked up.',
    'It never takes from a person who has not said yes, and never puts real harm on them. It can wet their sleeve or make them jump.',
    'It never reaches past the place you are standing in. Carry a tied thing off and the knot comes undone.',
    'It never touches what somebody thinks or wants.',
    'It never starts a dead thing living.',
]);

// ---------- parts a person can know ----------
// Take, put, it, me and here are free: hands come with everybody. The rest has to be met with first.
export const PARTS = deep({
    heat: 'heat', water: 'water', rot: 'rot', salt: 'salt', smoke: 'smoke', growth: 'growth', wear: 'wear', hurt: 'hurt', sound: 'sound', push: 'push',
    skin: 'only the outside', stop: 'when to stop', other: 'a second thing', all: 'everything here at once', only: 'picking some out of many',
    box: 'what holds it, and what it holds', when: 'waiting for a thing to happen', until: 'over and over', bar: 'standing in the way',
    tug: 'a tug on your sleeve', loosen: 'picking a spell apart'});
/** What a curious person might try, for each part. Said when a spell asks for one they have not got. */
export const HINTS = deep({
    heat: 'Sit by something hot and watch it cool.', water: 'Watch something wet dry out.', rot: 'Watch something go off, or look closely at something that has.', salt: 'Look closely at something well salted.',
    smoke: 'Look closely at something that has hung in the smoke.', growth: 'Watch something grow.', wear: 'Look closely at something cracked or worn thin.', hurt: 'Sit with somebody while they mend.',
    sound: 'Stay near a door that people use.', push: 'Lean on something that does not want to go where you put it.', skin: 'Work on something wet, and notice where the wet is.',
    stop: 'Go too far once, and look at what you did.', other: 'Work on two different things on the same day.', all: 'Work with the air a time or two.', only: 'Take hold of everything at once.',
    box: 'Work on something that is inside something else.', when: 'Come back later and see what has changed.', until: 'Say the same words over the same thing until you are sick of them.', bar: 'See something undone twice.',
    tug: 'Leave a spell running and come back to find it finished without you.', loosen: 'Run into somebody else’s spell.'});
const WHERE = ['it', 'other', 'me', 'here', 'box', 'inside', 'all', 'them'];
const ONLY = ['living', 'lifeless', 'wet', 'alike', 'rest'];
const EVENTS = ['touched', 'comes', 'noise'], TIMES = ['dusk', 'dawn'];

const plain = x => x && typeof x === 'object' && !Array.isArray(x);
/** 'it' or {at: 'all', only} down to the bare word. */
export const atOf = w => plain(w) ? w.at : w;
/** Check a sentence and tidy it. Never throws: {ok, steps, why: [plain reasons], parts}. */
export function compose(input, laws = SPELL_LAWS, {them = false} = {}) {
    const why = [], raw = plain(input) && Array.isArray(input.steps) ? input.steps : Array.isArray(input) ? input : plain(input) && input.do ? [input] : null;
    if (!raw || !raw.length) return {ok: false, steps: [], parts: [], why: ['There are no words here yet. Start with something to take.']};
    let words = 0;
    const place = (x, says) => {
        const at = plain(x) ? x.at : x;
        if (!WHERE.includes(at)) { why.push(at === undefined ? `${says} what? Name a place for it.` : `"${String(at).slice(0, 40)}" is not somewhere a spell can point.`); return null; }
        if (!plain(x) || x.only === undefined || x.only === null) return at;
        if (!['all', 'inside'].includes(at)) { why.push('You can only pick some out when there are many to pick from.'); return at; }
        if (!ONLY.includes(x.only)) { why.push(`"${String(x.only).slice(0, 40)}" is not a way to pick things out.`); return at; }
        return {at, only: x.only};
    };
    const stuff = (x, says) => { if (Object.hasOwn(laws.stuffs, x ?? '')) return x; why.push(x === undefined ? `${says} what?` : `Nobody knows how to hold "${String(x).slice(0, 40)}".`); return null; };
    const cueOf = c => {
        if (EVENTS.includes(c) || TIMES.includes(c)) return c;
        if (plain(c)) for (const unit of ['hours', 'days']) if (c[unit] !== undefined) {
            if (Number.isSafeInteger(c[unit]) && c[unit] > 0 && c[unit] <= (unit === 'days' ? 60 : 240)) return {[unit]: c[unit]};
            why.push('A wait needs a whole number of hours or days, and not a lifetime of them.'); return null;
        }
        if (plain(c) && Object.hasOwn(GAUGES, c.is ?? '')) { const of = place(c.of ?? 'it', 'Watch'); return of && {of, is: c.is}; }
        why.push('That is not something you can wait for.'); return null;
    };
    const walk = (list, depth, inEvent) => {
        if (!Array.isArray(list) || !list.length) { why.push('There is nothing inside the wrapping. Put a take or a put in it.'); return []; }
        if (depth > laws.nest) { why.push(`More than ${laws.nest} layers and the words lose hold of each other.`); return []; }
        const out = [], held = new Set();
        for (const s of list) {
            words++;
            if (!plain(s)) { why.push('One of these words is not a word.'); continue; }
            const step = {do: s.do};
            const upTo = what => {
                if (s.stop !== undefined) {
                    if (Object.hasOwn(GAUGES, s.stop ?? '') && GAUGES[s.stop].stuff === what) step.stop = s.stop;
                    else why.push(`"${String(s.stop).slice(0, 40)}" says nothing about ${what ?? 'that'}.`);
                } else if (s.do === 'take' && s.much !== undefined) { if (['little', 'half'].includes(s.much)) step.much = s.much; else if (s.much !== 'all') why.push('How much? A little, half, or all it will give.'); }
            };
            if (s.do === 'take') {
                step.what = stuff(s.what, 'Take'); step.from = place(s.from, 'Take it from'); upTo(step.what); held.add(step.what);
                if (step.what === 'push' && step.from !== 'me') why.push('Push only comes out of your own back. Take it from yourself.');
            } else if (s.do === 'put') {
                if (s.what !== undefined && s.what !== 'all') { step.what = stuff(s.what, 'Put'); upTo(step.what); }
                step.into = place(s.into, 'Put it into');
                if (!held.size) why.push('You put something down before you had picked anything up.');
                else if (step.what && !held.has(step.what)) why.push(`You put down ${step.what}, but you never took any.`);
            } else if (s.do === 'bar') {
                step.what = stuff(s.what, 'Bar'); step.on = place(s.on ?? 'it', 'Bar'); step.way = s.way === 'out' ? 'out' : 'in';
                if (step.what && !laws.stuffs[step.what].bar) why.push(`You can't bar ${step.what}. It does not come in by a door.`);
            } else if (s.do === 'when' || s.do === 'until') {
                step.cue = cueOf(s.cue); if (s.do === 'when' && s.each) step.each = true;
                if (s.feed !== undefined) { if (Number.isSafeInteger(s.feed) && s.feed > 0 && s.feed <= laws.most) step.feed = s.feed; else why.push(`Leave it between 1 and ${laws.most} breaths to run on.`); }
                if (s.do === 'until' && EVENTS.includes(s.cue)) why.push('Until needs an hour, or something you could look and see.');
                step.then = walk(s.then, depth + 1, inEvent || ['touched', 'comes'].includes(s.cue));
            } else if (s.do === 'loosen') step.on = place(s.on ?? 'it', 'Loosen');
            else if (s.do !== 'tug') { why.push(s.do === undefined ? 'One of these words does nothing.' : `"${String(s.do).slice(0, 40)}" is not a thing a spell does.`); continue; }
            if (s.how !== undefined && s.how !== 'through' && (s.do === 'take' || s.do === 'put')) { if (s.how === 'skin') step.how = 'skin'; else why.push('A spell goes through a thing, or only over its skin.'); }
            for (const k of ['from', 'into', 'on']) if (atOf(step[k]) === 'them' && !inEvent) why.push('"Them" is whoever touches it or walks in, so it only makes sense inside a wait for that.');
            out.push(step);
        }
        return out;
    };
    const steps = walk(raw, 1, them);
    if (words > laws.words) why.push(`That is ${words} words. ${laws.words} is as many as anybody can keep in the air.`);
    return {ok: !why.length, steps, why: [...new Set(why)], parts: why.length ? [] : partsOf(steps)};
}

/** Which learned parts a sentence leans on. */
export function partsOf(steps) {
    const out = new Set();
    for (const s of steps) {
        if (s.what) out.add(s.what);
        if (s.how) out.add('skin');
        if (s.stop || s.much) out.add('stop');
        if (['when', 'until', 'bar', 'tug', 'loosen'].includes(s.do)) out.add(s.do);
        for (const w of [s.from, s.into, s.on, s.cue?.of]) { const at = atOf(w); if (['other', 'all'].includes(at)) out.add(at); if (at === 'box' || at === 'inside') out.add('box'); if (w?.only) out.add('only'); }
        if (s.then) for (const p of partsOf(s.then)) out.add(p);
    }
    return [...out].sort();
}
export const signature = steps => JSON.stringify(steps, (k, v) => plain(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);
export function hashOf(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
export const wordCount = steps => steps.reduce((n, s) => n + 1 + (s.then ? wordCount(s.then) : 0), 0);

// ---------- saying it ----------
const thing = names => names.it ?? 'it';
const WHERE_SAY = {it: 'it', other: 'the other thing', me: 'yourself', here: 'the air', box: 'whatever holds it', inside: 'everything inside it', all: 'everything here', them: 'whoever it was'};
const ONLY_SAY = {living: 'that is alive', lifeless: 'that is not alive', wet: 'that is wet', alike: 'made of the same', rest: 'but it'};
export const placeSay = (w, names = {}) => { const at = atOf(w), base = names[at] ?? (at === 'box' ? `whatever holds ${thing(names)}` : at === 'inside' ? `everything inside ${thing(names)}` : WHERE_SAY[at]);
    return `${base}${w?.only === 'rest' ? ` but ${thing(names)}` : w?.only === 'alike' ? ` made of the same as ${thing(names)}` : w?.only ? ` ${ONLY_SAY[w.only]}` : ''}`; };
const gaugeSay = g => GAUGES[g].say ?? g;
export function cueSay(c, names = {}) {
    if (c === 'touched') return `somebody touches ${names.it ?? 'it'}`;
    if (c === 'comes') return 'somebody comes in';
    if (c === 'noise') return `${names.it ?? 'it'} makes a noise`;
    if (typeof c === 'string') return c;
    if (c.hours || c.days) return `${c.hours ?? c.days} ${c.hours ? 'hour' : 'day'}${(c.hours ?? c.days) === 1 ? '' : 's'} from now`;
    return `${placeSay(c.of, names)} is ${gaugeSay(c.is)}`;
}
const joined = list => list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')}, then ${list.at(-1)}`;
/** One plain sentence that shows what wraps what. `names` maps it/other/me to words: {it: 'the sack'}. */
export function say(steps, names = {}) {
    const one = (s, prev) => {
        const p = w => placeSay(w, names), out = s.how === 'skin' ? 'off the outside of' : 'out of';
        switch (s.do) {
        case 'take': return `take ${s.much === 'little' ? 'a little ' : s.much === 'half' ? 'half the ' : 'the '}${s.what} ${out} ${p(s.from)}${s.stop ? `, stopping at ${gaugeSay(s.stop)}` : ''}`;
        case 'put': return `put ${s.what && prev?.what !== s.what ? `the ${s.what}` : 'it'} ${s.how === 'skin' ? 'over' : 'into'} ${p(s.into)}${s.stop ? `, no further than ${gaugeSay(s.stop)}` : ''}`;
        case 'bar': return s.way === 'in' ? `let no ${s.what} into ${p(s.on)}` : `let no ${s.what} out of ${p(s.on)}`;
        case 'tug': return 'tug your sleeve';
        case 'loosen': return `pick apart whatever spell is on ${p(s.on)}`;
        case 'when': return `${typeof s.cue === 'string' && TIMES.includes(s.cue) ? s.each ? `every ${s.cue}` : `wait until ${s.cue}, then` : s.cue.hours || s.cue.days ? `${s.each ? 'every' : 'wait'} ${cueSay(s.cue).replace(' from now', '')}${s.each ? '' : ', then'}`.replace(/^every 1 /, 'every ') : `${s.each ? 'every time' : 'wait, and when'} ${cueSay(s.cue, names)}`} (${joined(s.then.map((x, i) => one(x, s.then[i - 1])))})`;
        case 'until': return `${s.cue.hours || s.cue.days ? `for ${cueSay(s.cue).replace(' from now', '')}` : `until ${cueSay(s.cue, names)}`}, keep on (${joined(s.then.map((x, i) => one(x, s.then[i - 1])))})`;
        default: return '';
        }
    };
    const text = joined(steps.map((s, i) => one(s, steps[i - 1])));
    return text ? `${text[0].toUpperCase()}${text.slice(1)}.` : '';
}

const NOUN = {heat: 'warming', water: 'wringing', rot: 'sweetening', salt: 'salting', smoke: 'smoking', growth: 'borrowing', wear: 'mending', hurt: 'easing', sound: 'hushing', push: 'shove'};
/** A name to offer; the player can say otherwise. */
export function suggestName(steps) {
    const flat = steps.flatMap(s => [s, ...(s.then ?? []).flatMap(x => [x, ...(x.then ?? [])])]), take = flat.find(s => s.do === 'take'), bar = flat.find(s => s.do === 'bar');
    const chill = take?.what === 'heat' && atOf(take.from) === 'it', noun = take ? chill ? 'cooling' : NOUN[take.what] : bar ? `${bar.what} guard` : 'knot';
    const how = flat.some(s => s.do === 'when') ? 'waiting' : flat.some(s => s.do === 'until') ? 'long' : flat.some(s => s.stop) ? 'careful' : flat.some(s => s.how) ? 'light' : 'plain';
    return `${how} ${noun}`;
}

/** The event that says somebody handled a thing. The host and the people publish it; doors and lids listen. */
export const handledOp = (place, holder, by, how = 'touched', sound = null) => ({op: 'publish', kind: HANDLED, place, by, detail: {holder, how, sound}});
export const LEARNED_FROM = deep({[KINDS.soaked]: 'water', [KINDS.caught_fire]: 'heat', [KINDS.spoiled]: 'rot', [KINDS.smoke]: 'smoke', [KINDS.noise_made]: 'sound'});

/** A world's laws over the defaults. Rows merge, so a world names only what is odd about it. */
export function lawsOf(change = {}) {
    const merge = (a, b) => b === undefined ? a : plain(a) && plain(b) ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, merge(a[k], b[k])])) : b;
    return deep(merge(structuredClone(SPELL_LAWS), structuredClone(plain(change) ? change : {})));
}

/** A lasting spell as it was saved, or null when this build can't read it. An unreadable one lapses; it never stops the clock. */
export function tidyRow(raw, laws = SPELL_LAWS) {
    if (!plain(raw) || typeof raw.by !== 'string' || !plain(raw.bind) || typeof raw.bind.it !== 'string' || !['when', 'until'].includes(raw.do) || !Number.isFinite(raw.left)) return null;
    const c = compose([{do: raw.do, cue: raw.cue, each: raw.each === true, then: raw.then}], laws, {them: true}); if (!c.ok) return null;
    const whole = n => Number.isSafeInteger(n), list = x => Array.isArray(x) ? x : [], timed = !plain(raw.cue) ? !EVENTS.includes(raw.cue) : raw.cue.is === undefined;
    if (raw.do === 'until' ? !whole(raw.due) || timed && !whole(raw.end) : timed && !whole(raw.due)) return null;
    return {...raw, id: String(raw.id ?? 'k'), cue: c.steps[0].cue, then: c.steps[0].then, left: Math.max(0, Math.floor(raw.left)), skill: whole(raw.skill) && raw.skill >= 0 ? raw.skill : 0,
        due: whole(raw.due) ? raw.due : null, end: whole(raw.end) ? raw.end : null, armed: raw.armed !== false,
        willing: list(raw.willing).filter(x => typeof x === 'string'), fields: list(raw.fields).filter(f => plain(f) && typeof f.id === 'string' && typeof f.scope === 'string')};
}
/** How many knots a sentence ties, counting the ones inside others. */
export const knotsOf = steps => steps.reduce((n, s) => n + (s.do === 'when' || s.do === 'until' && !(TIMED(s.cue) && s.then.every(x => x.do === 'bar')) ? 1 : 0) + (s.then ? knotsOf(s.then) : 0), 0);
const TIMED = c => TIMES.includes(c) || !!(c?.hours || c?.days);
