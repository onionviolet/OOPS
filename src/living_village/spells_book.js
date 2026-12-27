// Spells, part three: people. Casting, the notebook, learning, teaching, taking a spell apart, weighing one
// up, and the pack that keeps lasting spells going. Everybody with hands uses these same calls: the player,
// a neighbour, somebody trying to undo what the player did.
//
// A person's notebook is their own pack slice: state['v.spells'].mind on their holder. It holds what they
// saw, which is not always what happened. Lasting spells and kept sounds sit on the thing they were laid on.
import {KINDS, PROPERTIES, QUANTITIES} from './vocabulary.js';
import {MATTER_QUANTITIES, HELD, MATERIALS, describe, isDown, lookOp, weigh, whyHeld} from './matter.js';
import {applyWorldOps} from '../world_substrate.js';
import {formatDuration} from '../number_format.js';
import {atOf, ENDED, GAUGES, HANDLED, HINTS, LEARNED_FROM, NEVER, PARTS, SPELLS, STIRRED, TUG, compose, hashOf, knotsOf, lawsOf, partsOf, placeSay, say, signature, suggestName, tidyRow, wordCount} from './spells.js';
import {Hands, eyesOf, glance} from './spells_hands.js';

const BREATH = 'energy:stamina', HOUR = 60, DAY = 1440, LOG = 40, FRESH = 12;
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, plain = x => x && typeof x === 'object' && !Array.isArray(x);
const whole = (n, or = 0) => Number.isSafeInteger(n) ? n : or, text = (x, or = null, max = 200) => typeof x === 'string' && x ? x.slice(0, max) : or;
const KEPT_Q = ['temperature', 'humidity', 'film', 'condition', 'growth', 'vitality', 'stock:water', 'residue:mould', 'residue:salt', 'residue:smoke'];
const KEPT_P = ['alive', 'rooted', 'material', 'porous', 'brittle', 'holds', 'hale', 'burning', 'yields', 'bulk', 'open_air', 'room'];

/** A notebook from any save, however old, torn or strange. What it can't read it leaves out. */
export function normalizeMind(raw, laws = lawsOf()) {
    const m = plain(raw) ? raw : {}, dict = x => plain(x) ? Object.entries(x) : [], list = x => Array.isArray(x) ? x.filter(plain) : [];
    const steps = x => { const c = compose(x, laws); return c.ok ? c.steps : null; };
    const b = plain(m.breath) ? m.breath : {};
    return {
        parts: Object.fromEntries(dict(m.parts).filter(([k]) => Object.hasOwn(PARTS, k)).map(([k, v]) => [k, {how: text(v?.how, 'somehow'), at: whole(v?.at)}])),
        inkling: Object.fromEntries(dict(m.inkling).filter(([k, n]) => Object.hasOwn(PARTS, k) && whole(n) > 0)),
        works: Object.fromEntries(dict(m.works).flatMap(([k, w]) => { const s = plain(w) && steps(w.steps); return s ? [[k, {steps: s, tries: whole(w.tries), good: whole(w.good), ...(whole(w.last) ? {last: w.last} : {}), ...(text(w.name) ? {name: text(w.name, '', 60)} : {}), ...(text(w.from) ? {from: w.from} : {})}]] : []; })),
        log: list(m.log).filter(e => whole(e.n) > 0 && typeof e.w === 'string').map(e => ({...structuredClone(e), at: whole(e.at), saw: Array.isArray(e.saw) ? e.saw.filter(x => typeof x === 'string') : [], on: plain(e.on) ? structuredClone(e.on) : {}})).slice(-LOG),
        seen: list(m.seen).flatMap(e => { const s = steps(e.steps); return s ? [{w: text(e.w) ?? hashOf(signature(s)), steps: s, by: text(e.by), at: whole(e.at), found: Array.isArray(e.found) ? e.found.filter(p => Object.hasOwn(PARTS, p)) : []}] : []; }).slice(-FRESH),
        next: Math.max(1, whole(m.next, 1)), watching: plain(m.watching) && text(m.watching.id) && plain(m.watching.was) ? structuredClone(m.watching) : null,
        breath: {max: Math.max(1, whole(b.max, laws.breath)), per: Math.max(0, whole(b.per, laws.rest)), at: whole(b.at), ...(b.native ? {native: true} : {})}};
}

const FALL = {heat: ['Some of the heat gets away from you.', 'You never put the heat down, so your hands take it.'],
    water: ['Some of the water runs down your sleeves.', 'You never put the water down, so you are wearing it.'],
    push: ['Part of the shove comes back up your arms.', 'The shove had nowhere to go but you.'],
    salt: ['Some of the salt works into your knuckles.', 'You are left with salt in every crack of your hands.'], smoke: ['Your sleeves come away smelling of smoke.', 'The smoke settles on you and stays.'],
    hurt: ['A little of the hurt stays with you.', 'The hurt is yours now.']};
const FEEL = {heat: ['is losing its warmth', 'takes the warmth'], water: ['gives up some of its water', 'takes the water'], rot: ['loses some of what ailed it', 'takes the rot'],
    salt: ['gives up some of its salt', 'takes the salt'], smoke: ['loses some of its smoke', 'takes the smoke'], growth: ['shrinks back a little', 'puts on a little growth'],
    wear: ['is sounder than it was', 'takes the wear'], hurt: ['eases', 'takes the hurt'], sound: ['goes quiet', 'has a sound in it now'], push: ['', 'takes the shove']};
// Being hurt, said the same way before and after. A body mends about eight parts in a hundred a day.
const WOUND = {burn: [['sting your palms', 'stings your palms'], ['burn your hands', 'burns your hands'], ['burn you badly', 'burns you badly']], blow: [['jar your arms', 'jars your arms'], ['bruise you', 'bruises you'], ['knock you about badly', 'knocks you about badly']],
    hurt: [['leave you aching a little', 'leaves you aching a little'], ['leave you hurting', 'leaves you hurting'], ['leave you badly hurt', 'leaves you badly hurt']]};
const days = n => n === 1 ? 'a day' : `${n} days`;
/** What a cast does to the one casting, in plain words: before it (`will`) or after. Null when there is nothing to say. */
export function woundSay(h, will = false) {
    const out = [], tier = h.now < 1 ? -1 : h.now < 3 ? 0 : h.now < 12 ? 1 : 2;
    if (tier >= 0) out.push(isDown(h.left - h.now, h.hale) ? will ? 'It will put you on the floor.' : 'It puts you on the floor.' : `It ${will ? 'will ' : ''}${WOUND[h.kind][tier][will ? 0 : 1]}.${tier ? ` Call it ${days(Math.ceil(h.now / 8))} mending.` : ''}`);
    if (h.cold >= 1) out.push(`It ${will ? 'will leave' : 'leaves'} you ${h.cold < 5 ? 'shivering' : 'chilled to the bone'}, and the worse for it.`);
    if (h.ill >= 1) out.push(`You ${will ? 'will be' : 'are'} ill with it, for ${days(Math.max(1, Math.ceil(h.ill / 7)))} or so.`);
    return out.length ? out.join(' ') : null;
}

export function createSpells({laws: change = {}, names: people = {}} = {}) {
    const laws = lawsOf(change);

    // ---------- words for things ----------
    const stuffName = h => h.kind === 'place' ? 'air' : h.kind === 'body' && !h.properties.rooted ? 'a person' : MATERIALS[h.properties.material]?.words.name ?? 'thing';
    const called = (world, id, me = null) => {
        const h = world.holders[id]; if (id === me) return 'you'; if (!h) return 'it';
        if (h.kind === 'place') return h.properties.open_air ? 'the open air' : 'the air in here';
        if (h.kind === 'body' && !h.properties.rooted) return people[id] ?? h.refs.called ?? cap(id.replace(/^.*\./, ''));
        return `the ${h.refs.called ?? MATERIALS[h.properties.material]?.words.name ?? 'thing'}`;
    };
    const namesFor = (world, act) => { const out = {me: 'yourself'}; for (const k of ['it', 'other']) if (world.holders[act[k]]) out[k] = act[k] === act.by ? 'yourself' : called(world, act[k]);
        const place = world.holders[world.holders[act.by]?.place]; if (place) out.here = called(world, place.id); return out; };
    function lineOf(world, n, me) {
        const T = n.id ? called(world, n.id, me) : 'it', The = cap(T), s = n.stuff;
        const you = n.id === me && n.id;
        switch (n.law) {
        case 'barred': return n.mine ? `Your own bar is still up on ${T}, and it turns you away like anybody.` : `Something turns your hands aside at ${T}. Somebody has barred the ${s}.`;
        case 'yes': return `${The} ${you ? 'have' : 'has'} not said yes, so the ${s} stays where it is.`;
        case 'none': return s === 'push' ? 'There is no push in that.' : s === 'sound' ? `${The} ${you ? 'have' : 'has'} no sound in ${you ? 'you' : 'it'} just now.` : `There is no ${s} in ${T} that will come.`;
        case 'refused': return s === 'sound' ? `Sound runs straight out of ${T}. It wants something hollow.` : s === 'growth' ? `${The} has nothing alive in it to grow.` : `${The} will not take ${s}.`;
        case 'full': return `Your hands are full of ${s} before ${T} ${you ? 'have' : 'has'} given all of it.`;
        case 'brim': return `${The} ${you ? 'take' : 'takes'} what ${you ? 'you' : 'it'} can, and the rest of the ${s} is still in your hands.`;
        case 'breath': return 'Your breath gives out before the words do.';
        case 'uphill': return `There is more ${s} in ${T} than where this came from, and you have to lean on it.`;
        case 'own': return `${you ? 'Your own' : `${The}'s`} ${s} does not want to leave.`;
        case 'clings': return `The ${s} holds hard to ${T}. It comes, but it makes you work.`;
        case 'spilled': return FALL[s]?.[0] ?? `Some of the ${s} slips.`;
        case 'left': return FALL[s]?.[1] ?? `The ${s} is left with you.`;
        case 'slid': return `What you did not place of the ${s} slides back into ${T}.`;
        case 'lid': return `The lid is on, and the water stays in your hands.`;
        case 'alike': return 'Wear only passes between things made of the same stuff.';
        case 'big': return `${The} is too big for your hands. One part in a hundred of it is more than you can lift.`;
        case 'thinair': return `There is ${s} in the air, but it lies too thin to gather a handful of. It wants a cup, a wet cloth, a puddle.`;
        case 'crumb': return `There is too little ${s} there to get hold of.`;
        case 'ripe': return `${The} has done its growing. What it had went into the crop.`;
        case 'level': return `The ${s} will go no further into ${T} by itself.`;
        case 'flinch': return you ? `You let go of the rest of the ${s} before it does worse.` : `${The} flinches back from the rest of the ${s}.`;
        case 'down': return `${The} ${you ? 'are' : 'is'} down. That is no place to put anything.`;
        case 'never': return n.into ? `${The} could never hold ${s}, so the words have nothing to do.` : `There is no ${s} in ${T}, now or ever, so the words have nothing to hold on to.`;
        case 'gone': return n.where === 'them' ? 'There is nobody there.' : n.where === 'other' ? 'There is no second thing within reach.' : 'It is not here to be reached.';
        case 'nothing': return 'There is nothing here that answers to that.';
        case 'many': return `You are already keeping ${laws.standing} spells in mind. Let one go first.`;
        case 'thin': return `There is not enough breath in it to last as long as you asked.`;
        case 'knot': return `Whoever tied the spell on ${T} put more breath into it than you have to spare.`;
        case 'unknotted': return `There is no spell on ${T} to pick apart.`;
        case 'already': return `It is ${n.is} already, so there is nothing to wait for.`;
        default: return null;
        }
    }

    // ---------- the notebook ----------
    const sliceOf = (world, id) => { const s = world.holders[id]?.state?.[SPELLS]; return plain(s) ? s : null; };
    const rowsIn = h => { const s = h?.state?.[SPELLS]?.standing; return Array.isArray(s) ? s.map(r => tidyRow(r, laws)).filter(Boolean) : []; };
    const downed = (world, id) => { const h = world.holders[id]; return h?.kind === 'body' && 'vitality' in h.quantities && isDown(h.quantities.vitality, h.properties.hale); };
    /** A line about somebody, said of them by name, or as you. */
    const saidOf = (world, id, line, me) => !line || world.holders[id].kind !== 'body' || world.holders[id].properties.rooted ? line : id === me ? line.replace(/^They are/, 'You are') : line.replace(/^They are/, `${cap(called(world, id))} is`);
    const mindOf = (world, id) => sliceOf(world, id)?.mind ? normalizeMind(sliceOf(world, id).mind, laws) : null;
    const save = (rules, world, id, mind, extra = []) => applyWorldOps(rules, world, [{op: 'state', holder: id, pack: SPELLS, value: {...sliceOf(world, id), mind}}, ...extra], `spell:${id}`);
    const snap = h => ({q: Object.fromEntries(KEPT_Q.filter(n => n in h.quantities).map(n => [n, h.quantities[n]]).concat(Object.entries(h.quantities).filter(([n]) => /^stock:(?!water|coin)/.test(n)))),
        p: Object.fromEntries(KEPT_P.filter(n => n in h.properties).map(n => [n, h.properties[n]]))});
    const asHolder = (id, s, h) => ({id, kind: h?.kind ?? 'thing', refs: h?.refs ?? {}, quantities: s.q, properties: s.p, place: null, state: {}});
    const levelsOf = (id, h) => { const hands = new Hands(eyesOf({clock: 0, laws: [], holders: {[id]: {...h, place: 'x'}}}), laws, {by: id, bind: {it: id}, purse: {left: 0}}); return Object.fromEntries(Object.keys(laws.stuffs).filter(s => !['sound', 'push'].includes(s)).map(s => [s, s === 'water' && h.properties.porous ? hands.level(s, id) + hands.q(id, 'film') * 10 / hands.mass(id) : hands.level(s, id)])); };
    const learnPart = (mind, part, how, at) => { if (mind.parts[part] || !PARTS[part]) return false; mind.parts[part] = {how, at}; delete mind.inkling[part]; return true; };
    const skillOf = tries => laws.skill.findLastIndex(r => tries >= r.tries);
    const workOf = (mind, key) => { const id = mind.works[key] ? key : Object.keys(mind.works).find(k => mind.works[k].name?.toLowerCase() === String(key).toLowerCase()); return id ? {id, ...mind.works[id]} : null; };
    /** Practice carries over: a spell that shares its words with one you know starts part way up. */
    const headStart = (mind, steps) => { const mine = new Set(steps.map(signature)); let best = 0;
        for (const w of Object.values(mind.works)) { const theirs = w.steps.map(signature), same = theirs.filter(x => mine.has(x)).length, like = w.steps.filter(s => steps.some(x => x.do === s.do && x.what === s.what)).length;
            if (same * 2 >= theirs.length || like === theirs.length && like === steps.length) best = Math.max(best, Math.floor(w.tries / 2)); } return best; };

    /** Give somebody hands: a notebook, breath and the parts they start with. `native` leaves resting to the host. */
    function begin(rules, world, id, {parts = [], how = 'always knew it', breath = laws.breath, native = false} = {}) {
        const h = world.holders[id]; if (!h || h.kind !== 'body') return {ok: false, world, why: ['Only a person can hold a spell.']};
        const mind = mindOf(world, id) ?? normalizeMind({breath: {max: breath, per: laws.rest, native}}, laws);
        for (const p of parts) learnPart(mind, p, how, world.clock);
        return {ok: true, world: save(rules, world, id, mind, BREATH in h.quantities ? [] : [{op: 'carry', holder: id, quantity: BREATH, amount: breath}])};
    }

    // ---------- casting ----------
    const no = (world, ...why) => ({ok: false, did: false, world, seen: [], cost: 0, minutes: 0, harm: 0, notes: [], learned: [], books: [], crumbs: {}, why: why.flat()});
    /** Check an act and set out the hands. {why} or {steps, id, mind, skill, purse, ...}. */
    function ready(world, act) {
        if (!plain(act)) return {why: ['Nobody is casting anything.']};
        const h = world.holders[act.by], mind = h && mindOf(world, act.by);
        if (!mind) return {why: ['They have never learned to hold anything this way.']};
        if (downed(world, act.by)) return {why: ['You are down, and in no state to hold anything. Lie still. It passes sooner with somebody by you.']};
        const known = act.work !== undefined ? workOf(mind, act.work) : null;
        if (act.work !== undefined && !known) return {why: ['That one is not in the notebook.']};
        const c = compose(known?.steps ?? act.steps, laws); if (!c.ok) return {why: c.why};
        const missing = c.parts.filter(p => !mind.parts[p]);
        if (missing.length) return {why: missing.map(p => `${laws.stuffs[p] ? `You have not learned to hold ${p}.` : `You have not learned ${PARTS[p]}.`} ${HINTS[p]} Or ask somebody who knows.`), missing};
        const it = act.it ?? h.place;
        for (const [k, id] of [['it', it], ['other', act.other], ['focus', act.focus]]) if (id !== undefined && id !== null) {
            const x = world.holders[id]; if (!x) return {why: ['There is no such thing here.']};
            if ((x.kind === 'place' ? x.id : x.place) !== h.place) return {why: [`${cap(called(world, id))} is not here. ${NEVER[2]}`]};
        }
        if (c.parts.includes('other') && !act.other) return {why: ['It speaks of a second thing. Which one?']};
        const id = hashOf(signature(c.steps)), tries = mind.works[id]?.tries ?? headStart(mind, c.steps), skill = skillOf(tries), words = wordCount(c.steps);
        const have = Math.max(0, h.quantities[BREATH] ?? 0), pay = ['slow', 'focus'].includes(act.pay) ? act.pay : 'breath';
        let purse = have * 100, times = 1;
        if (pay !== 'breath') { times = pay === 'slow' ? 100 / laws.slow.cost : 2; purse *= times; }
        const f = pay === 'focus' ? world.holders[act.focus] : null;
        if (pay === 'focus') { if (!f || !('condition' in f.quantities) || f.kind !== 'thing') return {why: ['Paying with a thing means having one in your hand to wear out.']};
            if (Object.keys(f.quantities).some(n => /^stock:/.test(n) && f.quantities[n] > 0)) return {why: ['That is goods, or full of them. It wants to be a thing of its own: a stick, a bowl, an old belt.']};
            if (weigh(f) > laws.carry) return {why: [`${cap(called(world, f.id))} is more than you can carry, so it is no use for this.`]};
            purse = Math.min(purse, 2 * Math.max(0, f.quantities.condition - 1) * weigh(f) * 100 / laws.focus); } // it bears half, and you the other half
        const base = Math.ceil(words * laws.word * laws.skill[skill].cost / 100);
        if (purse < base) return {why: [pay === 'focus' ? 'There is not enough left of it to spend.' : 'You have not the breath to say it. Sit down a while.']};
        const roots = new Map(), all = Object.values(world.holders).flatMap(rowsIn).filter(r => r.by === act.by);
        for (const r of all) { const k = r.root ?? r.id, first = all.find(x => x.id === k); if (first) roots.set(k, first.knots ?? knotsOf([first])); else roots.set(k, (roots.get(k) ?? 0) + knotsOf([r])); }
        const asked = Array.isArray(act.willing) ? act.willing : [], willing = Object.keys(world.holders).filter(x => world.holders[x].place === h.place && (asked.includes(x) || sliceOf(world, x)?.yes?.[act.by] > world.clock));
        const standing = [...roots.values()].reduce((a, n) => a + n, 0);
        return {steps: c.steps, parts: c.parts, id, mind, tries, skill, words, pay, times, focus: f, base, have, ctx: {by: act.by, at: act.by, bind: {it, other: act.other ?? null}, skill, willing, purse: {left: purse - base}, standing}};
    }
    const bill = (r, hands) => {
        const breath = Math.max(1, Math.ceil((r.base + hands.spent) / 100 / r.times)), wear = r.pay === 'focus' ? Math.min(r.focus.quantities.condition - 1, Math.max(1, Math.ceil((r.base + hands.spent) / r.times * laws.focus / 100 / weigh(r.focus)))) : 0;
        return {breath, wear, minutes: Math.ceil((r.words * 2 + hands.spent / 100) * (r.pay === 'slow' ? laws.slow.minutes : 1))};
    };
    /** What it would likely cost and do, judged only by what the caster can see. The same hands, on a blurred world. */
    function quote(world, act) {
        const r = ready(world, act); if (r.why) return {ok: false, why: r.why, breath: 0, minutes: 0};
        const hands = new Hands(glance(eyesOf(world), act.by), laws, r.ctx).run(r.steps), b = bill(r, hands);
        return {ok: true, work: r.id, steps: r.steps, ...b, does: hands.did, hurts: Math.round(hands.harm(act.by).now), notes: hands.notes, hands, skill: laws.skill[r.skill].word, tries: r.mind.works[r.id]?.tries ?? 0};
    }

    /** What the words would do to the one saying them. You can feel how hot a thing is before you lift it, so this looks at it as it is.
     * A wait is gone through as if it went off now. Returns {now, wait}: harm() rows. */
    function toll(world, r) {
        const go = steps => new Hands(eyesOf(world), laws, structuredClone(r.ctx)).run(steps), inner = s => s.do === 'when' ? s.then.flatMap(inner) : [s], waits = r.steps.filter(s => s.do === 'when').flatMap(inner);
        const them = world.holders[r.ctx.by].place, someone = Object.keys(world.holders).filter(id => id !== r.ctx.by && world.holders[id].place === them && world.holders[id].kind === 'body' && !world.holders[id].properties.rooted).sort()[0];
        let wait = null; if (waits.length) { const ctx = r.ctx; r = {...r, ctx: {...ctx, purse: {left: 4000}, bind: {...ctx.bind, them: someone ?? ctx.by}}}; wait = go(waits); r = {...r, ctx}; }
        const now = go(r.steps); return {now: now.harm(r.ctx.by), wait: wait && wait.harm(r.ctx.by), lights: [now, wait].filter(Boolean).flatMap(h => [...h.sums.values()].filter(s => s.name === 'heat:surface' || s.name === 'heat:through').filter(s => { const p = h.p(s.id); return s.n > 0 && p.flammable && !p.burning && h.q(s.id, 'temperature') + s.n * (s.name === 'heat:surface' ? 100 : 10) / h.heavy(s.id) >= (p.ignites_at ?? 250); }).map(s => s.id))};
    }
    /** Kinder ways to say the same thing: put down what is left, or take less of it. */
    function offers(world, act, r, harm) {
        const list = [], hot = r.steps.find(s => s.do === 'take'), add = (steps, why) => { const x = {...act, steps}, y = ready({...world}, {...x, work: undefined}); if (y.why || list.length > 1) return; const n = toll(world, y).now.now; if (n < harm.now - 1 || harm.now < 1 && n < 1 && why === 'put it down') list.push({steps: y.steps, why, text: say(y.steps, namesFor(world, act))}); };
        const held = new Set(); for (const s of r.steps) if (s.do === 'take') held.add(s.what); else if (s.do === 'put') s.what ? held.delete(s.what) : held.clear();
        if (held.size) add([...r.steps, {do: 'put', into: 'here'}], 'put it down');
        if (hot && !hot.much && !hot.stop && harm.now >= 3) { const less = r.steps.map(s => s === hot ? {...s, much: 'little'} : s); add(held.size ? [...less, {do: 'put', into: 'here'}] : less, 'take less'); }
        return list;
    }

    /** One sentence, what it costs, and what this person has any right to expect. */
    function readBack(world, act) {
        const r = ready(world, act), c = compose(r.steps ?? act?.steps ?? [], laws), names = namesFor(world, act ?? {});
        if (r.why) return {ok: false, text: c.ok ? say(c.steps, names) : '', why: r.why, expect: [], offers: [], breath: 0, minutes: 0};
        const q = quote(world, act), it = world.holders[r.ctx.bind.it], what = stuffName(it), expect = [];
        const mine = r.mind.log.filter(e => e.w === r.id), same = mine.filter(e => e.on.it?.material === what), last = same.at(-1);
        const take = r.steps.flatMap(s => [s, ...(s.then ?? [])]).find(s => s.do === 'take');
        const kin = !mine.length && take ? r.mind.log.filter(e => e.took === take.what && e.on.it?.material === what).at(-1) : null;
        if (last) expect.push(`You have done this to ${what} ${same.length === 1 ? 'once' : `${same.length} times`}. Last time: ${last.later?.at(-1) ?? last.saw[0] ?? 'nothing you could see'}`);
        else if (mine.length) expect.push(`You have only tried it on ${mine.at(-1).on.it?.material ?? 'something else'}. This is ${what}.`);
        else if (kin) expect.push(`You have never said it quite like this. But you have taken ${take.what} from ${what} before: ${kin.later?.at(-1) ?? kin.saw[0] ?? 'nothing you could see'}`);
        else if (r.mind.works[r.id]?.from) expect.push(`${cap(called(world, r.mind.works[r.id].from))} showed you this. You have not tried it yourself.`);
        else expect.push('You have never tried this. Anything past the words is a guess.');
        const flat = r.steps.flatMap(s => s.then ?? [s]), end = new Set(); for (const s of flat) if (s.do === 'take') end.add(s.what); else if (s.do === 'put') s.what ? end.delete(s.what) : end.clear();
        const cost0 = toll(world, r), hurt = woundSay(cost0.now, true), later = cost0.wait && woundSay(cost0.wait, true);
        for (const s of end) expect.push(s === 'heat' && !hurt && !later ? 'Nothing says where the heat goes, so it slips back into the room.' : laws.stuffs[s].falls === 'me' ? `Nothing says where the ${s} goes, so it goes to you.` : `Nothing says where the ${s} goes, so it will slide back.`);
        if (hurt) expect.push(hurt); if (later) expect.push(`When it goes off: ${later}`);
        if (cost0.lights.length) expect.push(`That may be hot enough to set ${called(world, cost0.lights[0])} alight.`);
        for (const n of q.notes) if (['none', 'never', 'big', 'thinair', 'crumb', 'ripe', 'level', 'flinch', 'down', 'full', 'uphill', 'yes', 'alike', 'refused', 'breath', 'thin', 'many', 'nothing', 'already'].includes(n.law)) expect.push(`By the look of it: ${lineOf(world, n, act.by)}`);
        if (!q.does) expect.push('By the look of it, nothing would come of this just now.');
        const spill = laws.skill[r.skill].spill; if (spill && take && !mine.length) expect.push(spill > 20 ? 'Your hands are rough at this. About a quarter will slip.' : spill > 5 ? 'Your hands are still shaky at this. Some will slip.' : 'A drop or two may slip.');
        const cost = r.pay === 'focus' ? `It should take about ${q.breath} of your ${r.have} breath, and wear ${called(world, act.focus)} down by about ${q.wear} in the hundred.` : `It should take about ${q.breath} of your ${r.have} breath, and ${formatDuration(q.minutes)}.`;
        return {ok: true, text: say(r.steps, names), cost, breath: q.breath, wear: q.wear, minutes: q.minutes, expect: [...new Set(expect)], skill: q.skill, does: q.does, harm: Math.round(cost0.now.now), offers: offers(world, act, r, cost0.now)};
    }

    /** Say it. Time does not pass here: the host spends `minutes`. Never throws on anything a player can do. */
    function cast(rules, world, act) {
        const r = ready(world, act); if (r.why) return no(world, r.why);
        const me = act.by, place = world.holders[me].place, eyes = eyesOf(world), hands = new Hands(eyes, laws, r.ctx).run(r.steps), b = bill(r, hands);
        const did = hands.did, breathAt = r.mind.breath.at > world.clock ? r.mind.breath.at : world.clock + HOUR;
        const ops = [{op: 'add', holder: me, quantity: BREATH, amount: -Math.min(r.have, b.breath), source: 'spell:breath'}, ...(b.wear ? [{op: 'add', holder: act.focus, quantity: 'condition', amount: -b.wear, source: 'spell:focus'}] : []),
            ...hands.ops(), {op: 'publish', kind: KINDS.worked, place, by: me, detail: {steps: r.steps, w: r.id, it: r.ctx.bind.it}}];
        const seq = world.seq; let next = applyWorldOps(rules, world, ops, `spell:${me}`);

        // What there was to see, from what each thing looks like now beside what it looked like before.
        const seen = [], held = [], add = x => { if (x && !seen.includes(x)) seen.push(x); };
        for (const id of [...hands.felt].filter(id => id !== me).sort((a, b) => (b === r.ctx.bind.it) - (a === r.ctx.bind.it) || (a < b ? -1 : 1))) {
            const line = saidOf(next, id, describe(world.holders[id], next.holders[id]), me), books = hands.books.filter(x => x.id === id), book = books.length && {stuff: books[0].stuff, units: books.filter(x => x.stuff === books[0].stuff).reduce((n, x) => n + x.units, 0)};
            if (line) add(line.replace(/^There is more water in it/, `There is more water in ${called(next, id)}`).replace(/^It has/, `${cap(called(next, id))} has`)); else if (book && book.stuff === 'push' && next.holders[id].kind === 'body' && !next.holders[id].properties.rooted) add(`${cap(called(next, id))} is shoved half a step and looks round for who did it.`); else if (book && Math.abs(book.units) >= laws.stuffs[book.stuff].ease / 4 && FEEL[book.stuff][book.units > 0 ? 1 : 0]) add(`${cap(called(next, id))} ${FEEL[book.stuff][book.units > 0 ? 1 : 0]}.`);
        }
        for (const x of next.chain) if (x.seq > seq && x.kind === HELD) { const line = whyHeld(x.detail, next.holders[x.detail.holder]?.refs.called); if (line) { held.push(line); add(line); } }
        for (const line of heardLines(next, hands.heard, me)) add(line);
        for (const n of hands.notes) add(lineOf(next, n, me));
        const wound = hands.harm(me), felt = woundSay(wound); add(felt);
        const rounds = r.steps.some(s => s.do === 'until' && s.then.some(x => x.do !== 'bar'));
        if (hands.laid > 0 && !hands.moved) add(r.steps.some(s => s.do === 'loosen') ? 'The knot comes undone in your hands.' : r.steps.some(s => s.do === 'when') ? 'The words settle on it and wait.' : rounds ? 'There is nothing for the words to do yet. They stay, in case there is.' : 'The words hold.');
        if (!did && !hands.notes.length && hands.moved) add('It ends up just where it began.');
        if (!seen.length) add('Nothing you can see comes of it.');

        // Write it down as it looked.
        const mind = mindOf(next, me), on = {}, first = !mind.works[r.id], n = mind.next++;
        for (const k of ['it', 'other']) { const x = next.holders[r.ctx.bind[k]]; if (x) on[k] = {id: x.id, called: called(next, x.id, me), material: stuffName(x)}; }
        const took = r.steps.flatMap(s => [s, ...(s.then ?? [])]).find(s => s.do === 'take')?.what;
        const entry = {n, at: world.clock, w: r.id, on, saw: seen.slice(0, 6), breath: b.breath, ...(took ? {took} : {}), did, was: Object.fromEntries([...new Set([...Object.values(on).map(x => x.id), ...(hands.felt.has(me) || wound.now >= 1 ? [me] : []), ...[...hands.felt].sort()])].slice(0, 7).map(id => [id, snap(next.holders[id])]))};
        mind.log = [...mind.log, entry].slice(-LOG); mind.log.slice(0, -FRESH).forEach(e => delete e.was);
        const w = mind.works[r.id] ??= {steps: r.steps, tries: r.tries, good: 0}, was = skillOf(w.tries); if (did && w.last !== world.clock) w.tries++; w.last = world.clock; // saying it over and over in one breath teaches nothing
        mind.breath.at = breathAt; const learned = [];
        const lesson = (part, line) => { if (learnPart(mind, part, 'found out by doing', world.clock)) learned.push({part, line}); };
        const times = (test) => mind.log.filter(test).length, held1 = hands.notes.some(x => x.law === 'barred' && !x.mine);
        if (did && seen.some(l => /^The outside/.test(l))) lesson('skin', 'The outside and the middle of a thing are not the same. You could work on just the one.');
        if (did && times(e => mind.works[e.w]?.steps.some(s => [atOf(s.from), atOf(s.into)].includes('here'))) >= 2) lesson('all', 'The air touches everything in the room. If you can hold the air, you can hold all of it at once.');
        if (did && r.steps.some(s => atOf(s.from) === 'all' || atOf(s.into) === 'all') && [...hands.felt].some(id => id !== me && next.holders[id].properties.alive)) lesson('only', 'You had hold of living things along with the rest. You could feel the difference, and next time you could pick.');
        if (did && times(e => e.w === r.id && e.on.it?.id === r.ctx.bind.it && world.clock - e.at < 2 * DAY) >= 3) lesson('until', 'Third time over with the same words. It would be less trouble to leave them running.');
        const day = mind.log.filter(e => e.did && world.clock - e.at < DAY && next.holders[e.on.it?.id]?.kind !== 'place'), itNow = next.holders[r.ctx.bind.it];
        if (did && new Set(day.map(e => e.on.it?.id)).size >= 2) lesson('other', `First ${day[0].on.it.called}, then ${on.it.called}. You could keep both in mind at once, one for each hand.`);
        if (did && (itNow.properties.contained_by || Object.values(next.holders).some(h => h.properties.contained_by === itNow.id))) lesson('box', 'You could feel the thing and what holds it as two things, one round the other. You could reach for either.');
        if (hands.notes.some(x => ['level', 'uphill', 'brim', 'big'].includes(x.law))) lesson('push', 'You leaned on it and it leaned back. That leaning is a thing you could hold by itself.');
        if (held1) { lesson('bar', 'So a person can stand in the way of a stuff, and leave the standing behind.'); lesson('loosen', 'Whatever was tied there was tied with breath. It could be picked apart with breath.'); }
        next = save(rules, next, me, mind);
        return {ok: true, world: next, did, seen, harm: Math.round(wound.now), cost: {breath: b.breath, wear: b.wear}, minutes: b.minutes, notes: hands.notes, learned, entry: n, work: r.id, first, skill: laws.skill[skillOf(w.tries)].word, better: skillOf(w.tries) > was,
            books: hands.books, crumbs: hands.crumbs, tugs: hands.tugs, why: did ? [] : [...held, ...(hands.notes.length ? hands.notes.map(x => lineOf(next, x, me)) : seen)].filter(Boolean)};
    }
    const ago = (now, at) => { const m = now - at; return m < 10 ? 'just now' : m < 90 ? `${Math.round(m / 10) * 10} minutes ago` : m < DAY ? `${Math.round(m / HOUR)} hours ago` : `${Math.round(m / DAY)} day${m < 1.5 * DAY ? '' : 's'} ago`; }; // player-text: allow how long ago a sound seems to a listener, rounded as people say it
    /** Kept sounds, let out: what it was, when, and who if the listener knows their step. */
    const heardLines = (world, sounds, me) => sounds.map(s => `Out comes ${s.what}, ${ago(world.clock, s.at)}.${s.by && s.by !== me ? ` ${world.holders[s.by] ? `You would know that step anywhere: ${called(world, s.by)}.` : 'You do not know the step.'}` : s.by === me ? ' That one was you.' : ''}`);

    // ---------- learning ----------
    /** Sit and watch a thing, then look again. What came and went in between is what you learn to hold. */
    function observe(rules, world, who, id) {
        const mind = mindOf(world, who); let h = world.holders[id];
        if (!mind || !h || (h.kind === 'place' ? id : h.place) !== world.holders[who].place) return {ok: false, world, lines: ['There is nothing there to watch.'], learned: []};
        if (mind.watching?.id === id && mind.watching.at < world.clock) world = applyWorldOps(rules, world, [lookOp(world.holders[who].place)], `spell:${who}`);
        h = world.holders[id];
        const w = mind.watching, T = cap(called(world, id));
        if (w?.id !== id || w.at === world.clock) { mind.watching = {id, at: world.clock, was: snap(h)}; return {ok: true, world: save(rules, world, who, mind), lines: [`You settle down to watch ${called(world, id)}.`], learned: []}; }
        const then = asHolder(id, w.was, h), a = levelsOf(id, then), b = levelsOf(id, h), learned = [], lines = [], line = describe(then, h);
        const moved = Object.keys(a).map(s => ({s, n: (b[s] - a[s]) / laws.stuffs[s].steep})).filter(x => Math.abs(x.n) >= 0.15).sort((x, y) => Math.abs(y.n) - Math.abs(x.n)).slice(0, 2);
        const body = h.kind === 'body' && !h.properties.rooted, full = Object.entries({salt: 15, smoke: 15, rot: 8, wear: 20, hurt: 10}).find(([s, n]) => b[s] >= n && !mind.parts[s])?.[0];
        lines.push(saidOf(world, id, line, who) ?? (moved.length ? body ? `Something about ${T} has changed.` : `${T} is not quite as it was.` : full ? `You look ${called(world, id)} over for a while.` : body ? `Nothing much changes about ${T}.` : `You watch ${called(world, id)} for a while. It goes on being ${called(world, id)}.`));
        if (moved.length) lines.push(moved.length > 1 && moved[0].n > 0 === moved[1].n > 0 ? `${cap(moved[0].s)} and ${moved[1].s} both ${moved[0].n > 0 ? 'came into' : 'went out of'} it, and you felt them go by.` : `${cap(moved.map(x => `${x.s} ${x.n > 0 ? 'came in' : 'went out'}`).join(', and '))}. You felt it go by.`);
        for (const {s} of moved) if (learnPart(mind, s, `watched ${called(world, id)}`, world.clock)) learned.push({part: s, line: `You could hold ${s} now, if you cupped your hands for it.`});
        // A thing can also be full of something that is not going anywhere. Two good looks at that will do.
        if (full && !moved.some(x => x.s === full)) {
            if ((mind.inkling[full] ?? 0) >= 1) { learnPart(mind, full, `looked hard at ${called(world, id)}`, world.clock); learned.push({part: full, line: `There is ${full} in it, and you can tell now where the ${full} ends and the rest begins. You could hold that.`}); }
            else { mind.inkling[full] = 1; lines.push(`There is something in it that is not only ${called(world, id)}. You nearly have the feel of it.`); }
        }
        mind.watching = {id, at: world.clock, was: snap(h)};
        return {ok: true, world: save(rules, world, who, mind), lines, learned};
    }
    /** Go back to something you worked on. You put down to the spell whatever has changed since, rightly or not. */
    function look(rules, world, who, n) {
        const mind = mindOf(world, who), e = mind?.log.filter(x => n === undefined ? x.was : x.n === n).at(-1);
        if (!e) return {ok: false, world, lines: ['There is no such page.'], learned: []};
        world = applyWorldOps(rules, world, [lookOp(world.holders[who].place)], `spell:${who}`);
        const here = Object.keys(e.was ?? {}).filter(id => world.holders[id]?.place === world.holders[who].place), lines = [], learned = [];
        if (!here.length) return {ok: false, world, lines: ['What you worked on is not here to look at.'], learned};
        const lesson = (part, line) => { if (learnPart(mind, part, 'found out by looking', world.clock)) learned.push({part, line}); };
        let harm = false, back = false;
        for (const id of here) {
            const h = world.holders[id], then = asHolder(id, e.was[id], h), line = saidOf(world, id, describe(then, h), who), a = levelsOf(id, then), b = levelsOf(id, h);
            if (line) lines.push(line);
            harm ||= then.properties.alive && id !== who && ((h.quantities.vitality ?? 0) < (then.quantities.vitality ?? 0) - 4 || !h.properties.alive); back ||= e.took && Math.abs(b[e.took] - a[e.took]) >= 12;
            e.was[id] = snap(h);
        }
        if (harm) e.harm = true;
        if (harm) lesson('stop', 'You took more than it could spare. There was a place to stop, and you felt your hands go past it.');
        if (back) { if (mind.parts.when) lesson('bar', `The ${e.took} has shifted again since. Undoing it every time is one way. Standing in the doorway is another.`); lesson('when', `The ${e.took} has shifted again since. You would have to be here at the right moment, or leave something here that was.`); }
        const tied = mind.works[e.w]?.steps.some(s => s.do === 'when' || s.do === 'until') && !Object.keys(e.was).some(id => rowsIn(world.holders[id]).some(r => r.by === who));
        if (tied && world.clock > e.at) lesson('tug', 'It ran its course while you were elsewhere, and you only know because you came back. It could have tugged your sleeve.');
        const said = lines.length ? lines : [`${cap(e.on.it?.called ?? 'it')} is just as you left it.`];
        if (lines.length) e.later = [...(e.later ?? []), lines[0]].slice(-4);
        return {ok: true, world: save(rules, world, who, mind), lines: said, learned};
    }
    /** From a book, a letter or a scene: parts, a whole spell, or both. A book can be wrong; give it wrong steps. */
    function learn(rules, world, who, {parts = [], steps = null, name = null, from = 'a book'} = {}) {
        const mind = mindOf(world, who); if (!mind) return {ok: false, world, learned: [], why: ['They have no notebook.']};
        const c = steps ? compose(steps, laws) : null; if (c && !c.ok) return {ok: false, world, learned: [], why: c.why};
        const learned = [...new Set([...parts, ...(c?.parts ?? [])])].filter(p => learnPart(mind, p, from, world.clock));
        let work = null; if (c) { work = hashOf(signature(c.steps)); mind.works[work] ??= {steps: c.steps, tries: 0, good: 0, from, ...(name ? {name: String(name).slice(0, 60)} : {})}; }
        return {ok: true, world: save(rules, world, who, mind), learned, work};
    }
    /** One person shows another. The less sure the teacher, the likelier a word goes missing, and neither will notice. */
    function teach(rules, world, {from, to, work}) {
        const a = mindOf(world, from), b = mindOf(world, to), w = a && workOf(a, work);
        if (!a || !b || !w) return {ok: false, world, why: ['There is nothing there to teach.']};
        if (downed(world, from) || downed(world, to)) return {ok: false, world, why: ['This is no time for a lesson.']};
        if (world.holders[from].place !== world.holders[to].place) return {ok: false, world, why: ['They would have to be in the same place.']};
        const chance = [60, 35, 12, 0][skillOf(w.tries)] ?? 0, draw = (...x) => rules.draw ? rules.draw(SPELLS, ['teach', from, to, w.id, world.clock, ...x]) : 0xffffffff;
        let steps = w.steps; const slips = slipsOf(w.steps).filter(s => compose(s, laws).ok);
        if (slips.length && draw('slip') % 100 < chance) steps = slips[draw('which') % slips.length];
        const id = hashOf(signature(steps)), parts = partsOf(steps).filter(p => learnPart(b, p, `${called(world, from)} showed you`, world.clock));
        b.works[id] ??= {steps, tries: 0, good: 0, from, ...(w.name ? {name: w.name} : {})};
        return {ok: true, world: save(rules, world, to, b), work: id, learned: parts, faithful: id === w.id, line: `${cap(called(world, from))} goes through it ${skillOf(w.tries) > 1 ? 'slowly, twice' : 'once, frowning'}. You think you have it.`};
    }
    // Every way of losing one word in the telling: a stopping place, "only the outside", which end is which.
    const slipsOf = steps => steps.flatMap((s, i) => {
        const swap = x => [...steps.slice(0, i), ...x, ...steps.slice(i + 1)], {stop, ...noStop} = s, {how, ...noHow} = s, {much, ...noMuch} = s, out = [];
        if (stop) out.push(swap([noStop])); if (how) out.push(swap([noHow])); if (much) out.push(swap([noMuch]));
        if (s.each) { const {each, ...x} = s; out.push(swap([x])); }
        if (s.do === 'put' && steps.length > 1) out.push(swap([]));
        if (s.then) out.push(...slipsOf(s.then).filter(t => t.length).map(then => swap([{...s, then}])));
        return out;
    });
    /** Ask somebody to show you one part. Whether they are willing is their business: pass `agreed`. With no part, says what they could show you. */
    function ask(rules, world, {from, to, part = null, agreed = true} = {}) {
        const a = mindOf(world, from), b = mindOf(world, to), T = cap(called(world, from)), not = (...why) => ({ok: false, world, why, offers: []});
        if (!a || !b || from === to) return not('There is nobody there who could show you.');
        if (world.holders[from].place !== world.holders[to].place) return not('You would have to be in the same place.');
        if (downed(world, from) || downed(world, to)) return not('This is no time for a lesson.');
        const offer = Object.keys(PARTS).filter(p => a.parts[p] && !b.parts[p]);
        if (part === null) return {ok: true, world, offers: offer, minutes: 0, line: offer.length ? `${T} could show you a thing or two: ${offer.map(p => PARTS[p]).join(', ')}.` : `${T} knows nothing you don’t.`};
        if (!Object.hasOwn(PARTS, part ?? '')) return not('Nobody has heard of that.');
        if (b.parts[part]) return not('You know that one already.'); if (!a.parts[part]) return not(`${T} does not know that one either.`); if (!agreed) return not(`${T} would rather not, not today.`);
        if ((world.holders[to].quantities[BREATH] ?? 0) < 2) return not('You are too tired to take it in.');
        learnPart(b, part, `${called(world, from)} showed you`, world.clock);
        return {ok: true, world: save(rules, world, to, b, [{op: 'add', holder: to, quantity: BREATH, amount: -2, source: 'spell:study'}]), learned: [part], minutes: 30, line: `${T} takes your hands and puts them where they should be. ${cap(PARTS[part])}. You have it.`};
    }
    /** Wash at a vessel with water in it. What was on you goes into the water. */
    function wash(rules, world, who, at) {
        const me = world.holders[who], tub = world.holders[at]; if (!me || !tub || tub.place !== me.place || !(tub.quantities['stock:water'] >= 1)) return {ok: false, world, why: ['There is no water there to wash in.']};
        const mine = weigh(me), theirs = weigh(tub), ops = [];
        for (const name of ['residue:salt', 'residue:smoke']) { const n = me.quantities[name] ?? 0; if (!n) continue; ops.push({op: 'add', holder: who, quantity: name, amount: -n, source: 'spell:wash'}); const into = Math.floor(n * mine / theirs); if (!(name in tub.quantities)) ops.push({op: 'carry', holder: at, quantity: name}); if (into) ops.push({op: 'add', holder: at, quantity: name, amount: into, source: 'spell:wash'}); }
        return ops.length ? {ok: true, world: applyWorldOps(rules, world, ops, `spell:${who}`), minutes: 5, line: 'You scrub up to the elbows, and the water goes cloudy.'} : {ok: true, world, minutes: 5, line: 'Your hands were clean enough.'};
    }
    /** Somebody says yes to being worked on by another, for some days, or takes it back with 0. Tied spells ask again each time. */
    function agree(rules, world, {who, to, days: n = 1} = {}) {
        const h = world.holders[who]; if (h?.kind !== 'body' || typeof to !== 'string' || !Number.isSafeInteger(n) || n < 0) return {ok: false, world, why: ['Nobody has agreed to anything.']};
        const s = sliceOf(world, who) ?? {}, yes = {...(plain(s.yes) ? s.yes : {})}; if (n) yes[to] = world.clock + n * DAY; else delete yes[to];
        return {ok: true, world: applyWorldOps(rules, world, [{op: 'state', holder: who, pack: SPELLS, value: {...s, yes}}], `spell:${who}`)};
    }
    /** Go over a spell you saw somebody use. Each sitting finds one part you did not have; when there are none left, it is yours. */
    function breakDown(rules, world, who, w) {
        const mind = mindOf(world, who), e = mind?.seen.filter(x => w === undefined || x.w === w).at(-1);
        if (!e) return {ok: false, world, lines: ['You have not seen anybody do that.'], learned: [], minutes: 0};
        if ((world.holders[who].quantities[BREATH] ?? 0) < 4) return {ok: false, world, lines: ['You are too tired to think it through.'], learned: [], minutes: 0};
        const part = partsOf(e.steps).find(p => !mind.parts[p]), lines = [], learned = [];
        if (part) { learnPart(mind, part, `worked out from what ${called(world, e.by)} did`, world.clock); e.found.push(part); learned.push({part}); lines.push(laws.stuffs[part] ? `You go over it with empty hands. It was ${part} they were carrying.` : `You go over it again. There was something else in there: ${PARTS[part]}.`); }
        const rest = partsOf(e.steps).filter(p => !mind.parts[p]).length;
        if (!rest) { mind.works[e.w] ??= {steps: e.steps, tries: 0, good: 0, from: e.by}; lines.push(`That is all of it: ${say(e.steps)}`); } else lines.push('There is more to it than that.');
        return {ok: true, world: save(rules, world, who, mind, [{op: 'add', holder: who, quantity: BREATH, amount: -4, source: 'spell:study'}]), lines, learned, done: !rest, minutes: 60};
    }
    /** What is tied on a thing, as far as this person can read it. */
    function feel(world, who, id) {
        const mind = mindOf(world, who), h = world.holders[id]; if (!mind || !h) return [];
        const dim = steps => partsOf(steps).filter(p => !mind.parts[p]).length;
        const rows = rowsIn(h).map(r => ({id: r.id, by: r.by, text: r.by === who || !dim([{do: r.do, cue: r.cue, then: r.then}]) ? say([{do: r.do, cue: r.cue, each: r.each, then: r.then}], {it: called(world, id)}) : 'There is a spell tied here, and not all of it is anything you know.',
            left: r.left < 200 ? 'nearly run down' : r.left < 800 ? 'good for a while' : 'strong yet'}));
        const bars = world.laws.filter(f => f.scope === id && f.id.startsWith('bar.')).map(f => ({id: f.id, by: f.source, text: `Something is standing in the way here${f.source === who ? ', and it is yours' : ''}.`, left: f.until - world.clock < 3 * HOUR ? 'nearly run down' : 'good for a while'}));
        return [...rows, ...bars.filter((b, i) => i === 0 || b.by !== bars[i - 1].by)];
    }
    /** A spell earns a name by being tried, and by doing something no other named one does. */
    function name(rules, world, who, work, wanted) {
        const mind = mindOf(world, who), w = mind && workOf(mind, work); if (!w) return {ok: false, world, why: ['That one is not in the notebook.']};
        const saw = id => new Set(mind.log.filter(e => e.w === id && e.did).flatMap(e => e.saw));
        if (!w.name) {
            if (w.tries < 3) return {ok: false, world, why: [`Three good tries before it gets a name. That is ${w.tries}.`]};
            const mine = saw(w.id), twin = Object.entries(mind.works).find(([k, x]) => x.name && k !== w.id && mine.size && [...mine].every(l => saw(k).has(l)) && saw(k).size === mine.size);
            if (twin) return {ok: false, world, why: [`As far as you have seen, it does just what your ${twin[1].name} does.`]};
        }
        const pick = String(wanted ?? '').trim().slice(0, 60) || suggestName(w.steps);
        if (Object.entries(mind.works).some(([k, x]) => k !== w.id && x.name?.toLowerCase() === pick.toLowerCase())) return {ok: false, world, why: [`You already call something else "${pick}".`]};
        mind.works[w.id].name = pick; return {ok: true, world: save(rules, world, who, mind), name: pick};
    }
    /** Two pages side by side: what was the same, what was not, and what came of each. */
    function compare(world, who, a, b) {
        const mind = mindOf(world, who), [x, y] = [a, b].map(n => mind?.log.find(e => e.n === n)); if (!x || !y) return {ok: false, lines: ['You need two pages to compare.']};
        const S = e => mind.works[e.w]?.steps ?? [], sx = S(x).map(s => say([s])), sy = S(y).map(s => say([s])), lines = [], result = e => [...e.saw.slice(0, 2), ...(e.later ?? []).slice(-1).map(l => `Later: ${l}`)].join(' ');
        const words = x.w === y.w, thing = e => e.on.it?.called ?? 'nothing';
        lines.push(words ? 'The same words both times.' : `The words differ. First: ${sx.filter(s => !sy.includes(s)).join(' ') || 'nothing extra.'} Second: ${sy.filter(s => !sx.includes(s)).join(' ') || 'nothing extra.'}`);
        lines.push(x.on.it?.id === y.on.it?.id ? `The same thing both times: ${thing(x)}.` : `Different things: ${thing(x)}, then ${thing(y)}.`);
        lines.push(`First: ${result(x)}`, `Second: ${result(y)}`);
        const other = (x.on.other?.id ?? null) !== (y.on.other?.id ?? null), diffs = [!words && 'the words', x.on.it?.material !== y.on.it?.material && 'what it was made of', other && 'the second thing'].filter(Boolean);
        const same = signature([x.saw, x.later ?? []]) === signature([y.saw, y.later ?? []]);
        lines.push(same ? 'It came out the same.' : diffs.length === 1 ? `Only one thing was different, and it was ${diffs[0]}.` : diffs.length ? `More than one thing was different (${diffs.join(', ')}), so this proves less than it seems to.` : 'Nothing you wrote down was different. So it was something you did not write down.');
        return {ok: true, lines, diffs, same};
    }

    // ---------- weighing it up, for anybody with a plan to make ----------
    /** Ways this person could make `it` be `want` (a gauge word), as they see things: known spells first, then plain
     * ones they could put together. [{steps, work, it, other, breath, minutes, enough, sure, risk, mess, rests}] best first.
     * `risk` is who or what would suffer for it, `gain` how much of the way it gets in the hundred,
     * `mess` how many handfuls land on the caster, `rests` the pages it leans on. */
    function consider(world, who, {it, want, willing = [], most = 6} = {}) {
        const mind = downed(world, who) ? null : mindOf(world, who), g = GAUGES[want], h = world.holders[it]; const here = h?.kind === 'place' ? h.id : h?.place; if (!mind || !g || !h || here !== world.holders[who].place) return [];
        const less = g.cue[0] === '<=', s = g.stuff, eyes = glance(eyesOf(world), who), near = eyes.present(here).filter(id => id !== it && id !== who && (world.holders[id].kind === 'thing' || world.holders[id].properties.rooted) && ('temperature' in world.holders[id].quantities));
        const before = new Hands(eyes, laws, {by: who, bind: {it}, purse: {left: 0}}).level(s, it), tries = [], put = (steps, work, other) => tries.push({steps, work, it, other});
        for (const [k, w] of Object.entries(mind.works)) if (partsOf(w.steps).every(p => mind.parts[p]) && w.steps.some(x => less ? x.do === 'take' && x.what === s && x.from === 'it' : x.do === 'put' && x.into === 'it' && (!x.what || x.what === s)))
            for (const o of partsOf(w.steps).includes('other') ? near : [undefined]) put(w.steps, k, o);
        if (mind.parts[s]) { const stop = mind.parts.stop ? {stop: want} : {}, ends = [...(h.kind === 'place' ? [] : [['here']]), ['me'], ...(mind.parts.other ? near.map(o => ['other', o]) : [])];
            for (const [end, o] of ends) put(less ? [{do: 'take', what: s, from: 'it', ...stop}, {do: 'put', into: end}] : [{do: 'take', what: s, from: end}, {do: 'put', what: s, into: 'it', ...stop}], null, o); }
        const out = [];
        for (const t of tries.slice(0, 40)) {
            const q = quote(world, {by: who, steps: t.steps, it, other: t.other, willing}); if (!q.ok || !q.does) continue;
            const gap = Math.abs(before - g.stop), got = gap ? Math.min(100, Math.round(100 * (before - q.hands.level(s, it)) * (less ? 1 : -1) / gap)) : 0, gain = got > 0 ? got : q.hands.laid ? 50 : 0;
            if (gain <= 0) continue;
            const runs = mind.log.filter(e => e.w === q.work && e.on.it?.material === stuffName(h)), good = runs.filter(e => e.did && !e.harm).length;
            // What it would do besides: to the one casting, and to whatever is at the other end.
            const lands = id => q.hands.books.filter(b => b.id === id && b.units > 0).reduce((n, b) => n + b.units / laws.stuffs[b.stuff].ease, 0), mine = lands(who), spoils = near.find(id => { const p = world.holders[id].properties; return lands(id) >= 1 && (p.alive || p.perishable && !p.holds) || p.alive && q.hands.felt.has(id); }) ?? null;
            if (less && t.other && !q.hands.laid && !q.hands.books.some(b => b.id === t.other && b.units > 0)) continue; // it would never get there
            const mess = Math.round(mine * 10) / 10, tidy = !!world.holders[t.other]?.properties.holds, risk = spoils ?? (mine >= 2 ? who : null);
            out.push({...t, work: t.work ?? (mind.works[q.work] ? q.work : null), breath: q.breath, minutes: q.minutes, gain, tidy, enough: q.hands.fits({of: 'it', is: want}, {it}), sure: runs.length ? Math.floor(30 + 60 * good / runs.length) : t.work ? 45 : 30, risk, mess, hurts: q.hurts, rests: runs.map(e => e.n).slice(-2)});
        }
        const score = o => (o.enough ? 40 : 0) + o.gain / 2 + (o.tidy ? 6 : 0) + o.sure - o.breath * 2 - o.mess * 3 - o.hurts * 3 - (o.risk && o.risk !== who ? 20 : 0);
        return out.sort((a, b) => score(b) - score(a) || (signature([a.steps, a.other ?? '']) < signature([b.steps, b.other ?? '']) ? -1 : 1)).filter((o, i, all) => all.findIndex(x => signature([x.steps, x.other ?? '']) === signature([o.steps, o.other ?? ''])) === i).slice(0, most);
    }

    // ---------- the pack ----------
    const tied = h => { const s = h.state?.[SPELLS]?.standing; return s !== undefined && s !== null && (!Array.isArray(s) || s.length > 0); }, KIN = Object.keys(LEARNED_FROM);
    const hold = (view, id) => new Hands({clock: view.clock, holder: view.holder, properties: view.properties, has: view.has, amount: view.amount, state: view.state, placeOf: view.placeOf, present: view.present, lawFields: view.lawFields}, laws, {by: id, at: id, bind: {it: id}, purse: {left: 0}});
    const breathOf = s => { const b = s?.mind?.breath; return plain(b) ? {...b, max: Math.max(1, whole(b.max, laws.breath)), per: Math.max(0, whole(b.per, laws.rest)), at: whole(b.at)} : null; };
    const pack = {
        id: SPELLS, revision: 0,
        quantities: [QUANTITIES.energy, QUANTITIES.temperature, QUANTITIES.humidity, QUANTITIES.condition, QUANTITIES.vitality, QUANTITIES.stock, QUANTITIES.residue, ...Object.values(MATTER_QUANTITIES)],
        properties: [PROPERTIES.contained_by, PROPERTIES.material],
        reads: ['temperature'], writes: ['energy', 'humidity', 'film', 'condition', 'vitality', 'stock', 'residue', 'growth', 'heat', 'force'],
        publishes: [KINDS.worked, HANDLED, TUG, ENDED, STIRRED], hears: [...KIN],
        laws: [{
            id: 'stand', appliesTo: tied,
            horizon: (view, id) => { const s = view.state(id).standing, rows = Array.isArray(s) ? s.map(r => tidyRow(r, laws)) : [null]; // one that can't be read comes undone at the next minute
                return rows.every(Boolean) ? Math.max(1, Math.min(...rows.map(r => Math.min(r.due ?? Infinity, r.end ?? Infinity))) - view.clock) : 1; },
            decide: (view, id) => { const hands = hold(view, id); return hands.tend(id) ? hands.ops(true) : []; },
        }, {
            id: 'rest', appliesTo: h => { const b = breathOf(h.state?.[SPELLS]); return !!b && !b.native && (h.quantities[BREATH] ?? b.max) < b.max; },
            horizon: (view, id) => Math.max(1, breathOf(view.state(id)).at - view.clock),
            decide: (view, id) => { const s = view.state(id), b = breathOf(s), have = view.amount(id, BREATH); if (view.clock < b.at) return [];
                return [{op: 'add', holder: id, quantity: BREATH, amount: Math.min(b.per, b.max - have), source: `${SPELLS}:rest`}, {op: 'state', holder: id, value: {...s, mind: {...s.mind, breath: {...b, at: view.clock + HOUR}}}}]; },
        }],
        reactors: [{
            id: 'stir', on: [HANDLED, KINDS.noise_made, 'arrived'], appliesTo: tied,
            react: (view, id, {kind, detail, by}) => {
                const hands = hold(view, id), sound = kind === HANDLED ? detail?.sound : kind === KINDS.noise_made ? `the sound of something that ${detail?.how ?? 'moved'}` : null;
                return hands.stir(id, {type: kind === HANDLED ? 'touched' : kind === 'arrived' ? 'comes' : 'noise', holder: detail?.holder ?? by, by, sound: sound && {at: view.clock, what: sound, by: kind === HANDLED ? by : null}}) ? hands.ops(true) : [];
            },
        }, {
            // Anybody with a notebook who is in the room when it happens gets an inkling of it. Twice is enough.
            id: 'witness', on: [KINDS.worked, HANDLED, ...KIN], appliesTo: h => plain(h.state?.[SPELLS]?.mind),
            react: (view, id, {kind, detail, by}) => {
                const s = view.state(id), m = s.mind; if (kind === HANDLED && !detail?.sound) return [];
                for (const k of ['seen']) if (!Array.isArray(m[k])) m[k] = []; for (const k of ['parts', 'inkling', 'works']) if (!plain(m[k])) m[k] = {};
                if (kind === KINDS.worked) { if (by === id || m.works?.[detail.w] || m.seen?.at(-1)?.w === detail.w) return []; m.seen = [...(m.seen ?? []).filter(x => x.w !== detail.w), {w: detail.w, steps: detail.steps, by, at: view.clock, found: []}].slice(-FRESH); }
                else { const part = kind === HANDLED ? 'sound' : LEARNED_FROM[kind]; if (m.parts?.[part]) return []; m.inkling = {...m.inkling, [part]: (m.inkling?.[part] ?? 0) + 1}; if (m.inkling[part] >= 2) { delete m.inkling[part]; m.parts = {...m.parts, [part]: {how: 'saw it happen, more than once', at: view.clock}}; } }
                return [{op: 'state', holder: id, value: s}];
            },
        }],
    };
    return Object.freeze({pack, laws, never: NEVER, parts: PARTS, compose: x => compose(x, laws), say, hints: HINTS, begin, cast, quote, readBack, observe, look, learn, teach, ask, wash, agree, isDown: downed, breakDown, feel, name, compare, consider, mindOf,
        notebook: raw => normalizeMind(raw, laws), known: (world, who) => { const m = mindOf(world, who); return m ? Object.keys(PARTS).filter(p => m.parts[p]) : []; }, called, namesFor, placeSay});
}
