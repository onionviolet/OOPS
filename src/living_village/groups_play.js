// The player and groups. Everything here is an act on something real: a person asked to their face, a loaf put in the
// box or taken out of it, coin in somebody's hand, a thing told to somebody who had not heard. What comes of it is decided
// by the people it is done to, by the same question they would be asked by anybody. There is no group to attack, only that.
// Like people.js, each call returns ops: apply them with applyEngineOps(engine, ops, 'player').

import {G_PACK, Gather} from './groups.js';
import {stakeOf} from './groups_ways.js';
import {answeredAt} from './groups_doings.js';
import {PACKS} from './vocabulary.js';
import {cap, list} from './word.js';
import {EVERY, groupsOf, hourWords, speaker} from './groups_say.js';

const ME = 'player', worldOf = x => x.world ?? x, clamp = (n, a, b) => n < a ? a : n > b ? b : n;
/** The same bookkeeping the law uses, over a settled world. */
function from(x) {
    const w = worldOf(x), get = id => w.holders[id];
    const G = new Gather({clock: w.clock, state: id => structuredClone(get(id)?.state[G_PACK] ?? null), has: (id, q) => q in (get(id)?.quantities ?? {}), amount: (id, q) => get(id).quantities[q] ?? 0,
        placeOf: id => get(id)?.place ?? id, holder: id => get(id)});
    // Nothing else waits on this: the law picks it up at the next minute.
    G.over = () => { const out = [...G.ops, {op: 'state', holder: 'v.groups', value: G.S}]; if (G.told) out.push({op: 'state', holder: 'v.groups.told', value: G.told}); out.push({op: 'set', holder: 'v.groups', quantity: 'wake', amount: w.clock + 1, source: 'wake'}); return [...out.map(o => o.op === 'state' ? {...o, pack: G_PACK} : o), ...G.pub]; };
    return G;
}
/** Up past bed because of a knock, an errand or a night watch is up all the same. */
const up = (G, p) => { const m = G.view.holder(p)?.state[PACKS.people]; return G.awake(p) || !!m && (m.woke > G.now || !!m.busy || !!m.plan?.up); };
const near = (G, p) => { if (!G.npc(p) || G.at(p) !== G.at(ME) || !up(G, p)) throw new Error(`${G.S.who[p]?.name ?? p} is not here to talk to.`); return p; };
const group = (G, id) => { const g = G.group(id); if (!g) throw new Error('There is no such group now.'); return g; };
const own = (G, g) => { if (!g.stakes[ME]) throw new Error('You are not one of them.'); return g; };

/** What somebody is waiting for your answer to. Nothing happens while it waits. */
export function groupWaiting(x) {
    const {S} = groupsOf(x); if (!S) return []; const L = speaker(S);
    return S.door.map(w => {
        const g = S.list.find(r => r.id === w.g) ?? S.ideas.find(r => r.id === w.i); if (!g) return null;
        const he = L.P(w.by, 0), N = cap(L.N(w.by)), has = he === 'they' ? 'have' : 'has', ins = Object.keys(g.stakes).filter(p => p !== w.by && p !== ME).map(L.N), kinds = g.customs.map(c => c.k);
        if (w.kind === 'levy') return {...w, who: L.N(w.by), text: `${N} is at the door for ${g.name.words}. ${cap(he)} would like ${L.amount('coin', w.n)}${w.hard ? `, and ${he} ${has} pointed out that some nights nobody is watching this door` : ', for the nights'}.`, ways: [{id: 'pay', label: `Pay the ${L.amount('coin', w.n)}`}, {id: 'no', label: 'Say no'}]};
        if (w.kind === 'claim') return {...w, who: L.N(w.by), text: `${N} is at the door${ins.length ? `, with ${list(ins)}` : ''}. They want back ${L.amount(w.good, w.n)} for ${L.N(w.for)}.`, ways: [{id: 'yes', label: 'Give it back'}, {id: 'no', label: 'Say no, to all of them'}]};
        if (w.kind === 'bargain') return {...w, who: L.N(w.by), text: `${N} says nobody is paying ${w.was} coins. ${cap(he)} ${he === 'they' ? 'say' : 'says'} ${w.n}, or you can keep it.`, ways: [{id: 'yes', label: `Come down to ${w.n}`}, {id: 'no', label: `Hold at ${w.was}`}]};
        const what = {pot: 'a box: put in what you can, take what you need', tab: 'a page, with who has lent what to whom written on it', turns: 'all of them doing a day at each one’s place, turn about', oven: 'one oven between them: bring flour, take bread', claim: `going round to ${L.N(g.x ?? w.by)} to ask for what was taken`, bargain: `not paying ${L.N(g.x ?? w.by)} until the price comes down`, supper: 'supper together', watch: 'taking turns to sit up at night', take: `going to get bread from somebody who has it`, shun: `having nothing more to do with ${L.N(g.x ?? kinds[0])}`, omen: 'giving a loaf away whenever things go wrong'}[kinds[0]];
        return {...w, who: L.N(w.by), text: `${N} wants to know if you would come in on something: ${what}${g.meet ? `, ${EVERY(g.meet.every)} ${hourWords(g.meet.mod, S)} at ${L.place(g.meet.place)}` : ''}. ${ins.length ? `${cap(list(ins))} ${ins.length > 1 ? 'have' : 'has'} said yes.` : 'Nobody else has said yes yet.'}`, ways: [{id: 'yes', label: 'Say yes'}, {id: 'no', label: 'Say no'}]};
    }).filter(Boolean);
}
export function answerGroup(x, id, choice) {
    const G = from(x), w = G.S.door.find(r => r.id === id); if (!w) throw new Error(`Nothing called ${id} is waiting.`);
    G.S.door = G.S.door.filter(r => r !== w); const g = G.group(w.g) ?? G.S.ideas.find(i => i.id === w.i);
    if (!g) return G.over();
    if (w.kind === 'levy') {
        if (!['pay', 'no'].includes(choice)) throw new Error(`${choice} is not one of the ways to answer that.`);
        G.needBox(g); const n = choice === 'pay' ? G.move(`h.${G.home(ME)}`, g.box, 'coin', w.n, w.hard ? 'to be left alone' : 'for the watch') : 0;
        G.log(g, n ? 'paid' : 'unpaid', 5, {by: ME, to: w.by, h: G.home(ME), n: n || w.n, asked: w.n, hard: w.hard, why: null}); G.recount(g);
        const c = G.custom(g, 'levy'); if (c && !n) c.off = [...new Set([...(c.off ?? []), G.home(ME)])];
    } else if (w.kind === 'claim' || w.kind === 'bargain') {
        if (!['yes', 'no'].includes(choice)) throw new Error(`${choice} is not one of the ways to answer that.`);
        answeredAt(G, g, {what: w.kind, by: w.by}, {pro: null, con: null}, choice === 'yes');
    } else if (choice === 'yes') join(G, g, w.by);
    else if (choice === 'no') G.log(G.group(w.g) ?? null, 'declined', 3, {by: ME, to: w.by, want: g.w, x: g.x, why: null, ...(w.i ? {i: w.i} : {})});
    else throw new Error(`${choice} is not one of the ways to answer that.`);
    return G.over();
}
function join(G, g, by) { g.stakes[ME] = {since: G.now, v: 1, why: null, put: 0, got: 0, sat: 0, miss: 0, cold: 0}; if (g.name) G.log(g, 'joined', 4, {by: ME, to: by, x: g.x, why: null, gw: g.customs[0]?.k}); }

/** What the player can do to a group. `act.do`:
 *  join {id, to}: ask a member to their face to be let in.   leave {id}.
 *  put {id, g, n}, take {id, g, n}: the box, where it stands. Whoever is there sees it. If nobody is, whoever minds the box will be asked.
 *  propose {id, k: 'supper'|'levy'|'lean'|'take'|'watch'|'pot'|'end', ...}: at their meeting; they weigh it, and you, like anything else.
 *  offer {id, to, n}: coin in a member's hand to walk away from it.
 *  tell {id, to, about}: something you know they did, to somebody who has not heard.
 *  raise {want, x?}: say out loud what you and others have been doing, as anybody might.   sit {id, h}: a night at a door. */
export function playerGroup(x, a) {
    const G = from(x), S = G.S;
    if (a.do === 'raise') {
        const c = G.habit(a.want).find(c => c.ps.includes(ME) && (a.x ?? null) === (c.x ?? null)); if (!c) throw new Error('There is nothing you and the others have been doing that would answer to that.');
        const idea = {id: `i${S.next++}`, w: a.want, x: a.x ?? null, by: ME, at: G.now, ps: c.ps, did: c.kindOf ?? null, rows: c.rows.slice(-5), cause: c.cause ?? null, stakes: {}, customs: [], tried: {[ME]: G.now}}; idea.customs = [G.firstCustom(idea)]; idea.kind = idea.customs[0].k; S.ideas = [...S.ideas, idea]; idea.rows = structuredClone(idea.rows); join(G, idea, ME);
        for (const p of c.ps.filter(p => G.npc(p) && G.at(p) === G.at(ME) && G.awake(p))) { idea.tried[p] = G.now; G.ask(p, ME, 'start', stakeOf(G, idea, p, idea.customs, c.ps), {i: idea.id}); }
        return G.over();
    }
    const g = group(G, a.id), here = p => G.at(p) === G.at(ME), box = () => { if (!g.box || G.view.placeOf(g.box) !== G.at(ME)) throw new Error('The box is not here.'); return g.box; };
    const seen = () => G.members(g).filter(p => G.npc(p) && here(p) && G.awake(p));
    switch (a.do) {
    case 'join': { const p = near(G, a.to); if (!g.stakes[p]) throw new Error('They are not one of them.'); const ill = (S.heard[p]?.[ME] ?? []).length; G.ask(p, ME, 'let in', {to: {[ME]: 8}, dream: ill ? -6 : 1, ...(g.customs.some(c => ['take', 'lean'].includes(c.k)) ? {hurt: 6} : {})}, {g: g.id}); break; }
    case 'leave': own(G, g); G.leave(g, ME, {k: 'own'}); break;
    case 'put': { const n = G.move(`h.${G.home(ME)}`, box(), a.g, a.n, 'put in'); if (!n) throw new Error('You have none to put in.'); for (const b of [a.g]) g.count[b] = (g.count[b] ?? 0) + n; if (g.stakes[ME]) g.stakes[ME].put += n; g.follow[ME] = (g.follow[ME] ?? 0) + (seen().length ? 2 : 0); const p = seen()[0]; G.log(g, 'gave box', 4, {by: ME, good: a.g, n, ...(p ? {deed: G.deed(g, {k: 'gave', by: ME, to: p, g: a.g, n})} : {})}); break; }
    case 'take': {
        const eyes = seen(), n = G.move(box(), `h.${G.home(ME)}`, a.g, a.n, 'out of the box'); if (!n) throw new Error('There is none in it.');
        G.log(g, 'robbed', eyes.length ? 7 : 6, {by: ME, good: a.g, n, seen: eyes, ...(eyes.length ? {} : {secret: 1})});
        if (eyes.length) { G.recount(g); for (const p of eyes) G.sworn(p, {of: ME, l: -4, t: -4, why: 'what you took out of the box'}); if (g.stakes[ME]) { delete g.stakes[ME]; g.barred.push(ME); } }
        break;                          // unseen, the count is wrong at the next meeting and somebody else was minding it
    }
    case 'propose': {
        own(G, g); const inn = seen(); if (inn.length < 1 || G.at(ME) !== g.meet.place) throw new Error('There is nobody here to put it to.');
        if (g.stage) throw new Error('They are in the middle of something. Wait a minute.');
        const c = {k: a.k, by: ME, since: G.now, times: 0};
        if (a.k === 'levy') Object.assign(c, {n: clamp(a.n ?? 20, 1, 60), from_: a.from, paid: [], off: []}); if (a.k === 'lean') Object.assign(c, {n: G.custom(g, 'levy')?.n ?? 20, on: a.on}); if (a.k === 'shun') { c.x = a.x; }
        if (!['supper', 'levy', 'lean', 'take', 'watch', 'pot'].includes(a.k) || G.custom(g, a.k)) throw new Error('They already do, or never could.');
        G.propose(g, c, [...inn, ME]); break;
    }
    case 'offer': {
        const p = near(G, a.to); if (!g.stakes[p]) throw new Error('They are not one of them.'); if (G.has(G.home(ME), 'coin') < a.n) throw new Error('You have not got that much.');
        G.ask(p, ME, 'offer', {goods: {coin: a.n}, stand: -6, wrong: 6, to: Object.fromEntries(G.members(g).filter(q => q !== p && q !== ME && G.home(q) !== G.home(p)).map(q => [q, -4]))}, {g: g.id, n: a.n}, stakeOf(G, g, p)); break;
    }
    case 'tell': {
        const p = near(G, a.to), e = G.book().list.find(r => r.id === a.about && r.g === g.id); if (!e || e.secret && e.by !== ME) throw new Error('You do not know anything of the kind.');
        if (!g.stakes[ME] && !(S.heard[ME]?.[g.id] ?? []).some(r => r[0] === e.deed || r[0] === e.id)) throw new Error('You have not heard that yourself.');
        const ill = ['paid', 'custom', 'dipped', 'found out', 'robbed'].includes(e.k) && (e.hard || ['levy', 'lean', 'take'].includes(e.c) || e.k !== 'paid'), who = e.k === 'paid' ? e.to : e.by;
        G.hears(p, g.id, e.id, ill ? -1 : 1); if (who && who !== p) G.sworn(p, {of: who, l: ill ? -2 : 1, t: ill ? -2 : 1, why: ill ? `what ${g.name.words} had been doing` : 'what was said of them'});
        if (ill) S.sore = [...S.sore, {at: G.now, k: e.k === 'paid' ? 'leaned' : 'told', x: who, id: e.id, g: 'coin', n: e.n ?? 0, ps: [p]}];
        G.log(g, 'exposed', 6, {by: ME, to: p, about: e.id}); break;
    }
    case 'sit': { own(G, g); if (!G.custom(g, 'watch') || S.houses[a.h]?.at !== G.at(ME) || G.mod < 1200) throw new Error('Not here, and not now.'); g.nights++; g.stakes[ME].sat++; g.follow[ME] = (g.follow[ME] ?? 0) + 2; g.doors = [...new Set([...(g.doors ?? []), a.h])]; G.log(g, 'sat', 4, {by: ME, to: a.h, n: g.nights}); break; }
    default: throw new Error(`You cannot ${a.do} a group.`);
    }
    return G.over();
}
