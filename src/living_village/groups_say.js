// How a group is told. Each kind has its own way in, its own word for joining and leaving, and its own ends, because each
// works differently: with the names taken off, a page of debts cannot be read as a bread box. Every sentence here is read off
// a stored event, in the shapes people.js gives: why(x, id), overheard(x, place), chronicle(x, from, to).
import {DAY, PACKS} from './vocabulary.js';
import {cap, dayOf, list, num, ordinal, poss, tongue} from './word.js';
import {nameOf, theirs as theirs_, words} from './groups_names.js';

const G = PACKS.groups, REC = 'v.groups', TOLD = 'v.groups.told', uniq = xs => [...new Set(xs)];
const worldOf = x => x.world ?? x;
export function groupsOf(x) { const w = worldOf(x), get = id => w.holders[id]?.state?.[G]; return {w, S: get(REC) ?? null, B: get(TOLD) ?? {list: [], talk: []}, now: w.clock}; }
/** Names, pronouns and this place's own words for its things. */
function speaker(S) {
    const they = id => S.who[id]?.they ?? ['they', 'them', 'their'], {W, amount} = tongue(S.nouns), many = id => ['they', 'you'].includes(they(id)[0]);
    const L = {S, W, amount, N: id => nameOf(S, id), P: (id, k) => they(id)[k], many, was: id => many(id) ? 'were' : 'was', has: id => many(id) ? 'have' : 'has', of: id => theirs_(S, id), at: id => S.places[S.houses[S.who[id]?.h ?? id]?.at] ?? theirs_(S, id),
        house: h => S.houses[h]?.player ? 'you' : S.houses[h]?.name ?? h, place: p => S.places[p] ?? p, some: g => W.goods[g]?.[2] ?? g, one: W.goods.bread[0], a: `${/^[aeiou]/.test(W.goods.bread[0]) ? 'an' : 'a'} ${W.goods.bread[0]}`, loaves: W.goods.bread[1], bread: W.goods.bread[2], self: id => ({he: 'himself', she: 'herself', you: 'yourself'})[they(id)[0]] ?? 'themself'};
    L.went = {late: `${W.cart} had not come`, poor: W.say.poor, stalled: W.say.stalled}; L.over = {late: `${W.cart} came in`, poor: `the worst of that was over`, stalled: 'it was mended'};
    return L;
}
/** The same L for one person or several at once, so 'he had' and 'they had' come out right. */
const both = (L, ps) => ps.length > 1 ? {...L, P: (id, k) => ps.includes(id) ? ['they', 'them', 'their'][k] : L.P(id, k), was: id => ps.includes(id) ? 'were' : L.was(id), many: id => ps.includes(id) || L.many(id)} : L;
/** People with one reason are told in one breath: line(names, words, people). */
function together(L, rows, say, line) {
    const by = new Map(), bare = {...L, P: () => '', was: () => '', many: () => false}; for (const r of rows) { const k = say(bare, r.by, r); by.set(k, [...(by.get(k) ?? []), r]); }
    return [...by.values()].map(rs => { const ps = uniq(rs.map(r => r.by)), M = both(L, ps); return line(list(ps.map(L.N)), say(M, ps[0], rs[0]), ps, M); });
}
const EVERY = n => n === 1 ? 'every day' : n === 2 ? 'every other day' : `every ${ordinal(n)} day`;
const hourWords = (m, S) => { const n = S?.day_?.noon?.[0] ?? 725; return Math.abs(m - n) < 45 ? n > 1000 ? 'at dusk' : 'at noon' : m < 700 ? 'in the morning' : m < 1050 ? 'in the afternoon' : m < 1215 ? 'in the evening' : 'after dark'; };
const lasted = d => d < 4 ? 'a few days' : d < 11 ? 'about a week' : d < 25 ? `${num(Math.floor((d + 3) / 7))} weeks` : `${words(d)} days`;

// ---- reasons, as the person would admit them ----

const SORE = {kept: 'what was never given back', refused: 'being turned away', dear: 'the price', away: 'the empty shelf', broke: 'a promise', leaned: 'the coin', stole: 'what went missing', raided: 'that night', short: 'the scale', undercut: 'the bread at the well', slander: 'the story'};
/** Why somebody is in it. `t` is the strongest thing on their own scale: [what, how much, who]. */
function because(L, p, t, kd, {x = null, own = null} = {}) {
    if (!t) return p === 'player' ? 'for reasons of your own' : 'without saying why';
    const [k, , who] = t, him = L.P(p, 1), his = L.P(p, 2);
    if (k === 'tie') return who === x ? own ? `over ${SORE[own] ?? 'an old quarrel'}` : `having never liked ${L.N(who)}` : `for ${L.of(who)} sake`;
    if (k === 'food') return {oven: 'with nothing at home to bake', turns: 'with an empty larder', take: 'hungry', claim: `wanting ${his} own ${L.bread} back`}[kd] ?? `needing the ${L.bread}`;
    if (k === 'coin') return {bargain: 'to save the coin', levy: 'for the coin'}[kd] ?? 'to keep some coin';
    if (k === 'stand') return {watch: 'because somebody had to', shun: 'because the others had', claim: 'because it would look worse not to', tab: `not wanting ${his} name left on it`, turns: `having had ${his} day already`}[kd] ?? 'so as not to be the one who did not';
    if (k === 'dream') return {pot: `against the day it would be ${him} asking`, tab: `because ${L.P(p, 0)} ${L.was(p)} owed`, turns: `for the day it would be ${his} place`, watch: `to get some sleep in ${his} own house`, omen: 'because it had worked before', supper: 'for the company', bargain: 'thinking it might work', claim: 'on principle'}[kd] ?? 'for the company';
    return {stock: 'with a trade to keep going', pride: 'to see it done properly', effort: 'having nothing better to do', owe: 'to be square with everybody'}[k] ?? 'for reasons of their own';
}
/** Why not, or why no longer. */
function against(L, p, t, kd, {over = null, low = 1, days = 0, x = null, no = 0} = {}) {
    const he = L.P(p, 0), his = L.P(p, 2), are = L.was(p), k = t?.[0], who = t?.[2];
    if (over === 'levy') return k === 'coin' ? `it was ${his} door, and ${he} had thought they were friends` : `${he} had not sat up nights to send anybody a bill`;
    if (over === 'lean') return `${he} would not frighten a neighbor for coin`;
    if (over === 'dun') return `${he} had borrowed ${L.bread}, not sold ${his} back`;
    if (k === 'tie') return kd === 'shun' || kd === 'bargain' ? who === x ? `${he} would not do that to ${L.N(who)}` : `${he} would not stand in a row with ${L.N(who)}` : {watch: `${he} would not lose a night’s sleep over ${L.N(who)}`, omen: `${he} would not do it alongside ${L.N(who)}`, take: `it was ${L.N(who)}`, claim: `${he} did not mind ${L.N(who)} losing it`, turns: `${he} would not lift a hand for ${L.N(who)}`, tab: `${he} would not have ${his} name under ${L.of(who)}`, oven: `${he} would not eat with ${L.N(who)}`}[kd] ?? `${he} would not share with ${L.N(who)}`;
    if (k === 'wrong') return days >= 25 ? `${he} had ${L.bread} at home again, and it looked different from there` : `${he} would not take from a neighbor`;
    if (k === 'fear') return kd === 'watch' && !no ? 'it was cold in a doorway, and nothing had happened for a while' : 'somebody was going to get hurt';
    if (k === 'owe') return `${he} did not want to owe anyone`;
    if (k === 'food') return {oven: `${he} had none to put in the fire`, omen: `${he} had no ${L.one} to give to a feeling`, tab: `${he} had nothing to lend`}[kd] ?? `${he} could not spare the ${L.one}`;
    if (k === 'coin' || k === 'stock') return {bargain: `${he} would sooner pay than argue`}[kd] ?? (k === 'coin' ? `${he} could not spare the coin` : 'the shop needed it more');
    if (no) return {turns: `${he} had ${his} own work`, omen: `${L.W.cart} came when it came`, watch: `${he} slept well enough`, shun: `${he} had nothing against ${x ? L.N(x) : 'anybody'} worth the walk`, bargain: `${he} would sooner pay than argue`}[kd] ?? `${he} had enough to do`;
    return {pot: low ? `${he} had enough to do` : 'nobody was going hungry any more', tab: `${he} ${are} square with everybody`, turns: `${he} had had ${his} day and it was other people’s now`, oven: `there was ${L.bread} at home`, watch: `${he} ${are} tired, and nothing had happened`, shun: `${he} had forgotten how to be that angry, and it was the long way round`, claim: `it was not ${his} ${L.bread}`, bargain: `${he} wanted ${L.bread} more than ${he} wanted to be right`, take: `${he} had had enough of it`, omen: `it was only ${L.a}, and ${L.W.cart} came when it came`}[kd];
}

// ---- the kinds ----

const HABIT = {gave: 'pot', fed: 'pot', lent: 'tab', helped: 'turns', pooled: 'oven'};
const theyHad = (L, rows, kd = null) => {
    const by = new Map(); for (const r of rows) { const k = [r.k, r.by, r.to].join(), o = by.get(k); by.set(k, {...r, times: (o?.times ?? 0) + 1, n: (o?.n ?? 0) + (r.n ?? 0)}); }
    let sub = null; const twice = n => n > 1 ? n === 2 ? ' twice' : ` ${num(n)} times` : '';
    const did = e_ => HABIT[e_.k] === kd, all = [...by.values()], mine = kd ? all.filter(did) : all;
    return list((mine.length > 1 ? mine : all).sort((a, b) => b.times - a.times || a.at - b.at).slice(0, 3).map(r => {
        const a = L.N(r.by), b = r.to ? L.N(r.to) : 'somebody', w = {gave: `given ${b} ${L.some(r.g ?? 'bread')}${twice(r.times)}`, fed: `given ${b} ${L.some(r.g ?? 'bread')}${twice(r.times)}`, lent: `lent ${b} ${r.n && r.g ? L.amount(r.g, r.n) : L.bread}`, helped: `done ${r.times > 1 ? `${num(r.times)} days’` : 'a day’s'} work for ${b}`, pooled: `baked with ${b}${twice(r.times)}`, sat: `sat up at ${L.S.houses[r.to]?.members.includes(r.by) ? `${L.P(r.by, 2)} own` : L.of(r.to)} door${twice(r.times)}`, warned: `gone to warn ${b}`, stood: `stood in ${L.of(r.to)} doorway`}[r.k];
        const line = `${sub === a ? '' : `${a} `}had ${w}`; sub = a; return line; }));
};
const came = (L, e, line) => list(together(L, e.ps.filter(p => p !== e.first).map(by => ({by})), (M, p) => because(M, p, e.whys[p], e.kd, {x: e.x, own: e.own?.[p]}), line));
const when = (L, e) => `${EVERY(e.meet.every)} ${hourWords(e.meet.mod, L.S)}`;
// How long it went on, said the way each kind would be remembered.
const over = (n, e) => { const t = lasted(e.days), N = cap(n); return {pot: `${N} had lasted ${t}`, tab: `${N} had been kept for ${t}`, turns: `${N} had gone round for ${t}`, oven: `${N} had been lit for ${t}`, watch: `${N} had been kept up for ${t}`, claim: `${N} had taken them ${t}`, shun: `${N} had held for ${t}`, bargain: `${N} had stood out for ${t}`, take: `${N} had been at it for ${t}`, omen: `${N} had been believed for ${t}`}[e.kd] ?? `${N} had lasted ${t}`; };

/** One row a kind. `open` tells how it began; `join`, `no`, `out` are its words for coming in, saying no and going; `lead` who they turn to. */
const TALE = {
    pot: {
        open: (L, e, F, n) => `${theyHad(L, e.rows, e.kd)}. ${F} put a box down at ${L.place(e.meet.place)} and said that was the end of asking: ${when(L, e)}, whoever has ${L.a} to spare puts it in, and whoever has not takes one out. ${cap(came(L, e, (who, w) => `${who} came to it ${w}`))}. ${cap(L.N(e.by))} called it ${n}, for ${e.name.why}.`,
        join: (who, w) => `${who} started coming to the box, ${w}`, no: (who, w) => `${who} would not come to the box: ${w}`, out: (who, w) => `${who} stopped coming to the box: ${w}`,
        lead: (L, e) => `It was always ${L.N(e.by)} who handed the ${L.bread} out, and after a while they asked ${L.P(e.by, 1)} and not the box.`,
        end: {fed: (n, e, L) => `Then came a week when nobody took anything out, and another. ${over(n, e)} and done what it was for.`, empty: (n, e, L) => `${e.again ? 'The box was empty again' : 'Three times running they lifted the lid and there was nothing under it'}, and nobody had anything to put there. ${over(n, e)}.`, bare: (n, e, L) => `There was not the ${L.bread} for suppers, so they ate at home. ${over(n, e)}.`}},
    tab: {
        open: (L, e, F, n) => `${theyHad(L, e.rows, e.kd)}, and none of it was written anywhere. ${F} wrote it down. ${cap(L.P(e.first, 0))} said lending was only lending if everybody could read it, and that the page would be at ${L.place(e.meet.place)} ${when(L, e)}. ${cap(came(L, e, (who, w) => `${who} let ${who.includes(' and ') ? 'their names' : 'the name'} go down ${w}`))}. They called it ${n}, from ${e.name.why}.`,
        join: (who, w) => `${who} asked to be put on the page, ${w}`, no: (who, w) => `${who} would not be written down: ${w}`, out: (who, w) => `${who} had the name struck off: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} kept the page, so it was ${L.N(e.by)} who knew what everybody owed, and that turned out to be a kind of rank.`,
        end: {clean: (n, e) => `One day there was nothing left on it to read out. ${over(n, e)}, and everybody was square.`, blank: (n, e) => `Nobody ever did write anything on it. ${over(n, e)}.`, nolender: (n, e) => `Everybody on it wanted to borrow and nobody had anything to lend. ${over(n, e)}.`}},
    turns: {
        open: (L, e, F, n) => `${theyHad(L, e.rows, e.kd)}. ${F} said that if they were all doing one another’s work anyway, they might as well do one place at a time, all of them, and move on to the next. ${cap(came(L, e, (who, w) => `${who} gave a day ${w}`))}. Whoever had least at home would go first. ${cap(L.N(e.by))} said to call it ${n}, after ${e.name.why}.`,
        join: (who, w) => `${who} put in for a day, ${w}`, no: (who, w) => `${who} kept ${who.includes(' and ') ? 'their days' : 'the day'} to ${who.includes(' and ') ? 'themselves' : 'work at home'}: ${w}`, out: (who, w) => `${who} gave no more days: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} was the one who said whose day it was, and nobody had thought of asking anyone else.`,
        end: {nocame: (n, e) => `Two days running nobody turned up, and nobody was told theirs after that. ${over(n, e)}.`, taught: (n, e) => `After that there was not much they needed each other for. ${over(n, e)}.`}},
    oven: {
        open: (L, e, F, n) => `${theyHad(L, e.rows, e.kd)}. ${F} said it was foolish to heat every ${L.W.oven} in the place. One fire, at ${L.place(e.meet.place)}, ${when(L, e)}: bring ${L.some('flour')}, or what it costs, and take ${L.bread} home. ${cap(came(L, e, (who, w) => `${who} turned up at the door ${w}`))}. ${cap(L.N(e.by))} named it ${n}, ${e.name.why}.`,
        join: (who, w) => `${who} began bringing ${who.includes(' and ') ? 'theirs' : 'something'} to the fire, ${w}`, no: (who, w) => `${who} went on baking at home: ${w}`, out: (who, w) => `${who} stopped bringing anything to the fire: ${w}`,
        lead: (L, e) => `It was ${L.of(e.by)} fire, and by then it was ${L.of(e.by)} say.`,
        end: {cold: (n, e, L) => `Three times there was nothing to bake, and the ${L.W.oven} stayed cold. ${over(n, e)}.`, fed: (n, e, L) => `People had their own ${L.bread} by then and the queue at the door was gone. ${over(n, e)}.`, bare: (n, e, L) => `There was not enough left over to sit down to. ${over(n, e)}.`}},
    watch: {
        open: (L, e, F, n) => { const f = new Map(); for (const r of e.fears ?? []) if (r.n) { const k = `${r.h} ${r.g}`, o = f.get(k); f.set(k, {...r, n: r.n + (o?.n ?? 0), times: 1 + (o?.times ?? 0)}); } const gone = list([...f.values()].slice(0, 3).map(r => `${L.amount(r.g ?? 'bread', r.n)} from ${L.of(r.h)}${r.times > 1 ? `, over ${num(r.times)} nights` : ''}`)); return `${gone ? `First things went in the night: ${gone}` : `There was talk of somebody coming in the night`}. ${theyHad(L, e.rows)}. ${F} said nobody could do that every night, but ${num(e.ps.length)} of them could do it one night each. ${cap(came(L, e, (who, w) => `${who} took a night ${w}`))}. ${cap(L.N(e.by))} called it ${n}, for ${e.name.why}.`; },
        join: (who, w) => `${who} took a night as well, ${w}`, no: (who, w) => `${who} would not take a night: ${w}`, out: (who, w) => `${who} gave the nights up: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} ${e.coin ? 'brought in the coin' : 'had sat the most nights'}, and now it was ${L.N(e.by)} who said who sat next.`,
        end: {calm: (n, e) => `One night nobody sat up, and nothing happened, and nobody mentioned it. ${over(n, e)}.`}},
    claim: {
        open: (L, e, F, n) => { const c = e.c0; return `${cap(L.N(c.for))} knew exactly who had been through ${L.P(c.for, 2)} door. It was ${L.N(c.x)}, and it was ${L.amount(c.good, c.n)}. ${F} said they should all walk round there, in the light, and ask for it back. ${cap(came(L, e, (who, w) => `${who} said yes to going, ${w}`))}. ${cap(L.N(e.by))} called it ${n}: ${e.name.why}.`; },
        join: (who, w) => `${who} walked round with them, ${w}`, no: (who, w) => `${who} stayed out of it: ${w}`, out: (who, w) => `${who} let it drop: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} did the talking.`,
        end: {gone: (n, e, L) => `There is no asking twice for ${L.bread} that has been eaten. ${over(n, e)}.`, back: (n, e) => `It was all they had come for. ${over(n, e)}.`, refused: (n, e, L) => `After the third time they stopped going round, and ${L.N(e.x)} never did give it back. ${over(n, e)}.`}},
    shun: {
        open: (L, e, F, n) => { const X = L.N(e.x), r = e.rows, no = uniq(r.filter(q => q.k === 'refused').flatMap(q => q.ps).filter(p => p !== e.x)).slice(0, 3), a = [no.length && `had said no ${list(no.map(p => `to ${L.N(p)}`))}, with food in the house`, r.some(q => q.k === 'kept') && 'had been asked to give back what was taken, by all of them at once, and had kept it', r.some(q => q.k === 'away') && `had sent the whole shelf off to ${L.W.out}`, r.some(q => q.k === 'broke') && 'had let a promise go by', r.some(q => q.k === 'leaned') && 'had taken coin for leaving a door alone', r.some(q => q.k === 'raided') && 'had walked in on a neighbor', r.some(q => q.k === 'stole') && 'had been in a neighbor’s larder', r.some(q => q.k === 'short') && 'gave short weight, people said', r.some(q => q.k === 'dear') && 'had put the price up'].filter(Boolean).slice(0, 3); return `${X} ${list(a) || 'had done enough'}. ${F} went through it from the beginning and said they could all just stop going there. ${cap(came(L, e, (who, w) => `${who} agreed ${w}`))}. ${cap(L.N(e.by))} called it ${n}, after ${e.name.why}.`; },
        join: (who, w) => `${who} stopped going there too, ${w}`, no: (who, w) => `${who} went on going there: ${w}`, out: (who, w) => `${who} went back: ${w}`,
        lead: (L, e) => `When they wondered whether it had gone on long enough, it was ${L.N(e.by)} they looked at.`,
        end: {amends: (n, e) => `There was nothing left to be angry about. ${over(n, e)}.`}},
    bargain: {
        open: (L, e, F, n) => { const c = e.c0; return `${cap(L.some(c.good))} went up to ${c.was} coins at ${L.of(c.x)}. ${F} said nobody had to pay it: ${c.to_} coins, or ${L.N(c.x)} could keep it and eat it. ${cap(came(L, e, (who, w) => `${who} stopped buying ${w}`))}. ${cap(L.N(e.by))} called it ${n}, ${e.name.why}.`; },
        join: (who, w) => `${who} stopped buying too, ${w}`, no: (who, w) => `${who} paid the price: ${w}`, out: (who, w) => `${who} gave in: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} did the arithmetic for all of them.`,
        end: {won: (n, e) => `They had got what they asked for. ${over(n, e)}.`, lost: (n, e, L) => `They asked four times and ${L.N(e.x)} never moved. ${over(n, e)}.`}},
    take: {
        open: (L, e, F, n) => { const r = e.rows.findLast(q => q.k === 'raided') ?? {}, ps = uniq([r.by, ...(r.ps ?? [])]).filter(Boolean); return `It had worked once. ${cap(list(ps.map(L.N)))} had walked in on ${L.N(r.to)} together${r.n ? ` and come out with ${L.amount(r.g, r.n)}` : ''}. ${F} said: again.${e.night ? ` ${F} is the night watch.` : ''} ${cap(came(L, e, (who, w) => `${who} said yes, ${w}`))}. ${cap(L.N(e.by))} called it ${n}, after ${e.name.why}.`; },
        join: (who, w) => `${who} wanted to come next time, ${w}`, no: (who, w) => `${who} would have nothing to do with it: ${w}`, out: (who, w) => `${who} wanted no more of it: ${w}`,
        lead: (L, e) => `${cap(L.N(e.by))} picked the doors.`,
        end: {fed: (n, e, L) => `Nobody was hungry enough for that any more. ${over(n, e)}.`, dry: (n, e) => `They ran out of doors worth going to, and nobody liked to be the one to say so. ${over(n, e)}.`}},
    omen: {
        open: (L, e, F, n) => `${cap(e.rows.slice(-2).map((r, i) => `${i ? 'later on ' : ''}${L.went[r.k]}, ${L.N(r.sign.by)} gave ${L.N(r.sign.to)} ${L.bread}, and within days ${L.over[r.k]}`).join('; '))}. ${F} had counted the days both times, and said it out loud: when things go wrong, somebody should give ${L.a} away. ${cap(came(L, e, (who, w) => `${who} believed it ${w}`))}. ${cap(L.N(e.by))} called it ${n}, for ${e.name.why}.`,
        join: (who, w) => `${who} came round to it, ${w}`, no: (who, w) => `${who} did not believe a word of it: ${w}`, out: (who, w) => `${who} stopped believing it: ${w}`,
        lead: (L, e) => `If you wanted to know whether it was time, you asked ${L.N(e.by)}.`,
        end: {}},
};
const LAPSED = {watch: (L, e) => e.coin ? 'By then nobody was sitting up any more. They had not stopped asking for the coin.' : '', take: () => ''};

// ---- one event, one or two sentences ----

const WORK = L => ({carve: `make a ${L.W.goods.stool[0]}`, fell: `bring in ${L.some('wood')}`, reap: `bring in ${L.some('grain')}`});
function eventLine(L, e, sub) {
    const n = e.name?.words, T = TALE[e.kd] ?? TALE.pot, by = e.by ? sub ?? L.N(e.by) : null, he = e.by ? L.P(e.by, 0) : '', x = e.x ? L.N(e.x) : null, all = [e, ...(e.also ?? [])], work = e.work && (WORK(L)[e.work] ?? `do ${e.work}`);
    switch (e.k) {
    case 'named': { const F = cap(L.N(e.first)); return e.again ? `${{pot: `The box came out again at ${L.place(e.meet.place)}`, tab: 'The page came out again', turns: 'They went back to doing one another’s days', oven: `The one ${L.W.oven} was lit again`, watch: 'They went back to taking nights', shun: `They stopped going to ${x} again`, bargain: `${cap(L.some(e.c0?.good ?? 'bread'))} was ${e.c0?.was} coins, and they stopped paying it again`, claim: `They went round to ask for it back again, to ${x} this time`, take: 'They went looking for doors again', omen: 'They took it up again'}[e.kd]}: ${list(e.ps.map(L.N))}, because ${F === cap(L.N(e.ps[0])) ? L.P(e.first, 0) : L.N(e.first)} said to. This time it was ${n}.` : `${cap(T.open(L, e, F, n))}`; }
    case 'went on': return `${cap(list(e.ps.map(L.N)))} kept on with what ${e.was} had been before ${({levy: 'the coin', lean: 'the coin', take: 'the talk of taking', dun: 'the days of work'})[e.over] ?? 'it changed'}, and called it ${n}.`;
    case 'declined': return `${cap(together(L, all, (M, p, r) => against(M, p, r.why, e.kd, {no: 1, x: r.x}), T.no).join('; '))}.`;
    case 'joined': return `${cap(together(L, all, (M, p, r) => because(M, p, r.why, e.kd, {x: r.x, own: r.own}), T.join).join('; '))}.`;
    case 'left': if (e.why.k === 'away') return `${cap(list(all.map(r => L.N(r.by))))} had stopped turning up.`; if (e.why.k === 'bought') return ''; if (e.why.k === 'own') return `${cap(L.N(e.by))} left.`;
        return `${cap(together(L, all, (M, p, r) => against(M, p, r.why.con, e.kd, {over: r.why.over, low: r.low, days: r.why.days, x: r.on}), T.out).join('; '))}.`;
    case 'cameto': return `${cap(L.N(e.by))} went on about it for a week, but there were never enough of them.`;
    case 'lead': return e.was && e.was !== e.by ? `It was ${L.N(e.by)} they looked at now when something had to be settled, and not ${L.N(e.was)}.` : T.lead(L, e);
    case 'turned': return e.why[0] === 'coin' ? `${cap(L.N(e.by))} had come in ${because(L, e.by, e.was, e.kd)}. By now it was for the coin.` : `${cap(L.N(e.by))} had come in ${because(L, e.by, e.was, e.kd)}. By now it was for the company.`;
    case 'both': return `${cap(list(e.ps.map(L.N)))} ${e.ps.length > 1 ? 'were' : L.was(e.ps[0])} also in ${e.n.words}, which was about the same door from the other side. ${e.ps.length > 1 ? 'They' : cap(L.P(e.ps[0], 0))} did not mention it.`;
    case 'one of them': return `${cap(list(e.ps.map(L.N)))} had been there with ${x} the night it was taken, and did not say so.`;
    // the box
    case 'shared': return e.first ? `The first time ${e.puts.length ? list(e.puts.map(([p, g, m]) => `${L.N(p)} put in ${L.amount(g, m)}`)) : 'nobody had anything to put in'}${e.took.length ? `, and ${list(e.took.map(([p, m, b]) => `${L.N(p)} went home with ${L.amount(b ?? 'bread', m)}`))}` : ''}.` : '';
    case 'dipped': return `That night ${by} took ${L.amount('bread', e.n)} out of the box ${he} ${L.was(e.by)} minding.`;
    case 'found out': return `When they opened the box it was ${L.amount(e.good, e.n)} short, and ${L.N(e.by)} had been minding it. After that they counted it out loud before anybody took anything.`;
    case 'robbed': return `${cap(by)} took ${L.amount(e.good, e.n)} out of the box${e.seen?.length ? ` in front of ${list(e.seen.map(L.N))}` : ''}.`;
    case 'gave box': return `${cap(by)} put ${L.amount(e.good, e.n)} in the box.`;
    case 'supper': return e.kd === 'oven' ? e.times === 1 ? `${cap(list(e.ps.map(L.N)))} stayed by the fire at ${L.place(e.place)} that day and ate what came out of it.` : `They had stayed to eat ${num(e.times)} times by then.` : e.times === 1 ? `Nobody was short and the box was not empty, so ${list(e.ps.map(L.N))} sat down at ${L.place(e.place)} and finished it.` : `It was their ${ordinal(e.times)} supper.`;
    // the page
    case 'page': { const o = Object.entries(e.owed).sort((a, b) => b[1] - a[1])[0]; return e.first && e.out.length ? `The first line on it was ${L.amount('bread', e.out[0][2])}, ${L.N(e.out[0][0])} to ${L.N(e.out[0][1])}.` : e.back.length ? `${cap(list(e.back.map(([p, y, m]) => `${L.N(p)} paid ${L.N(y)} back ${L.amount('bread', m)}`)))} and it was crossed out.` : o && o[1] >= 4 ? `${cap(L.N(o[0]))} had ${L.amount('bread', o[1])} against ${L.P(o[0], 2)} name by then.` : ''; }
    case 'worked off': return `${cap(L.N(e.by))} did a day’s work for ${L.N(e.to)}, and ${L.amount('bread', e.n)} came off the page${e.left ? `, with ${num(e.left)} still on it` : ''}.`;
    case 'left owing': return `${cap(L.N(e.by))} went with ${L.amount('bread', e.n)} still against ${L.P(e.by, 2)} name, and they had been ${L.of(e.to)}.`;
    // the days
    case 'day': return e.first ? `The first day went to ${L.N(e.to)}, who had least, and ${list(e.ps.map(L.N))} turned up for it.` : `On ${L.of(e.to)} day it was ${list(e.ps.map(L.N))}.`;
    case 'nobody came': return `${cap(L.of(e.to))} day came and nobody else did.`;
    case 'round': return e.n === 1 ? 'Everybody had had a day by then, and they started again from the top.' : `That was ${num(e.n)} times round.`;
    case 'taught': return `${cap(L.N(e.to))} had been watching ${L.N(e.by)} at it, and could ${work} by the end of it.`;
    // the fire
    case 'baked': return `The first ${L.loaves} out of ${L.of(e.by)} ${L.W.oven} were for ${list(e.took.map(([p, m, w]) => `${L.N(p)}, who paid ${w === 'coin' ? 'in coin' : `in ${L.some(w)}`}`))}.`;
    // the nights
    case 'sat': return e.n === 1 ? `${cap(by)} took the first night, at ${L.S.houses[e.to]?.members.includes(e.by) ? `${L.P(e.by, 2)} own` : L.of(e.to)} door.` : e.n >= 12 ? `That made ${words(e.n)} nights somebody had sat up.` : '';
    case 'paid': return e.hard ? `${cap(L.N(e.to))} went to see ${L.N(e.by)}, who paid ${e.n < e.asked ? `${L.amount('coin', e.n)}, which was all there was,` : `the ${L.amount('coin', e.n)}`} to be left alone.` : `${cap(L.N(e.by))} paid ${L.N(e.to)} ${L.amount('coin', e.n)}${e.why?.[0] === 'fear' ? ', because the nights had got long again' : e.why?.[0] === 'tie' ? ', as a kindness more than anything' : ''}.`;
    case 'unpaid': return `${cap(L.N(e.by))} would not give ${L.N(e.to)} ${L.amount('coin', e.n)}${e.hard ? ', whatever happened to the door' : ''}: ${e.why?.[0] === 'coin' ? `${he} could not spare it` : `${he} said a neighbor’s sleep had never cost anything before`}.`;
    case 'split coin': return '';
    // going round, and holding out
    case 'given back': return `${cap(list(uniq([e.x, ...e.with]).filter(p => p !== e.by).map(L.N)))} went to ${L.at(e.by)}. ${cap(L.N(e.by))} gave ${e.n < e.asked ? `back ${L.amount(e.good, e.n)}, which was what was left` : `all of it back, ${L.amount(e.good, e.n)}`}${{fear: ', with that many of them on the step', stand: ', with everybody looking', tie: `, and said it was for ${e.why?.[2] ? L.of(e.why[2]) : 'their'} sake`}[e.why?.[0]] ?? ''}.`;
    case 'not given': return e.bare ? `${cap(L.N(e.by))} would have given it back, and there was none left to give.` : e.times === 1 ? `${cap(L.N(e.x))} asked and ${L.N(e.by)} said no, to all of their faces${e.why?.[0] === 'food' ? `: it was eaten or it was going to be` : ''}.` : `They went again, and got the same answer.`;
    case 'came down': return `${e.times > 1 ? `The ${ordinal(e.times)} time ${L.N(e.x)} asked, ` : ''}${cap(L.N(e.by))} put it down from ${e.was} coins to ${e.n}.`;
    case 'held': return e.times === 1 ? `${cap(L.N(e.by))} said ${e.n} coins was what it cost.` : `${cap(L.N(e.by))} said it again: ${e.n} coins.`;
    // what they turn into
    case 'custom': { const door = e.x ? L.house(e.x) : null, yes = e.yes.filter(p => p !== e.by), no = e.no.length ? ` ${cap(list(e.no.map(L.N)))} spoke against it.` : '', did = {supper: () => e.kd === 'oven' ? `Nobody needed to carry any home now. ${cap(by)} said that was no reason to let the fire out, and they could eat it there.` : `Nobody was taking anything out any more. ${cap(by)} said it would only go stale, and the box turned into a supper.`, levy: () => `${cap(by)} had been losing sleep over ${door}, with work to do in the morning, and said ${L.amount('coin', e.n)} a week was not much to ask for it.`, lean: () => `${cap(door)} had not paid. ${cap(by)} said there were nights a door might not be watched, and that somebody could go and mention it.`, take: () => `The box was empty and so was every larder they had. ${cap(by)} said there was ${L.bread} about, just not in here.`,
        dun: () => `${cap(L.N(e.to))} had had ${L.amount('bread', e.n)} on the page for a week. ${cap(L.N(e.by))} was owed most, and said ${L.P(e.by, 0)} would take it in days of work.`, teach: () => `${cap(L.N(e.by))} was showing ${L.N(e.to)} how to ${work}, on their days, and nobody outside was asked.`}[e.c]; return did ? did() + (yes.length && ['levy', 'lean', 'take'].includes(e.c) ? ` ${cap(list(yes.map(L.N)))} went along with it.` : '') + no : ''; }
    case 'voted down': { const w = {levy: `${cap(by)} said they ought to be paid for the nights.`, lean: `${cap(by)} wanted to go round and frighten whoever had not paid.`, take: `${cap(by)} wanted to go and take it from somebody.`, dun: `${cap(by)} wanted what was owed worked off in days.`}[e.c]; return w ? `${w} ${e.x ? `${cap(L.N(e.x))} would not have it: ${against(L, e.x, e.why, e.kd, {over: e.c === 'take' ? null : e.c})}.` : 'Nobody would have it.'}` : ''; }
    case 'split': return `${cap(list(e.ps.map(L.N)))} walked out over it: ${against(both(L, [e.by, ...e.ps.filter(p => p !== e.by)]), e.by, e.why, e.kd, {over: e.over})}. They went on the old way without the others, as ${e.n.words}.`;
    case 'merged': return `It was mostly the same people as ${e.n.words}, so they stopped pretending it was two things.`;
    case 'took': return `${cap(list([e.by, ...e.with].map(L.N)))} ${e.first ? 'walked in on' : 'went back to'} ${L.N(e.to)} and ${e.n ? `came out with ${L.amount(e.good, e.n)}` : 'found the shelf already bare'}.`;
    case 'turned back': return `${cap(L.N(e.by))} went with the others to ${L.at(e.to)}, and ${e.x === e.to ? L.P(e.x, 0) : L.N(e.x)} stood in the doorway until they went home.`;
    case 'shun': return `${cap(list(e.ps.map(L.N)))} stopped having anything to do with ${x}.`;
    case 'amends': return `Then ${x} ${({gave: `gave ${L.N(e.a.to)} ${L.amount(e.a.g ?? 'bread', e.a.n ?? 1)}`, fed: `gave ${L.N(e.a.to)} ${L.amount(e.a.g ?? 'bread', e.a.n ?? 1)}`, lent: `lent ${L.N(e.a.to)} ${L.amount(e.a.g ?? 'bread', e.a.n ?? 1)}`, amends: `carried back to ${L.N(e.a.to)} what had been taken`})[e.a.k] ?? `went to ${L.N(e.a.to)} and said sorry`}, and it was hard to go on being angry.`;
    case 'loaf out': return `${cap(L.went[e.t])}, so ${by} took ${L.a} round to ${L.N(e.to)}, who had least.`;
    case 'worked': return `${e.days <= 1 ? 'The very next day' : `Within ${num(e.days)} days`} ${L.over[e.t]}. ${e.hits > 3 ? 'They were not surprised.' : 'Nobody could tell them anything after that.'}`;
    case 'did not': return `It did nothing. It was ${num(e.days)} more days before ${L.over[e.t]}, and ${e.miss > e.hits ? 'fewer of them believed in it after that' : 'they went on believing in it'}.`;
    case 'insult': return `${cap(L.N(e.by))} called them ${e.n.words}.`;
    case 'stuck': return `By then half the place said ${e.n.words} and nobody outside used the old name.`;
    case 'bought': return `${cap(x)} gave ${L.N(e.by)} ${L.amount('coin', e.n)} to have nothing more to do with it.`;
    case 'not bought': return `${cap(x)} offered ${L.N(e.by)} ${L.amount('coin', e.n)} to walk away, and was told no.`;
    case 'exposed': return `${cap(by)} told ${L.N(e.to)} what ${n} had been doing.`;
    case 'kept out': return `${cap(L.N(e.by))} said no when you asked to come in.`;
    case 'lapse': return LAPSED[e.c]?.(L, e) ?? '';
    case 'end': { const left = e.ps.filter(p => p !== e.why.by), t = T.end[e.last?.why]; if (e.why.k === 'done' && t) return t(n, e, L); if (e.why.k === 'nobody') return `Then an evening came when nobody was there, and another. ${over(n, e)}.`; if (e.why.k === 'done') return `That left nothing for ${n} to be about. It had lasted ${lasted(e.days)}.`; return `${left.length ? `That left ${list(left.map(L.N))}. ` : ''}${over(n, e)}.`; }
    default: return '';
    }
}
const tidy = s => s.replace(/\b(They|they|You|you) was\b/g, '$1 were').replace(/\s+/g, ' ').replace(/\.\./g, '.').trim();

// ---- the three readers, and what a passer-by knows ----

/** What happened and what it came from: the event, and the reasons people gave for it. */
export function why(x, id) {
    const {S, B} = groupsOf(x), e = B.list.find(r => r.id === id || r.deed === id); if (!e) return null;
    const L = speaker(S), line = eventLine(L, e, e.by ? L.N(e.by) : null), start = e.k !== 'named' && e.g && B.list.find(r => r.g === e.g && r.k === 'named'), more = [];
    if (start && ['end', 'custom', 'split', 'left'].includes(e.k)) more.push(`It had begun on the ${ordinal(dayOf(start.at))} day. ${cap(L.N(start.first))} was the one who said it, and ${list(start.ps.filter(p => p !== start.first).map(L.N))} said yes.`);
    if (e.k === 'end') { const went = B.list.filter(r => r.g === e.g && r.k === 'left' && r.at <= e.at && r !== e); if (went.length > 1) more.push(`${cap(list(went.slice(-3).map(r => `${L.N(r.by)} after ${words(r.stayed)} days`)))} had already gone.`); }
    return tidy([line, ...more].filter(Boolean).join(' '));
}
// Asked to come in, by kind: someone of few words, most people, a talker.
const ASKING = {
    pot: ['Bring what you can. Take what you need.', L => `Put the spare ${L.one} in the box and nobody has to ask anybody.`, () => 'Asking is the worst part of being hungry. A box doesn’t look at you.'],
    tab: ['I’m writing it down.', () => 'If it’s written down, it’s only borrowing.', () => 'I like you. I’d like you more if we both remembered the same number.'],
    turns: ['Your place first. Mine after.', () => 'All of us at yours one day, and all of us at mine the next. Think what we’d get done.', () => 'On your own it’s a week. With all of us it’s a day and somebody to talk to.'],
    oven: [L => `One ${L.W.oven}. Bring ${L.some('flour')}.`, L => `It’s lit anyway. Bring what you’ve got and go home with ${L.bread}.`, L => `You can pay what ${L.a} costs, or you can pay what the ${L.some('flour')} costs and stand here with us.`],
    watch: ['One of us awake. Take turns.', () => 'I can’t sit up every night. Neither can you. But between us we could.', () => 'You do your night, and all the others you sleep. When did you last sleep?'],
    claim: ['We know who. We go and ask.', (L, r) => `All of us, in the daylight. ${cap(L.N(r.x))} can say no to one person. I want to see it said to all of us.`, (L, r) => `I don’t want to shout. I want ${L.N(r.x)} to count how many of us there are.`],
    shun: ['I’m not going there any more. You?', (L, r) => `If only one of us stops going to ${L.N(r.x)}, that’s a sulk. If we all do, it’s something else.`, (L, r) => `I’ve added it up, what ${L.N(r.x)} has done this month, and I’d like you to hear the list.`],
    bargain: ['Don’t pay it.', (L, r) => `${cap(L.N(r.x))} can’t eat it all. If nobody buys, it comes down.`, (L, r) => `I’m not saying ${L.N(r.x)} is greedy. I’m saying let’s find out.`],
    take: ['Again. Same as last time.', () => 'It worked, didn’t it? Nobody got hurt.', () => 'I’m not proud of it. I’m also not hungry.'],
    omen: ['Leave one out. Can’t hurt.', () => 'I know how it sounds. I’m only telling you what happened both times.', () => 'You can laugh. I counted the days. You count them.'],
};
const SAY = {
    'would you': (L, r, t) => { const f = ASKING[r.kd]?.[t]; return typeof f === 'function' ? f(L, r) : f; },
    name: [(L, r) => `${cap(r.n.words)}. That’ll do.`, (L, r) => `I’ve been calling it ${r.n.words}. For ${r.n.why}.`, (L, r) => `It has to be called something. ${cap(r.n.words)}, I thought. On account of ${r.n.why}.`],
    supper: [() => 'It’ll go stale. Sit.', () => 'Nobody needs it this week. We could just eat it.', () => 'When did you last sit down with anybody and not want something from them? Pass that.'],
    levy: [(L, r) => `${cap(words(r.n))} ${L.W.goods.coin[1]}. Fair for a night’s sleep.`, (L, r) => `We sat up at ${L.of(r.x)} door. ${cap(words(r.n))} ${L.W.goods.coin[1]} a week isn’t much to say thank you.`, (L, r) => `I’m not asking for a wage. I’m asking for ${words(r.n)} ${L.W.goods.coin[1]} and somebody noticing.`],
    lean: [(L, r) => `${cap(L.house(r.x))}. Didn’t pay.`, (L, r) => `All I’d say to ${L.house(r.x)} is, some nights we might not get round that far.`, () => 'Nobody’s threatening anybody. I’d go round, I’d say good evening, I’d look at the latch.'],
    take: [L => `There’s ${L.bread}. Not here.`, () => 'I’ve looked in that box. It isn’t going to fill itself.', L => `Everyone’s very sorry. I can’t eat that.`],
    dun: [(L, r) => `${cap(L.N(r.to))} can work it off.`, (L, r) => `I don’t need the ${L.bread} back from ${L.N(r.to)}. I need a pair of hands.`, (L, r) => `${cap(L.N(r.to))} says next week. It has been next week for a week.`],
    teach: [() => 'Watch my hands.', () => 'Come by and I’ll show you. Just us, mind.', () => 'It isn’t hard. It only looks it. Don’t tell the others that.'],
    shun: [(L, r) => `Not ${L.N(r.x)}. Not today.`, (L, r) => `I walked right past ${L.N(r.x)}. It’s harder than you’d think.`, (L, r) => `I’d sooner say good morning to the wall than to ${L.N(r.x)}.`],
    insult: [(L, r) => `${cap(r.n.words)}, I call them.`, (L, r) => `Have you seen them? ${cap(r.n.words)}.`, (L, r) => `They’ve got some name for themselves. I’ve got a better one. ${cap(r.n.words)}.`],
};
export function overheard(x, place, {since = 720} = {}) {
    const {S, B, now} = groupsOf(x); if (!S) return []; const L = speaker(S);
    return B.talk.filter(r => r.place === place && now - r.at <= since && SAY[r.k]).map(r => { const m = S.who[r.s].tr.mouth, t = m <= 3 ? 0 : m >= 8 ? 2 : 1, f = SAY[r.k], text = typeof f === 'function' ? f(L, r, t) : f[t](L, r); return {at: r.at, who: r.s, to: r.l, text: `${cap(L.N(r.s))}, to ${L.N(r.l)}: “${text}”`}; });
}

/** The story of each group in a stretch of days. `knows: 'player'` leaves out what only its doer knows. */
export function chronicle(x, from = 0, to = Infinity, {most = 6, knows = 'all'} = {}) {
    const {S, B} = groupsOf(x); if (!S) return []; const L = speaker(S), by = new Map();
    for (const e of B.list) if (e.at >= from && e.at < to && !(knows === 'player' && e.secret)) { const k = e.g ?? (e.i && B.list.find(r => r.k === 'named' && r.i === e.i)?.g) ?? e.i; if (k) by.set(k, [...(by.get(k) ?? []), e]); }
    // Two that became one are one story.
    for (const e of B.list) if (e.k === 'merged' && by.has(e.o) && by.has(e.g)) { by.set(e.g, [...by.get(e.g), ...by.get(e.o)].sort((a, b) => a.at - b.at || Number(a.id.slice(2)) - Number(b.id.slice(2)))); by.delete(e.o); }
    return [...by.values()].map(es => ({es, v: Math.max(...es.map(e => e.w)) * 2 + Math.min(10, es.length)})).filter(r => r.es.some(e => e.w >= 6)).sort((a, b) => b.v - a.v || a.es[0].at - b.es[0].at).slice(0, most)
        .map(({es}) => ({from: es[0].at, to: es.at(-1).at, who: uniq(es.map(e => e.by).filter(Boolean)), events: es.map(e => e.id), text: story(L, es), group: es.find(e => e.g)?.g ?? null})).filter(r => r.text).sort((a, b) => a.from - b.from);
}
const RUN = ['joined', 'declined', 'left'];
function story(L, es) {
    // The saying-no that came before the naming is told after it: you have to know what was turned down.
    const at = es.findIndex(e => e.k === 'named'), early = at > 0 ? es.slice(0, at).filter(e => e.k === 'declined') : [], born = es[at]?.at ?? 0;
    let rows = at > 0 ? [es[at], ...early.slice(0, 2), ...es.slice(at + 1)] : es;
    rows = rows.filter(e => e.w >= 3 && !(e.k === 'declined' && e.at - born > 2 * DAY) && eventLine(L, e, e.by ? L.N(e.by) : null)).reduce((out, e) => {
        const p = out.at(-1); if (RUN.includes(e.k) && p?.k === e.k && p.g === e.g && p.i === e.i && (e.k !== 'left' || e.why.k === p.why.k && ['mind', 'away'].includes(e.why.k)) && dayOf(e.at) - dayOf(p.at) < 5) p.also.push(e); else out.push(RUN.includes(e.k) ? {...e, also: []} : e); return out; }, []);
    while (rows.length > (rows.filter(e => e.k === 'named').length > 1 ? 13 : 9)) { const mid = rows.slice(1, -1), least = mid.reduce((a, e) => e.w < a.w ? e : a); rows = rows.filter(e => e !== least); }
    const out = []; let last = null, called = null;
    const gone = new Set();
    for (const e of rows) {
        // The same reason a second time is only somebody following.
        const same = e.k === 'left' && !e.also.length && e.why.k === 'mind' ? `${e.g} ${against({...L, P: () => '', was: () => ''}, e.by, e.why.con, e.kd, {over: e.why.over, low: e.low, days: e.why.days, x: e.on})}` : null, again = same && gone.has(same); if (e.k === 'left') for (const r of [e, ...e.also]) if (r.why.k === 'mind') gone.add(`${e.g} ${against({...L, P: () => '', was: () => ''}, r.by, r.why.con, e.kd, {over: r.why.over, low: r.low, days: r.why.days, x: r.on})}`);
        const line = again ? `${cap(L.N(e.by))} went the same way.` : eventLine(L, e, e.by && called === e.by ? L.P(e.by, 0) : e.by ? L.N(e.by) : null); if (!line || out.at(-1)?.endsWith(line)) continue;
        const day = dayOf(e.at); let when_ = '';
        if (last === null) when_ = `By the ${ordinal(day)} day `; else if (!early.includes(e) && day > last && !['turned', 'end', 'worked', 'did not', 'found out', 'amends', 'lapse', 'lead'].includes(e.k) && !(e.k === 'shared' && e.first)) when_ = day - last === 1 ? 'The next day ' : day - last > 9 ? `On the ${ordinal(day)} day ` : `${cap(num(day - last))} days later `;
        const proper = Object.keys(L.S.who).some(p => p !== 'player' && line.startsWith(L.N(p))) || line.startsWith('I ') || [L.W.out, L.W.cart].some(w => /^[A-Z]/.test(w) && line.startsWith(w));
        out.push(when_ && !(last === null && ['claim', 'take', 'omen', 'watch', 'bargain', 'shun'].includes(e.kd)) ? when_ + (proper ? line : line[0].toLowerCase() + line.slice(1)) : line);
        if (!early.includes(e)) last = Math.max(last ?? 0, day); called = e.by && !['declined', 'left', 'joined', 'unpaid', 'paid', 'named'].includes(e.k) ? e.by : null;
    }
    return tidy(out.join(' '));
}

const DOING = {pot: 'a box to put in and take from', tab: 'a page of who owes whom', dun: 'debts worked off in days', turns: 'a day each at one another’s places', oven: 'one oven for all of them', claim: 'going round to ask for it back', bargain: 'not paying the price', supper: 'eating together', watch: 'sitting up in turns', levy: 'the coin for it', lean: 'leaning on people', take: 'taking it', shun: 'keeping away', omen: 'the loaf given away', teach: 'the teaching'};
/** What each person outside has seen or heard of a group: its reputation, and all of it there is. */
export function reputation(x, id) {
    const {S} = groupsOf(x), g = S.list.find(r => r.id === id) ?? S.past.find(r => r.id === id); if (!g) return [];
    return Object.keys(S.who).filter(p => !g.stakes?.[p] && !S.houses[S.who[p].h].beyond).map(p => { const rows = S.heard[p]?.[id] ?? [], n = rows.reduce((a, r) => a + r[1], 0); return {who: p, heard: rows.length, thinks: !rows.length ? 'has not heard of them' : n > 0 ? 'thinks well of them' : n < 0 ? 'thinks ill of them' : 'does not know what to think'}; });
}
/** The groups somebody could tell you about: those they are in, and those they have heard something of. */
export function known(x, who = 'player') {
    const {S} = groupsOf(x); if (!S) return []; const L = speaker(S);
    return S.list.filter(g => g.stakes[who] || S.heard[who]?.[g.id]?.length).map(g => { const inside = !!g.stakes[who], kinds = g.customs.filter(c => c.k !== 'rule' && (inside || !['lean', 'take'].includes(c.k))).map(c => c.k);
        return {id: g.id, name: g.name.words, in: inside, place: g.meet.place, next: inside ? g.next : null, text: tidy(`${cap(g.name.words)}: ${list(kinds.map(k => DOING[k]))}, ${EVERY(g.meet.every)} ${hourWords(g.meet.mod, S)} at ${L.place(g.meet.place)}.${inside ? ` ${cap(list(Object.keys(g.stakes).map(L.N)))} ${Object.keys(g.stakes).length > 1 ? 'are' : 'is'} in it.` : ''}`)}; });
}
export {speaker, eventLine, hourWords, EVERY};
