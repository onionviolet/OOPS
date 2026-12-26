// Word: what each person believes, how it passes and what it does to them. Two kinds. A deed is who did
// what to whom, where and when, with what the teller makes of it. A store is what someone saw somebody
// holding; it always names the witness. Nobody reads the truth of another house from here: a mind holds
// only what its owner saw, was told, or took part in. No names of people or places belong in this file.
import {DAY} from './vocabulary.js';

export const clamp = (n, a, b) => n < a ? a : n > b ? b : n;
export const near0 = n => n < 0 ? Math.ceil(n) : Math.floor(n);

// What a deed is: `spice` is how readily it travels, `by`/`to` what it does to a hearer's [liking, trust] of the doer
// when the deed was done to them (`to`) or to somebody else (`by`). `ill` deeds are kept quiet by whoever did them.
export const DEEDS = Object.freeze({
    gave: {spice: 3, by: [1, 1], to: [3, 1]}, lent: {spice: 2, by: [1, 0], to: [2, 1]}, repaid: {spice: 1, by: [0, 1], to: [1, 3]},
    broke: {spice: 6, by: [-1, -3], to: [-3, -6], ill: true}, stole: {spice: 9, by: [-3, -5], to: [-7, -8], ill: true},
    raided: {spice: 10, by: [-4, -5], to: [-9, -9], ill: true}, means: {spice: 9, by: [-2, -3], to: [-4, -4], ill: true},
    refused: {spice: 2, by: [0, 0], to: [-1, 0]}, undercut: {spice: 5, by: [1, 0], to: [-4, -1]}, dear: {spice: 4, by: [-1, 0], to: [-1, 0]},
    short: {spice: 6, by: [-2, -4], to: [-3, -5], ill: true}, slander: {spice: 6, by: [-2, -4], to: [-6, -6], ill: true},
    warned: {spice: 3, by: [1, 1], to: [4, 3]}, stood: {spice: 5, by: [2, 2], to: [4, 3]}, helped: {spice: 3, by: [1, 1], to: [3, 2]},
    fed: {spice: 4, by: [1, 1], to: [2, 1]}, sorry: {spice: 4, by: [1, 1], to: [4, 2]}, amends: {spice: 4, by: [1, 1], to: [5, 3]},
    pooled: {spice: 3, by: [0, 0], to: [2, 1]}, missing: {spice: 7, by: [0, 0], to: [0, 0]}, hungry: {spice: 4, by: [0, 0], to: [0, 0]},
    hurt: {spice: 5, by: [0, 0], to: [0, 0]}, stalled: {spice: 5, by: [0, 0], to: [0, 0]}, late: {spice: 5, by: [0, 0], to: [0, 0]},
    poor: {spice: 5, by: [0, 0], to: [0, 0]}, done: {spice: 3, by: [1, 0], to: [2, 0]}, stored: {spice: 3, by: [0, 0], to: [0, 0]},
    away: {spice: 7, by: [-2, -1], to: [-2, -1]}, turned: {spice: 3, by: [1, 1], to: [2, 2]},
});
const KEEP_DEEDS = 14, FORGET = 24 * DAY;      // a mind holds this many deeds, for this long (longest grudges live on in ties)

export const tieOf = (m, who) => m.ties[who] ?? {l: 0, t: 2, why: null};
export const membersOf = (T, id) => !id ? [] : T.isHouse(id) && !(T.isPerson(id) && T.houseRow(id).members.length < 2) ? T.houseRow(id).members : [id];
export const memory = (m, key) => key.startsWith('d') && m.deeds.find(d => d.id === key) || m.b[key] || null;

/** How sure a person still is. Word about a larder goes stale in days; a price or a deed keeps longer. */
export const sureNow = (row, now) => clamp(row.sure - Math.floor((now - row.at) / DAY) * 4, 5, 100);

const stir = (m, key, was, row) => { m.stir = [...m.stir, {key, was, now: row.n ?? null, from: row.from, root: row.root}].slice(-6); };

/** Learn what a house holds. Newer sight replaces older; an unsurer telling of the same moment does not. */
export function learnStore(T, m, key, row) {
    const old = m.b[key];
    if (old && (row.at < old.at || row.at === old.at && row.sure <= old.sure)) return false;
    T.mark(m.id);
    m.b[key] = {...(old?.c !== undefined ? {c: old.c} : {}), ...row};
    const was = old?.n ?? null, big = was === null || Math.abs(row.n - was) * 4 > Math.max(was, 4) || (row.n === 0) !== (was === 0);
    if (big || old?.c !== m.b[key].c) stir(m, key, was, row);
    return big;
}

/** Learn a deed. It moves what the hearer thinks of the doer, once, by how sure they are and whose side they are on. */
export function learnDeed(T, m, d) {
    const old = m.deeds.find(x => x.id === d.id);
    T.mark(m.id);
    if (old) {
        if (d.by && !old.by) { old.by = d.by; Object.assign(old, {from: d.from, root: d.root, sure: d.sure}); }
        else { old.sure = Math.max(old.sure, d.sure); return false; }
    } else m.deeds.push({...d, told: d.from && d.from !== 'eyes' ? [d.from] : []});
    m.deeds = m.deeds.filter(x => T.clock - x.at < FORGET);
    while (m.deeds.length > KEEP_DEEDS) {
        const least = m.deeds.reduce((a, x) => DEEDS[x.k].spice * 3 * DAY + x.at < DEEDS[a.k].spice * 3 * DAY + a.at ? x : a);
        m.deeds.splice(m.deeds.indexOf(least), 1);
    }
    judge(T, m, d);
    if (d.g && d.held !== undefined) learnStore(T, m, `${T.houseFor(d.by)}:${d.g}`, {n: d.held, at: d.at, from: d.from, root: d.root, sure: d.sure});
    const mine = membersOf(T, d.to).includes(m.id) || T.houseFor(d.to) === m.h;
    if (mine || DEEDS[d.k].spice >= 4) stir(m, d.id, null, d);
    return true;
}

function judge(T, m, d) {
    if (!d.by || d.by === m.id || T.houseFor(d.by) === m.h) return;
    const rule = DEEDS[d.k], hit = membersOf(T, d.to).includes(m.id) || (d.to && T.houseFor(d.to) === m.h);
    const side = d.to && !hit ? tieOf(m, membersOf(T, d.to)[0]).l : 0, bad = rule.to[0] < 0;
    let [l, t] = hit ? rule.to : rule.by;
    if (!hit && side >= 4) { l += near0(rule.to[0] / 2); t += near0(rule.to[1] / 3); }   // done to a friend
    if (!hit && side <= -4 && bad) l = 0;                                                  // done to someone they can't stand
    if (hit && bad && m.tr.spite >= 7) l -= 1;
    l = near0(l * d.sure / 90); t = near0(t * d.sure / 90);
    if (!l && !t) return;
    const old = tieOf(m, d.by);
    if (d.k === 'refused' && old.l <= -3) l = 0;                                          // being told no is a disappointment, not a feud
    if (!l && !t) return;
    const heavy = Math.abs(l) >= 2;
    m.ties[d.by] = {l: clamp(old.l + l, -10, 10), t: clamp(old.t + t, 0, 10), why: heavy && (l < 0) === (old.l + l < 0) ? {k: d.k, to: d.to ?? null, g: d.g ?? null, at: d.at, from: d.from, root: d.root} : old.why};
}

// ---- telling ----

/** What `s` would pass on to `l`, best first. Empty when there is nothing, or nothing they care to say. */
export function topics(T, s, l) {
    const out = [], now = T.clock, foodLow = T.looksHungry(l.id), sameHouse = s.h === l.h;
    for (const d of s.deeds) {
        if (d.told.includes(l.id) || d.by === l.id || d.root === l.id || d.from === l.id) continue;
        const rule = DEEDS[d.k], onListener = membersOf(T, d.to).includes(l.id) || (d.to && T.houseFor(d.to) === l.h);
        if (rule.ill && T.houseFor(d.by) === s.h && !d.lie) continue;                                   // nobody tells on their own house
        if (d.k === 'means' && (s.plan?.pledge === d.plan || s.plan?.id === d.plan)) continue;      // they are in on it
        if (rule.ill && tieOf(s, d.by).l >= 5 && !(onListener && s.tr.honest >= 7)) continue;       // covering for a friend
        const age = Math.floor((now - d.at) / DAY);
        const v = rule.spice + (onListener ? 6 : 0) + Math.floor(Math.abs(tieOf(l, d.by).l) / 3) - age - (d.sure < 40 ? 2 : 0);
        if (v >= 4 - Math.floor(s.tr.mouth / 4)) out.push({v, d});
    }
    for (const [key, row] of Object.entries(s.b)) {
        const [house, g] = key.split(':');
        if (house === l.h || row.told?.includes(l.id) || row.from === l.id || !['bread', 'flour', 'grain'].includes(g)) continue;
        if (now - row.at > 5 * DAY) continue;
        const bare = row.n <= 1 && row.c !== undefined, heap = row.n >= 60 && row.c === undefined;
        if (!bare && !heap && !foodLow) continue;
        if (!sameHouse && heap && T.looksHungry(s.id)) continue;                                      // keeps it back: they may need it themselves
        if (tieOf(s, membersOf(T, house)[0]).l >= 5 && tieOf(s, l.id).l < 2) continue;                    // a friend's larder is nobody's business
        const v = (bare ? 4 : 2) + (heap ? Math.min(4, Math.floor(row.n / 60)) : 0) + (foodLow ? 3 : 0) - Math.floor((now - row.at) / DAY);
        if (v >= 5 - Math.floor(s.tr.mouth / 4)) out.push({v, key, row});
    }
    return out.sort((a, b) => b.v - a.v || ((a.d?.id ?? a.key) < (b.d?.id ?? b.key) ? -1 : 1));
}

/** One person tells another one thing. Trust sets how far it is believed; a loose mouth rounds numbers up. */
export function tell(T, s, l, topic) {
    const trust = tieOf(l, s.id).t, keep = 55 + 4 * trust;
    T.mark(s.id);
    if (topic.d) {
        const d = topic.d;
        d.told = [...d.told, l.id];
        const {told, ...row} = d;
        const fresh = learnDeed(T, l, {...row, from: s.id, sure: Math.max(10, Math.floor(d.sure * keep / 100))});
        if (fresh) T.said({s: s.id, l: l.id, d: {...row, from: d.from}, q: clamp(tieOf(s, d.by).l, -9, 9)});
        return fresh;
    }
    const {key, row} = topic, n = row.n <= 12 ? row.n : Math.round(row.n * (100 + (s.tr.mouth >= 8 ? 15 : 0)) / 500) * 5;
    row.told = [...(row.told ?? []), l.id].slice(-6);
    const fresh = learnStore(T, l, key, {n, at: row.at, from: s.id, root: row.root, sure: Math.max(10, Math.floor(sureNow(row, T.clock) * keep / 100)), ...(row.c !== undefined ? {c: row.c} : {})});
    if (fresh) T.said({s: s.id, l: l.id, key, n, at0: row.at, from: row.from, root: row.root});
    return fresh;
}

// ---- how it is said ----

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth',
    'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
export const num = n => NUM[n] ?? String(n);
export const ordinal = n => ORD[n] ?? (n % 10 === 1 && n % 100 !== 11 ? `${n}st` : n % 10 === 2 && n % 100 !== 12 ? `${n}nd` : n % 10 === 3 && n % 100 !== 13 ? `${n}rd` : `${n}th`);
const UNIT = {bread: ['loaf', 'loaves'], flour: ['measure of flour', 'measures of flour'], grain: ['measure of grain', 'measures of grain'],
    coin: ['coin', 'coins'], wood: ['length of wood', 'lengths of wood'], cloth: ['bolt of cloth', 'bolts of cloth'], stool: ['stool', 'stools']};
export const amount = (g, n) => n === 1 && g !== 'coin' ? `a ${UNIT[g]?.[0] ?? g}` : `${g === 'coin' ? n : num(n)} ${(UNIT[g] ?? [g, g])[n === 1 ? 0 : 1]}`;
export const cap = s => s.replace(/^[^a-zA-Z]*[a-z]/, c => c.toUpperCase());
export const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
export const poss = name => name === 'you' ? 'your' : name.endsWith('s') ? `${name}’` : `${name}’s`;
export const dayOf = at => Math.floor(at / DAY) + 1;
export function whenSaid(at, now) {
    const ago = dayOf(now) - dayOf(at);
    if (ago <= 0) return 'today';
    if (ago === 1) return (at % DAY) >= 1140 || (at % DAY) < 300 ? 'last night' : 'yesterday';
    return ago < 7 ? `${num(ago)} days ago` : ago < 14 ? 'last week' : 'a while back';
}

/** A deed in plain words. `N(id)` gives a name; `me` is said as I/me for whoever is talking. */
export function deedWords(N, d, {me = null, place = p => p} = {}) {
    const by = !d.by ? 'someone' : d.by === me ? 'I' : N(d.by), to = d.to === me ? 'me' : d.to ? N(d.to) : null;
    const of = d.to === me ? 'my' : to ? poss(to) : null, what = d.g ? amount(d.g, d.n) : '', was = d.by === me ? 'was' : /^(the |you$)/.test(by) ? 'were' : 'was';
    switch (d.k) {
    case 'gave': case 'fed': return `${by} gave ${to} ${what}`;
    case 'lent': return `${by} lent ${to} ${what}`;
    case 'repaid': return `${by} paid ${to} back ${what}`;
    case 'broke': return `${by} promised ${to} ${what} and the day came and went`;
    case 'stole': return `${by} took ${what} out of ${of} larder in the night`;
    case 'raided': return `${by}${d.with?.length ? ` and ${list(d.with.map(N))}` : ''} walked in on ${to} and carried off ${what}`;
    case 'means': return `${by} ${was} asking for company to go and take ${d.g === 'bread' ? 'bread' : d.g} from ${to}`;
    case 'refused': return `${by} said no to ${to}`;
    case 'undercut': return `${by} ${was} selling bread under ${of} price, at the well, in front of everyone`;
    case 'dear': return `${by} put ${d.g} up to ${d.n} coins`;
    case 'short': return `${by} ${was} giving short weight`;
    case 'slander': return `${by} made up that story about ${to}`;
    case 'warned': return `${by} went to warn ${to}`;
    case 'stood': return `${by} stood in ${poss(to)} doorway and nothing was taken`;
    case 'helped': return `${by} did a day’s work for ${to}`;
    case 'sorry': return `${by} said sorry to ${to}`;
    case 'amends': return `${by} carried ${what} back to ${to}`;
    case 'pooled': return `${by} and ${to} baked together`;
    case 'missing': return `${cap(what)} went from ${of} larder and nobody saw who`;
    case 'hungry': return `${by} went without supper`;
    case 'hurt': return `${poss(cap(by))} old wound opened on the watch`;
    case 'stalled': return `the mill wheel stopped`;
    case 'late': return `the Town cart never came`;
    case 'poor': return `rats got into the field`;
    case 'done': return `${by} ${d.does}`;
    case 'away': return `${by} sold ${amount('bread', d.n)} to the Town cart at ${d.c} coins and left the shelf bare`;
    case 'stored': return `${by} put ${what} away at ${place(d.pl)}`;
    case 'turned': return `${by} would not go along with it`;
    default: return `${by} did something to ${to}`;
    }
}
/** How a person came by a belief: their own eyes, or a named teller (and who that teller had it from). */
export function sourceWords(N, row, who, now) {
    if (!row) return '';
    if (row.from === 'eyes') return `${N(who)} saw it ${N(who) === 'you' ? 'yourself ' : ''}${whenSaid(row.at, now)}`;
    const through = row.root && row.root !== row.from && row.root !== 'eyes' && row.root !== who ? `, who had it from ${N(row.root)}` : '';
    return `${N(who)} had it from ${N(row.from)}${through}`;
}

// ---- telling it afterwards: events into sentences ----
// Every clause below is read off a stored event. `S` carries N (name), P (pronoun: 0 he, 1 him, 2 his), place and dream names.

const GRUDGE = {broke: 'a promise that was never kept', stole: 'what went missing in the night', raided: 'the night they came through the door', refused: 'being turned away',
    undercut: 'the bread sold under the shop’s price', dear: 'the price of bread', short: 'the short weight', slander: 'a story that was not true', away: 'the shelf going off to Town', means: 'what was being planned'};
export const grudge = over => !over ? 'something neither will name' : typeof over === 'string' ? over : GRUDGE[over.k] ?? 'something neither will name';
const larder = want => want.days < 5 ? 'had nothing left to eat' : want.days < 10 ? 'was down to the last half loaf' : want.days < 15 ? 'had bread for one more day' : want.days < 25 ? 'had bread for two more days' : null;
const was = (S, id) => /^(they|you)$/.test(S.P(id, 0)) ? 'were' : 'was';

/** The belief a choice rested on, and whose word it was. */
export function wordClause(S, by, rows) {
    const r = rows?.find(r => r.k) ?? rows?.[0]; if (!r) return null;
    const who = S.name(by), told = r.from === 'eyes' || r.from === by ? null : r.from;
    let fact;
    if (r.k) fact = deedWords(S.N, r, {me: null, place: S.place});
    else {
        const [h, g] = r.key.split(':'), at = S.house(h);
        fact = r.c !== undefined ? (r.n ? `there ${r.n === 1 ? 'was' : 'were'} ${amount(g, r.n)} left at ${S.homeName(h)}` : `there was no ${g} left at ${S.homeName(h)}`) : `${at} had ${amount(g, r.n)} put by`;
    }
    if (!told) return r.k ? null : `${who} had seen that ${fact}`;
    const via = r.root && ![r.from, by, 'eyes'].includes(r.root) ? `, who had it from ${S.N(r.root)}` : '';
    return `${S.N(told)}${via}${via ? ',' : ''} had told ${who === S.N(by) ? who : S.P(by, 1)} that ${fact}`;
}
const self = (S, id) => ({he: 'himself', she: 'herself', they: 'themself', you: 'yourself'})[S.P(id, 0)];

const goods = o => amount(o.g, o.n);
const INTENT = {
    borrow: (S, e) => `went to ask ${S.N(e.o.x)} for the loan of ${goods(e.o)}`,
    beg: (S, e) => `went to ask ${S.N(e.o.x)} for bread, with nothing to offer for it`,
    hire: (S, e) => `offered ${S.N(e.o.x)} half a day’s work for ${goods(e.o)}`,
    pool: (S, e) => `asked to use ${poss(S.N(e.o.x))} oven and share out what came of it`,
    steal: (S, e) => `made up ${S.P(e.by, 2)} mind to go to ${S.homeName(e.o.h)} in the night`,
    raid: (S, e) => `asked ${list(e.o.with.map(S.N))} to come along and take ${e.o.g} from ${S.house(e.o.h)}`,
    undercut: (S, e) => `baked a batch to sell at the well for ${e.o.c} coins a loaf, under ${poss(S.N(e.o.x))} price`,
    slander: (S, e) => `went looking for someone to tell a story about ${S.N(e.o.x)} to`,
    give: (S, e) => `put ${goods(e.o)} aside for ${S.N(e.o.x)}`,
    warn: (S, e) => `went to tell ${S.N(e.o.x)}`, dissuade: (S, e) => `went to talk ${S.N(e.o.x)} out of it`,
    guard: (S, e) => `sat up all night at ${S.homeName(e.o.h)}`, sorry: (S, e) => `went to make it up with ${S.N(e.o.x)}`,
    ration: (S, e) => `cut ${S.P(e.by, 2)} bread in half`, mend: (S, e) => `set about ${S.tool(e.o.id)}`, tend: (S, e) => `went to see to ${poss(S.N(e.o.x))} leg`,
    buy: (S, e) => `set out to buy ${goods(e.o)}`, dream: (S, e) => `made a start on ${S.dream(e.o.id)}`, reprice: () => 'thought about the price', comfort: () => 'thought about cloth', bake: () => 'meant to bake', mill: () => 'meant to go to the mill', sell: () => 'meant to sell'};
const NO = {
    food: (S, e) => `${S.P(e.by, 0)} had ${e.days < 20 ? 'barely enough' : e.days < 45 ? 'only a few days’ bread' : 'to think of the house'} ${e.days < 45 ? S.P(e.by, 0) === 'you' ? 'yourself' : self(S, e.by) : 'first'}`,
    none: (S, e) => `there was none in the house`, broken: (S, e) => `the last promise had not been kept`,
    tie: (S, e) => e.who && e.who !== e.to ? e.l > 0 ? `it was ${S.N(e.who)}, and ${S.P(e.by, 0)} would not do that to ${S.P(e.who, 1)}` : `${S.P(e.by, 0)} could not see past ${grudge(e.over)}` : `${S.P(e.by, 0)} had not got over ${grudge(e.over)}`,
    wrong: (S, e) => `${S.P(e.by, 0)} would not take from a neighbour`, fear: (S, e) => `somebody was going to get hurt`, need: (S, e) => `${S.P(e.by, 0)} was not hungry`, stand: (S, e) => `people would hear of it`,
    coin: (S, e) => `${S.P(e.by, 0)} could not spare the coin`, stock: (S, e) => `it was wanted for the work`, effort: (S, e) => `${S.P(e.by, 0)} had enough to do`, owe: () => 'it would have been one more thing owed', dream: () => 'there was nothing that wanted doing'};
const noWhy = (S, e) => (NO[e.why] ?? (() => null))(S, e);

const BECAUSE = (S, e) => {
    const b = e.because, who = S.name(e.by);
    if (b.k === 'rival') return null;
    if (b.k === 'alone') return `nobody else would go`;
    if (b.k === 'thin') return `with only ${list(b.with.map(S.N))} beside ${S.P(e.by, 1)} it looked a lot less likely`;
    if (b.k === 'talked') return `${S.N(b.x)} had talked ${S.P(e.by, 1)} out of it`;
    if (b.key?.startsWith('d')) return b.from && b.from !== 'eyes' ? `${S.N(b.from)} had told ${S.P(e.by, 1)} something that changed it` : null;
    if (!b.key?.includes(':')) return null;
    const [h, g] = b.key.split(':'), left = b.n ? `only ${amount(g, b.n)} left` : `no ${g} left`;
    return b.from === 'eyes' ? `${who} got to ${S.homeName(h)} and found ${left}` : `${S.N(b.from)} said there was ${left} at ${S.homeName(h)}`;
};

/** One event as a sentence. `sub` is what to call the person it is about: a name the first time, a pronoun after. */
export function eventLine(S, e, sub) {
    const o = e.o ?? {}, him = sub && sub !== S.P(e.by, 0) ? sub : S.P(e.by, 1), his = S.P(e.by, 2), x = e.x ? S.N(e.x) : null;
    switch (e.k) {
    case 'round': {
        const who = e.asks.map(r => S.N(r.by)).filter((n, i, a) => a.indexOf(n) === i), first = eventLine(S, e.plan, sub);
        if (e.asks.length < 2) return `${first} ${eventLine(S, e.asks[0])}`;
        const by = new Map(), lastly = [...new Map(e.asks.map(r => [r.by, r])).values()]; for (const r of lastly) by.set(r.why, [...(by.get(r.why) ?? []), r].filter((q, i, a) => a.findIndex(z => z.by === q.by) === i));
        const said = [...by].map(([k, rs]) => { const them = list(rs.map(r => S.N(r.by))); return ({broken: `${them} had not been paid back the last time`, none: `${them} had none to give`, food: `${them} had barely enough at home`, coin: `${them} could not spare the coin`})[k] ?? `${them} said no${rs.length === 1 && noWhy(S, rs[0]) ? `, since ${noWhy(S, rs[0])}` : ''}`; });
        const rest = who.slice(1);
        return `${first} ${rest.length ? `Then ${S.P(e.by, 0)} tried ${list(rest)}. ` : `${cap(S.P(e.by, 0))} asked more than once. `}${cap(said.join('; '))}.`;
    }
    case 'plan': {
        const need = e.again ? null : ['food'].includes(e.want.top) || e.want.days < 15 ? larder(e.want) : null, word = ['steal', 'raid', 'borrow', 'warn', 'dissuade', 'guard', 'buy', 'give'].includes(e.way) ? wordClause({...S, name: () => sub}, e.by, e.word) : null;
        const over = ['undercut', 'slander'].includes(e.way) ? `${sub} had not forgiven ${S.N(o.x)} for ${grudge(e.want.over)}, and` : null;
        const act = INTENT[e.way]?.(S, e) ?? `tried to ${e.way}`;
        const out = e.other && ['steal', 'raid', 'beg'].includes(e.way) && e.other.no ? ` ${cap(S.P(e.by, 0))} could not ${({buy: 'buy any', borrow: 'borrow', hire: 'find work', pool: 'bake with anyone'})[e.other.way] ?? 'do better'}: ${e.other.no}.` : '';
        if (over) return `${cap(over)} ${S.P(e.by, 0)} ${act}.`;
        if (need && word) return `${cap(sub)} ${need}${word.startsWith(sub) ? ` and ${word.slice(sub.length + 1)}` : `, and ${word.replace(`told ${S.N(e.by)} `, `told ${S.P(e.by, 1)} `)}`}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        if (need) return `${cap(sub)} ${need}${e.want.coin < 40 ? ` and ${e.want.coin ? amount('coin', e.want.coin) : 'no coin'}` : ''}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        if (word) return `${cap(word)}. ${cap(S.P(e.by, 0))} ${act}.${out}`;
        return `${cap(sub)} ${act}.`;
    }
    case 'drop': { const b = BECAUSE({...S, name: () => sub}, e); return b ? `${cap(b)}, so ${b.startsWith(sub) ? S.P(e.by, 0) : sub} gave that up.` : ''; }
    case 'refuse': { const w = noWhy(S, e), to = S.called === undefined || S.called === e.to ? S.P(e.to, 1) : S.N(e.to); return e.kind === 'raid' ? `${cap(S.N(e.by))} would not go${w ? `: ${w}` : ''}.` : `${cap(S.N(e.by))} told ${to} no${w ? `; ${w}` : ''}.`; }
    case 'agree': return e.kind === 'raid' ? `${cap(S.N(e.by))} said yes${e.why === 'food' ? `, being hungry ${self(S, e.by)}` : e.why === 'tie' && e.who && e.who !== e.to ? ` because of ${S.N(e.who)} and ${grudge(e.over)}` : ''}.` : ['hire', 'pool'].includes(e.kind) ? '' : `${cap(S.N(e.by))} said ${S.P(e.by, 0)} would come and help.`;
    case 'backed': return `On the night, ${S.N(e.by)} would not go through with it.`;
    case 'missing': return `${cap(sub)} counted the larder in the morning and came up ${amount(e.g, e.n)} short. ${e.who ? `${cap(S.P(e.by, 0))} thought of ${S.N(e.who)} first, ${e.why?.k === 'hungry' ? `having ${e.why.from && e.why.from !== 'eyes' ? `heard from ${S.N(e.why.from)}` : 'seen'} that ${S.P(e.who, 0)} went without supper` : e.why?.k === 'before' ? 'because of the last time' : `for no better reason than ${grudge(S.over(e.by, e.who))}`}.` : `${cap(S.P(e.by, 0))} had nobody to blame for it.`}`;
    case 'broke': return e.kind === 'loan' ? `The day came for ${S.N(e.by)} to give ${S.N(e.to)} back ${amount(e.g, e.n)}, and it went by without a word.` : `${cap(S.N(e.by))} did not pay the watch ${S.P(e.by, 2)} ${amount(e.g, e.n)}${e.had < e.n ? `, having ${e.had ? amount(e.g, e.had) : 'none'} in the house` : ''}, and ${S.N(e.to)} stopped walking past ${S.P(e.by, 2)} door at night.`;
    case 'hungry': return e.n > 1 ? `${cap(sub)} had now gone ${num(e.n)} nights without supper.` : `${cap(sub)} went to bed without supper.`;
    case 'hurt': return `The old wound in ${poss(S.N(e.by))} leg opened on the night round, and the watch kept to the well and the gate.`;
    case 'late': return 'The Town cart did not come on its day.';
    case 'poor': return 'Rats got into the field and took half of what was standing.';
    case 'stalled': return `${cap(e.name)} stopped.`;
    case 'cart': return '';
    case 'sat': return `${cap(sub)} ${larder(e.want) ?? 'was worried'} and stayed where ${S.P(e.by, 0)} ${was(S, e.by)}${e.no ? `: ${e.no}` : ''}.`;
    case 'fail': switch (e.way) {
        case 'steal': return e.no === 'awake' ? `${cap(S.N(e.x))} was ${e.sat ? 'sitting up' : 'there and awake'}. ${cap(S.N(e.by))} said something about a walk and went home with nothing.` : e.no === 'bare' ? `There was nothing there to take.` : e.no === 'unanswered' ? '' : '';
        case 'raid': return e.no === 'stood' ? `${cap(S.N(e.x))} stood in the doorway and did not move. ${cap(sub)}${e.with?.length ? ` and ${list(e.with.map(S.N))}` : ''} went home with nothing, and everyone inside knew their faces.` : e.no === 'unanswered' ? `${cap(sub)} stood outside ${S.homeName(o.h)} until the cold got to ${him}, and left.` : '';
        case 'undercut': return `Nobody at the well wanted any.`;
        case 'slander': return `${cap(S.N(e.y))} did not believe a word of it, and thought less of ${him}.`;
        case 'dissuade': return e.no === 'unmoved' ? `${cap(S.P(e.x, 0))} heard ${him} out and did not say yes.` : '';
        case 'dream': return e.no === 'short' ? `There was not ${e.g} enough for it, so ${sub} put it off.` : e.no === 'refused' ? `${cap(S.N(e.x))} said not this week.` : '';
        default: return e.no === 'refused' && e.over ? `${cap(S.N(e.x))} would not serve ${him}, over ${grudge(e.over)}.` : e.no === 'away' ? `${cap(sub)} could not find ${x ?? (o.x ? S.N(o.x) : 'anyone')} in.` : e.no === 'bare' && e.way === 'buy' ? `${cap(sub)} went to ${S.homeName(o.h)} for ${o.g} and there was none left.` : '';
    }
    case 'done': switch (e.way) {
        case 'borrow': return `${cap(x)} let ${him} have ${amount(e.g, e.n)}${e.free ? ' and would not hear of being paid back' : ', to be paid back in a week'}.`;
        case 'beg': return `${cap(x)} gave ${him} ${amount(e.g, e.n)}.`;
        case 'hire': return e.n ? `${cap(sub)} worked the half day for ${x} and came home with ${amount(e.g, e.n)}.` : `${cap(sub)} worked the half day for ${x}, who had nothing left to pay ${him} with.`;
        case 'pool': return `They baked together, and ${sub} took ${amount('bread', e.n)} home.`;
        case 'steal': return `${cap(sub)} came away with ${amount(o.g, e.n)}. ${e.seen?.length ? `${cap(list(e.seen.map(S.N)))} had heard the latch and saw who it was.` : 'Nobody woke.'}`;
        case 'raid': return `${e.with?.length ? `${cap(list([e.by, ...e.with].map(S.N)))} went through the door together` : `${cap(sub)} went in alone`}${e.past?.length ? `, past ${list(e.past.map(S.N))},` : ''} and carried off ${amount(o.g, e.n)}.`;
        case 'undercut': return `${cap(list(e.to.map(S.N)))} bought ${num(e.n)} between them.`.replace(/^(\S+) bought (\S+) between them/, '$1 bought $2');
        case 'slander': return `${cap(S.N(e.y))} heard that ${S.N(e.x)} gave short weight, and believed it. It was not true.`;
        case 'give': return `${cap(sub)} took ${amount(e.g, e.n)} round to ${x}, who had gone without.`;
        case 'warn': return `${cap(sub)} told ${x} what was coming.`;
        case 'dissuade': return `${cap(S.P(e.x, 0))} listened.`;
        case 'guard': return '';
        case 'sorry': return e.back ? `${cap(sub)} carried ${amount(e.g, e.back)} back to ${x} and said where they had been.` : e.did ? `${cap(sub)} went to ${x} and owned up to it.` : `${cap(sub)} went to ${x} and said sorry about ${grudge(e.over)}.`;
        case 'tend': return `${cap(sub)} cleaned the wound in ${poss(x)} leg and tied it properly.`;
        case 'mend': return `${cap(sub)}${e.x ? ` and ${S.N(e.x)}` : ''} got ${e.name} ${e.stopped ? 'turning again' : 'running true'}.`;
        case 'sell': return e.swap ? `${cap(e.x ? S.N(e.x) : 'the mill')} had no coin to pay for ${poss(sub === S.P(e.by, 0) ? S.N(e.by) : sub)} ${e.g}, so ${S.P(e.by, 0)} took ${amount('bread', e.swap)} for it instead.` : `The Town cart was paying ${e.c} coins a loaf${e.shop ? ` against ${e.shop} at the shop` : ''}. ${cap(sub)} sold it ${amount('bread', e.n)} and left the shelf bare.`;
        case 'reprice': return e.c > e.was ? `${cap(sub)} put ${e.g} up from ${e.was} coins to ${e.c}.` : `${cap(sub)} brought ${e.g} down from ${e.was} coins to ${e.c}.`;
        case 'repay': return `${cap(sub)} paid ${x} back ${amount(e.g, e.n)}${e.late ? ', late' : ''}.`;
        case 'dream': return e.part ? '' : `${cap(sub)} ${e.does}${e.with?.length ? `, with ${list(e.with.map(S.N))}` : ''}.`;
        case 'ration': return ''; case 'buy': return `${cap(sub)} bought ${amount(o.g, e.n)} at ${e.c} coins.`;
        default: return '';
    }
    default: return '';
    }
}
export {larder};
