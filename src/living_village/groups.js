// Groups: what people were already doing together, once somebody says it out loud. This pack hears what people did and
// said (plans, deeds, word), and when the same few keep acting on one want, one of them proposes it to the others. Each
// is asked, answers with their own mind (groups_people.js), and holds a stake: their own reason, weighed again at every
// meeting. There is no member list apart from the stakes, no health number and nothing that keeps a group going: when
// fewer than two people still want it, it is over that same evening. Goods sit in a real box in a real place.
// Laws here name nobody. One record holder, woken by the clock or by what people do, so a far Village costs a few stops a day.
import {KINDS, PACKS, QUANTITIES, stock} from './vocabulary.js';
import {DAY, FOOD, SHORT, WANTS, foodDays, stakeOf} from './groups_ways.js';
import {HABITS, goesRound, mostly} from './groups_ways.js';
import {DOINGS, answeredAt, askAt} from './groups_doings.js';
import {insultFor, nameFor} from './groups_names.js';

export const G_PACK = PACKS.groups, REC = 'v.groups', TOLD = 'v.groups.told';
const NEVER = 1_000_000_000, LOG = 160, CALL = 80, BOX = ['bread', 'flour', 'grain', 'coin'];
// When people are where, for a scene that says nothing of it. The same shape a scene's `day` has.
const HOURS = {slots: {day: [[0, 'sleep'], [360, 'home'], [390, 'work'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1290, 'sleep']], night: [[0, 'watch'], [360, 'sleep'], [690, 'home'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1260, 'watch']]}, noon: [725, 765]};
const at_ = (rows, t) => rows.findLast(r => r[0] <= t)[1];
const WAKE = Object.freeze({id: 'wake', unit: 'minute', min: 0, max: NEVER});
const K = Object.freeze({ask: 'group.ask', answer: 'group.answer', sworn: 'group.sworn', duty: 'group.duty'});
const HEARD = [KINDS.planned, KINDS.done, KINDS.seen, KINDS.told, K.answer];
const GIVING = ['gave', 'fed', 'lent'], SORE = ['dear', 'away', 'kept', 'short', 'broke', 'undercut', 'raided', 'stole', 'slander', 'refused'], FEAR = ['missing', 'stole', 'raided', 'means'], TROUBLE = ['late', 'poor', 'stalled'];
const WORD = [...new Set([...FEAR, ...SORE, ...TROUBLE])], SEEN = [...new Set([...WORD, ...GIVING, 'pooled', 'helped', 'stood', 'warned', 'hungry', 'sorry', 'amends'])];      // the only deeds and word a group could come of
const uniq = xs => [...new Set(xs)], clamp = (n, a, b) => n < a ? a : n > b ? b : n;

/** Adds the groups' two records to a scene. Who is who is copied in, so nothing here reads another pack's state. */
export function withGroupRecord(scene, view = 'v.people') {
    const at = id => scene.holders.find(h => h.id === id), of = tag => scene.holders.filter(h => h.tags?.includes(tag)), st = h => h.state[view];
    const who = Object.fromEntries(of('v.person').map(h => { const m = st(h); return [m.id, {h: m.h, name: m.name, they: m.they, keeps: m.keeps, tr: m.tr}]; }));
    const houses = Object.fromEntries(of('v.house').map(h => { const {id, name, at, members, mouths, loaf, oven, beyond, player, works} = st(h); return [id, {name, at, members, mouths, loaf, oven: !!oven, sellsBread: !!st(h).sells?.bread, beyond: !!beyond, player: !!player, works: (works ?? []).filter(w => !w.tool)}]; }));
    const sc = st(at('v.scene') ?? {state: {}}) ?? {}, own = p => { const h = at(p); return h && st(h)?.name; };
    const state = {next: 1, nouns: Object.fromEntries(Object.entries({meet: own('lane'), field: own('field'), cart: Object.values(houses).find(h => h.beyond)?.name, ...sc.nouns}).filter(([, v]) => v)), day_: {slots: sc.day?.slots ?? HOURS.slots, noon: sc.day?.noon ?? HOURS.noon}, who, houses, places: Object.fromEntries(scene.holders.filter(h => h.kind === 'place').map(h => [h.id, st(h)?.name ?? h.id])),
        field: of('v.field')[0]?.id ?? null, tools: of('v.tool').map(h => h.id), acts: [], open: {}, seen: {}, fear: [], sore: [], trouble: [], signs: [], luck: [], asks: {}, no: {}, ideas: [], list: [], past: [], jobs: [], door: [], heard: {}, saw: {}};
    const place = at('v.annals')?.place ?? scene.holders.find(h => h.kind === 'place').id;
    return {...scene, holders: [...scene.holders,
        {id: REC, kind: 'thing', place, tags: ['v.groups'], quantities: {wake: (scene.clock ?? 0) + state.day_.noon[0] + 15}, state: {[G_PACK]: state}},
        {id: TOLD, kind: 'thing', place, tags: ['v.record'], quantities: {}, state: {[G_PACK]: {next: 1, list: [], talk: []}}}]};
}

export class Gather {
    constructor(view) { this.view = view; this.now = view.clock; this.S = view.state(REC); this.sums = new Map(); this.ops = []; this.pub = []; this.told = null; }
    get day() { return Math.floor(this.now / DAY); }
    get mod() { return this.now % DAY; }
    home(p) { return this.S.who[p]?.h; }
    at(p) { return this.view.placeOf(p); }
    npc(p) { return this.S.who[p].keeps !== 'player'; }
    local(p) { return !this.S.houses[this.home(p)].beyond; }
    people() { return Object.keys(this.S.who).filter(p => this.local(p)); }
    slots(p) { return this.S.day_.slots[this.S.who[p].keeps === 'night' ? 'night' : 'day']; }
    awake(p) { return !this.npc(p) || at_(this.slots(p), this.mod) !== 'sleep'; }
    /** The hour everybody is about, the hour they are home, and the last of the evening. */
    get noon() { return this.S.day_.noon[0] + 15; }
    get eve() { return this.S.day_.slots.day.findLast(r => r[1] === 'home')[0]; }
    get night() { const r = this.S.day_.slots.day.findLast(r => r[1] === 'sleep'); return r[0] || DAY - 10; }
    /** The next time people go to work after they have met. */
    nextWork() { const r = this.S.day_.slots.day.find(r => r[1] === 'work' && r[0] > this.mod); return r && r[0] + 230 < this.night ? this.day * DAY + r[0] + 5 : (this.day + 1) * DAY + this.S.day_.slots.day.find(r => r[1] === 'work')[0] + 5; }
    amt(id, g) { const q = stock(g); return this.view.has(id, q) ? this.view.amount(id, q) + (this.sums.get(`${id}|${q}`) ?? 0) : this.sums.get(`${id}|${q}`) ?? 0; }
    has(h, g) { return this.amt(`h.${h}`, g); }
    boxed(g, good) { return g.box ? this.amt(g.box, good) : 0; }
    days(p) { const h = this.home(p); return foodDays(this.S.houses[h], g => this.has(h, g)); }
    short(p) { return this.days(p) < SHORT; }
    /** What a person could put in without going short: a loaf, or the flour for one. */
    spare(p) { const h = this.home(p), H = this.S.houses[h]; return this.days(p) < 40 + Math.floor(10 / Math.max(1, H.mouths)) ? null : this.has(h, 'bread') >= H.mouths + 1 ? ['bread', 1] : H.oven && this.has(h, 'flour') >= 3 * H.loaf * H.mouths ? ['flour', H.loaf] : H.oven && this.has(h, 'grain') >= 8 * H.loaf * H.mouths ? ['grain', 2 * H.loaf] : null; }
    fears() { return this.S.fear.filter(f => this.now - f.at < 12 * DAY); }
    troubled() { return this.S.trouble.find(t => !t.over) ?? null; }
    group(id) { return this.S.list.find(g => g.id === id); }
    members(g) { return Object.keys(g.stakes); }
    heads(g) { return uniq(this.members(g).map(p => this.home(p))).length; }
    custom(g, k) { return g.customs.find(c => c.k === k); }

    // ---- what goes out ----
    publish(kind, place, by, detail) { this.pub.push({op: 'publish', kind, place, by, detail}); }
    ask(p, by, what, fx, ctx = {}, or = null) { const id = `q${this.S.next++}`; this.S.asks[id] = {to: p, by, what, at: this.now, ...ctx}; this.publish(K.ask, this.at(p), by, {id, to: p, by, what, fx, ...(or ? {or} : {})}); }
    sworn(to, row) { if (this.npc(to)) this.publish(K.sworn, this.at(to), to, {to, ...row}); }
    duty(to, row) { this.publish(K.duty, this.at(to), to, {to, ...row}); }
    /** A thing everybody can see somebody do. People there learn it, and it travels as word from then on. */
    deed(g, row) {
        const id = `dg${this.S.next++}`, pl = this.at(row.by), good = ['fed', 'gave', 'stood', 'helped', 'done'].includes(row.k) ? 1 : -1;
        this.publish(KINDS.seen, pl, row.by, {deed: {id, at: this.now, pl, from: 'eyes', sure: 96, ...row}});
        this.S.seen[id] = {k: row.k, by: row.by, to: row.to ?? null, at: this.now, g: g.id, good};
        for (const p of this.people()) if (this.at(p) === pl && this.awake(p)) this.hears(p, g.id, id, good);
        return id;
    }
    hears(p, gid, id, good) { const row = (this.S.heard[p] ??= {})[gid] ??= []; if (!row.some(r => r[0] === id)) row.push([id, good]); if (row.length > 6) row.shift(); }
    move(from, to, g, n, why) {
        n = Math.min(n, this.amt(from, g)); if (n <= 0) return 0;
        for (const [id, d] of [[from, -n], [to, n]]) {
            const q = stock(g), key = `${id}|${q}`; this.sums.set(key, (this.sums.get(key) ?? 0) + d);
            this.ops.push({op: 'add', holder: id, quantity: q, amount: d, source: why});
            if (id.startsWith('h.')) this.publish(KINDS.goods_moved, this.view.placeOf(id), 'group', {h: id.slice(2), g, n: d, why});
        }
        return n;
    }
    book() { return this.told ??= this.view.state(TOLD); }
    log(g, k, w, row = {}) {
        if (w < 2) return null;                                        // nobody would ever be told it
        const b = this.book(), id = `ge${b.next++}`;
        b.list.push({id, at: this.now, w, k, g: g?.id ?? null, kd: g?.kind ?? null, name: g?.name ?? null, ...row});
        if (b.list.length > LOG) b.list.splice(b.list.reduce((k, r, j) => j < LOG / 2 && r.w < b.list[k].w ? j : k, 0), 1);
        if (g) g.last = id;
        return id;
    }
    say(s, l, k, row = {}) { const b = this.book(); if (b.talk.some(r => r.s === s && r.k === k && this.now - r.at < DAY)) return; b.talk = [...b.talk, {at: this.now, place: this.at(s), s, l, k, ...row}].slice(-24); }

    // ---- what comes in ----
    listen() {
        const S = this.S, rows = [];
        for (const pl of Object.keys(S.places)) { const box = this.view.state(pl); if (!box?.heard?.length) continue; for (const r of box.heard) rows.push({...r, pl}); this.ops.push({op: 'state', holder: pl, value: null}); }
        rows.sort((a, b) => a.at - b.at || a.i - b.i);
        for (const r of rows) this.hear(r);
        const keep = (xs, d) => xs.filter(x => this.now - x.at < d * DAY);
        S.acts = keep(S.acts, 16).slice(-60); S.fear = keep(S.fear, 14).slice(-20); S.sore = keep(S.sore, 15).slice(-40); S.signs = keep(S.signs, 5).slice(-10);
        for (const m of [S.open, S.seen]) for (const k in m) if (this.now - m[k].at > 14 * DAY) delete m[k];
    }
    hear(r) {
        const S = this.S;
        if (r.t === 'plan') { S.open[r.id] = {at: r.at, by: r.by, way: r.way, h: r.h}; return; }
        if (r.t === 'done') { const o = S.open[r.id]; delete S.open[r.id]; if (r.way === 'guard' && r.good && o?.h) { this.act('safety', 'sat', r, [r.by, ...S.houses[o.h].members.slice(0, 1)], {by: r.by, to: o.h}); this.sat({by: r.by, to: o.h}); } return; }
        if (r.t === 'answer') return this.answered(r);
        if (r.t === 'told') {
            const d = S.seen[r.about]; if (d?.g) { this.hears(r.by, d.g, r.about, d.good); this.hears(r.to, d.g, r.about, d.good); return; }
            for (const row of [...S.fear, ...S.sore, ...S.trouble]) if (row.id === r.about) row.ps = uniq([...row.ps, r.by, r.to]).filter(p => S.who[p] && this.local(p));
            return;
        }
        const d = r.d;
        const known = x => S.who[x] ? [x] : S.houses[x]?.members ?? [];
        if ((GIVING.includes(d.k) && FOOD.includes(d.g)) || ['pooled', 'helped'].includes(d.k)) this.act('food', d.k, r, [d.by, d.to], {by: d.by, to: d.to, g: d.g, n: d.n});
        if (['stood', 'warned'].includes(d.k)) this.act('safety', d.k, r, [d.by, ...known(d.to)], {by: d.by, to: d.to});
        if (d.k === 'raided' && d.with?.length) this.act('taking', 'raided', r, [d.by, ...d.with], {by: d.by, to: d.to, g: d.g, n: d.n});
        if (d.k === 'helped') for (const g of S.list) { const t = this.custom(g, 'turns'), u = this.custom(g, 'dun'); if (t?.host === d.to && g.stakes[d.by]) (t.came ??= []).push(d.by); if (u?.sent?.p === d.by && u.sent.y === d.to) this.worked(g, u); }
        if (['raided', 'stood'].includes(d.k)) this.went(d, r);
        if (FEAR.includes(d.k) && d.to) S.fear.push({at: r.at, k: d.k, h: S.houses[d.to] ? d.to : this.home(d.to), by: d.by, id: d.id, g: d.g, n: d.n, with: d.with ?? [], ps: known(d.to).filter(p => this.local(p))});
        if (TROUBLE.includes(d.k)) S.trouble.push({at: r.at, k: d.k, id: d.id, ps: (r.here ?? []).filter(p => this.npc(p) && this.local(p)), over: 0, was: d.k === 'stalled' ? this.soundness() : 0});
        if (d.by && GIVING.includes(d.k) && FOOD.includes(d.g)) S.signs.push({at: r.at, id: d.id, k: d.k, by: d.by, to: d.to, g: d.g, n: d.n});
        if (d.by && this.local(d.by) && SORE.includes(d.k) && (d.k !== 'refused' || this.plenty(this.home(d.by)))) S.sore.push({at: r.at, k: d.k, with: d.with ?? [], x: d.by, to: d.to ?? null, id: d.id, g: d.g, n: d.n, ps: d.to ? known(d.to) : (r.here ?? []).filter(p => this.home(p) !== this.home(d.by) && this.local(p))});
        if (d.k === 'hungry') S.saw[d.by] = r.at;
        if (['gave', 'fed', 'lent', 'sorry', 'amends'].includes(d.k)) for (const g of S.list) { const c = this.custom(g, 'shun'); if (c?.x === d.by && known(d.to).some(p => g.stakes[p])) c.amends = {k: d.k, to: d.to, g: d.g ?? null, n: d.n ?? null, at: r.at}; }
    }
    worked(g, u) {
        const t = this.custom(g, 'tab'), {p, y} = u.sent; u.sent = null; if (!t) return; const n = Math.min(2, t.owed?.[p] ?? 0, t.lent?.[y] ?? 0); if (!n) return;
        t.owed[p] -= n; t.lent[y] -= n; this.log(g, 'worked off', u.told ? 2 : 7, {by: p, to: y, n, left: t.owed[p]}); u.told = 1;
    }
    /** What was asked for and settled, one way or the other, is not asked for again. If they kept it, that is a new grievance, and everybody has it. */
    settled(g, c) {
        const S = this.S, mine = r => r.k === 'raided' || r.k === 'stole'; S.fear = S.fear.filter(f => !(mine(f) && f.by === c.x)); S.sore = S.sore.filter(r => !(mine(r) && r.x === c.x));
        if (!c.got && !c.bare) for (const p of this.members(g)) S.sore.push({at: this.now, k: 'kept', x: c.x, to: c.for, id: g.last, g: c.good, n: c.n, ps: [p]});
    }
    /** A group that takes, took: or somebody was standing in the door. */
    went(d, r) {
        for (const g of this.S.list) {
            const c = this.custom(g, 'take'), by = d.k === 'raided' ? d.by : c?.sent; if (!c || !g.stakes[by] || d.k === 'stood' && this.now - (c.sentAt ?? -NEVER) > 2 * DAY) continue;
            const x = this.S.who[d.to] ? d.to : this.S.houses[d.to]?.members[0]; c.dry = 0; if (d.k === 'raided') g.follow[by] = (g.follow[by] ?? 0) + 2;
            this.log(g, d.k === 'raided' ? 'took' : 'turned back', 8, {by, to: x, h: this.S.houses[d.to] ? d.to : this.home(d.to), with: (d.with ?? []).filter(p => p !== by), good: d.g ?? null, n: d.n ?? null, x: d.k === 'stood' ? d.by : null, first: c.took ? 0 : 1, when: r.at}); c.took = 1; g.hits = [...(g.hits ?? []), {to: x}].slice(-4);
            if (x && !g.stakes[x]) this.call(g, x, 'take');
        }
    }
    act(w, k, r, ps, row) { ps = uniq(ps).filter(p => p && this.S.who[p] && this.local(p)); if (ps.length > 1) this.S.acts.push({at: r.at, w, k, pl: r.pl, ps, ...row}); }
    plenty(h) { return this.has(h, 'bread') >= 6 || this.has(h, 'grain') + this.has(h, 'flour') >= 60; }
    soundness() { return this.S.tools.reduce((n, t) => n + this.view.amount(t, 'condition'), 0); }

    // ---- somebody says it out loud ----
    /** The people joined by shared acts, and the acts that join them. Two strangers with one trouble are not yet a group. */
    habit(w) {
        const S = this.S, W = WANTS[w], since = this.now - W.span * DAY, near = rows => rows.filter(r => r.at > since);
        if (w === 'luck') { const rows = near(S.luck), ps = uniq(rows.flatMap(r => r.ps)); return rows.length >= W.acts && ps.length >= W.heads ? [{rows, ps}] : []; }
        if (w === 'redress') return uniq(near(S.sore).map(r => r.x)).map(x => { const rows = near(S.sore).filter(r => r.x === x), ps = uniq(rows.flatMap(r => r.ps)).filter(p => this.home(p) !== this.home(x)); return {rows, ps, x}; }).filter(c => c.rows.length >= W.acts && c.ps.length >= W.heads && uniq(c.rows.flatMap(r => r.ps)).length >= W.heads);
        const comps = [];
        for (const r of near(S.acts).filter(r => r.w === w)) {
            const hit = comps.filter(c => c.ps.some(p => r.ps.includes(p)));
            for (const c of hit) comps.splice(comps.indexOf(c), 1);
            comps.push({rows: [...hit.flatMap(c => c.rows), r].sort((a, b) => a.at - b.at), ps: uniq([...hit.flatMap(c => c.ps), ...r.ps])});
        }
        if (w === 'safety') for (const c of comps) { const f = near(S.fear); c.ps = uniq([...c.ps, ...f.flatMap(r => r.ps)]); c.cause = f.at(-1); if (f.length < 2 && !f.some(r => r.k === 'raided' && r.by)) c.rows = []; }
        if (w === 'food') for (const c of comps) {
            // Somebody has to have gone without, or half of them be close to it. Kindness among the fed is only manners.
            const low = c.ps.filter(p => this.short(p)).length; if (!c.ps.some(p => this.now - (S.saw[p] ?? -NEVER) < 9 * DAY) && low * 2 < c.ps.length) c.rows = [];
            if (!goesRound(c.rows)) c.rows = c.rows.filter(r => r.k !== 'helped' || c.rows.some(q => q.k !== 'helped' && (q.by === r.by || q.to === r.by)));
            c.kindOf = c.rows.filter(r => r.k !== 'helped').length * 2 >= c.rows.length || !goesRound(c.rows) ? mostly(c.rows.filter(r => r.k !== 'helped')) : 'helped'; if (!c.kindOf) c.rows = [];
        }
        return comps.filter(c => c.rows.length >= W.acts && c.ps.length >= W.heads);
    }
    raise() {
        const S = this.S;
        for (const w of Object.keys(WANTS)) for (const c of this.habit(w)) {
            const same = x => x.w === w && (x.x ?? null) === (c.x ?? null);
            if (S.ideas.some(same) || S.list.some(o => same(o) || o.w === w && !o.x && !c.x || w === 'luck' && this.custom(o, 'omen')) || S.past.some(g => same(g) && this.now - g.ended.at < 20 * DAY) || this.now - (S.no[`${w} ${c.x ?? ''}`] ?? -NEVER) < 9 * DAY) continue;
            const n = p => c.rows.filter(r => r.ps.includes(p)).length * 4 + S.who[p].tr.mouth, by = c.ps.filter(p => this.npc(p)).sort((a, b) => n(b) - n(a) || (a < b ? -1 : 1))[0];
            if (!by) continue;
            const cause = w === 'safety' ? c.cause : w === 'food' ? S.trouble.filter(t => this.now - (t.over || this.now) < 5 * DAY).sort((a, b) => b.at - a.at)[0] ?? null : c.rows.at(-1);
            const idea = {id: `i${S.next++}`, w, x: c.x ?? null, by, at: this.now, ps: c.ps, did: c.kindOf ?? null, rows: c.kindOf ? [...c.rows.filter(r => HABITS[r.k] === HABITS[c.kindOf]).slice(-4), ...c.rows.filter(r => HABITS[r.k] !== HABITS[c.kindOf]).slice(-1)] : c.rows.slice(-5), cause: cause ? {k: cause.k, id: cause.id ?? null, at: cause.at, to: cause.to ?? cause.h ?? null, x: cause.x ?? cause.by ?? null, g: cause.g ?? null, n: cause.n ?? null} : null, stakes: {}, customs: [], tried: {}};
            idea.customs = [this.firstCustom(idea)]; idea.kind = idea.customs[0].k;
            // One of a kind at a time, and not the same again inside a month: people do not hold the same meeting twice.
            if ([...S.ideas, ...S.list].some(o => o.kind === idea.kind) || S.past.some(o => o.kind === idea.kind && this.now - o.ended.at < 28 * DAY && idea.kind !== 'claim')) continue;
            S.ideas.push(structuredClone(idea));                       // its own copy: what is still being said about those acts goes on without it
        }
    }
    firstCustom(i) { const c0 = i.cause, k = i.w === 'food' ? HABITS[i.did ?? mostly(i.rows)] ?? 'pot' : i.w === 'safety' && c0?.k === 'raided' && c0.x && this.S.who[c0.x] && !i.ps.includes(c0.x) ? 'claim' : i.w === 'redress' && mostly(i.rows) === 'dear' ? 'bargain' : i.w === 'redress' && ['raided', 'stole'].includes(mostly(i.rows)) ? 'claim' : WANTS[i.w].first, c = {k, since: this.now, times: 0, by: i.by}; if (k === 'shun') c.x = i.x; if (k === 'claim') { const r = i.w === 'redress' ? i.rows.findLast(r => ['raided', 'stole'].includes(r.k)) : c0; Object.assign(c, {x: r.x, for: this.S.who[r.to] ? r.to : this.S.houses[r.to].members[0], good: r.g ?? 'bread', n: Math.max(1, r.n ?? 1)}); i.x = c.x; } if (k === 'bargain') { const r = i.rows.findLast(r => r.k === 'dear'); Object.assign(c, {x: i.x, good: r.g, was: r.n, to_: Math.max(1, r.n - Math.max(1, Math.floor(r.n / 6))), no: 0}); } if (k === 'omen') Object.assign(c, {hits: i.rows.length, miss: 0, last: this.now, sign: i.rows.at(-1).sign}); return c; }
    /** Who else might want it: whoever took part, and anybody known to be in the same trouble. */
    maybe(g) {
        const S = this.S, knows = p => g.w === 'safety' && this.members(g).some(y => [...S.fear, ...S.sore].some(r => (r.x ?? r.by) === p && ['stole', 'raided', 'robbed', 'means'].includes(r.k) && r.ps.includes(y))), out = this.people().filter(p => p !== g.x && this.home(p) !== (g.x ? this.home(g.x) : null)), first = g.customs[0]?.k;
        return out.filter(p => !g.stakes[p] && !knows(p) && !g.barred?.includes(p) && this.now >= (g.gone?.[p] ?? 0) && (g.ps?.includes(p) || ({tab: () => this.short(p), turns: () => this.short(p), oven: () => this.days(p) < 30, claim: () => false, bargain: () => S.sore.some(r => r.x === g.x && r.ps.includes(p)), pot: () => this.short(p) || g.supper && this.spare(p), supper: () => true, watch: () => this.fears().some(f => f.h === this.home(p)), take: () => this.short(p) && !g.rows.some(r => this.home(r.to) === this.home(p) || r.to === this.home(p)), shun: () => S.sore.some(r => r.x === g.x && r.ps.includes(p)), omen: () => S.trouble.some(t => t.ps.includes(p))})[first]?.()));
    }
    court(g, what) {
        const S = this.S, yes = this.members(g);
        if (what === 'start' && !yes.length) { if (!(g.tried[g.by] > 0)) { g.tried[g.by] = this.now; this.ask(g.by, g.by, 'start', stakeOf(this, g, g.by, g.customs, g.ps), {i: g.id}); } return; }
        for (const p of this.maybe(g)) {
            if (this.now - (g.tried[p] ?? -NEVER) < 8 * DAY || Object.values(S.asks).some(q => q.to === p)) continue;
            const by = yes.find(y => this.npc(y) && this.at(y) === this.at(p) && this.awake(y));
            if (!by || !this.awake(p)) continue;
            g.tried[p] = this.now;
            if (!this.npc(p)) { this.knock({kind: 'join', by, g: what === 'join' ? g.id : null, i: what === 'start' ? g.id : null}); continue; }
            this.ask(p, by, what, stakeOf(this, g, p, g.customs, what === 'start' ? g.ps : []), what === 'start' ? {i: g.id} : {g: g.id});
        }
        // Nobody by the well today: one of them walks round to a door in the evening.
        const far = this.maybe(g).find(p => this.now - (g.tried[p] ?? -NEVER) >= 8 * DAY), by = yes.find(y => this.npc(y));
        if (far && by && !S.jobs.some(j => j.by === by)) this.visit(by, far, what, what === 'start' ? {i: g.id} : {g: g.id});
    }
    visit(by, to, what, ctx) {
        const at = this.S.houses[this.home(to)].at, t = (this.mod < this.eve - 80 ? this.day : this.day + 1) * DAY + this.eve + 35;
        this.S.jobs.push({by, to, at, t, what, ...ctx}); this.S.jobs.at(-1).call = Math.max(this.now, t - CALL);
    }
    jobs() {
        const S = this.S;
        for (const j of S.jobs) if (j.call && this.now >= j.call) { j.call = 0; if (this.npc(j.by)) this.duty(j.by, {way: 'meet', at: j.at, t: j.t}); }
        for (const j of S.jobs.filter(j => !j.call && this.now >= j.t + 2)) {
            S.jobs.splice(S.jobs.indexOf(j), 1);
            const g = j.g ? this.group(j.g) : S.ideas.find(i => i.id === j.i); if (!g) continue;
            if (j.what === 'dip') { this.dip(g, j); continue; }
            if (this.at(j.by) !== this.at(j.to) || !this.awake(j.to)) continue;
            if (j.what === 'levy') this.callOn(g, j); else if (j.what === 'claim' || j.what === 'bargain') askAt(this, g, j);
            else if (!g.stakes[j.to]) {
                g.tried[j.to] = this.now;
                if (!this.npc(j.to)) this.knock({kind: 'join', by: j.by, g: j.g ?? null, i: j.i ?? null});
                else this.ask(j.to, j.by, j.what, stakeOf(this, g, j.to, g.customs, j.i ? g.ps : []), {i: j.i, g: j.g});
            }
        }
    }
    knock(row) { this.S.door.push({id: `gw${this.S.next++}`, at: this.now, ...row}); this.publish(KINDS.waiting, this.at('player'), row.by, {id: this.S.door.at(-1).id, kind: row.kind}); }
    stake(r, extra = {}) { return {since: this.now, v: r.v, why: r.pro, put: 0, got: 0, sat: 0, miss: 0, cold: 0, ...extra}; }

    answered(r) {
        const S = this.S, q = S.asks[r.ask]; if (!q) return; delete S.asks[r.ask];
        const p = r.who, yes = r.v > 0, g = q.g ? this.group(q.g) : S.ideas.find(i => i.id === q.i); if (!g) return;
        if (q.what === 'start') {
            if (yes) { g.stakes[p] = this.stake(r); if (p !== q.by) this.say(q.by, p, 'would you', {kd: g.kind, x: g.x}); }
            else if (p === g.by) { // they would not do it themselves; whoever is next in it may
                const next = g.ps.filter(x => this.npc(x) && !(g.tried[x] > 0))[0]; if (next) { g.by = next; g.customs[0].by = next; } else this.forget(g);
            } else if (!g.refused?.includes(p)) { g.refused = [...(g.refused ?? []), p]; this.log(null, 'declined', 3, {by: p, to: q.by, want: g.w, x: g.x, why: r.con, i: g.id, kd: g.kind}); }
        } else if (q.what === 'join') {
            if (yes) { g.stakes[p] = this.stake(r, {via: q.by}); this.log(g, 'joined', 4, {by: p, to: q.by, x: g.x, why: r.pro, own: this.own(g, [p])[p] ?? null, gw: g.customs[0]?.k}); this.both(g); }
            else if (!g.refused?.includes(p)) { g.refused = [...(g.refused ?? []), p]; this.log(g, 'declined', 3, {by: p, to: q.by, want: g.w, x: g.x, why: r.con}); }
        } else if (q.what === 'stay' || q.what === 'vote') { if (g.stage) g.stage.ans[p] = {v: r.v, whole: r.whole, pro: r.pro, con: r.con, days: r.days}; }
        else if (q.what === 'levy') this.paid(g, q, r, yes);
        else if (q.what === 'claim' || q.what === 'bargain') answeredAt(this, g, q, r, yes);
        else if (q.what === 'dip') { if (yes) S.jobs.push({by: p, to: p, at: this.at(p), t: this.day * DAY + Math.min(DAY - 60, this.night + 90), what: 'dip', g: g.id, n: q.n}); }
        else if (q.what === 'offer') this.offered(g, q, r, yes);
        else if (q.what === 'let in') { if (yes) { g.stakes[q.by] = this.stake({v: 1, pro: null}, {via: p}); this.log(g, 'joined', 4, {by: q.by, to: p, x: g.x, why: null, gw: g.customs[0]?.k}); } else this.log(g, 'kept out', 4, {by: p, to: q.by, why: r.con}); }
    }
    forget(i) { this.S.ideas = this.S.ideas.filter(x => x !== i); this.S.no[`${i.w} ${i.x ?? ''}`] = this.now; }

    ideas() {
        for (const i of [...this.S.ideas]) {
            const need = i.w === 'taking' ? 2 : 3;
            if (this.members(i).length >= need && this.heads(i) >= 2) { this.found(i); continue; }
            if (this.now - i.at > 9 * DAY) { if (this.members(i).length > 1) this.log(null, 'cameto', 4, {by: i.by, want: i.w, x: i.x, i: i.id, kd: i.kind}); this.forget(i); continue; }
            this.court(i, 'start');
        }
    }
    found(i) {
        const S = this.S, tally = {}; S.ideas = S.ideas.filter(x => x !== i);
        const room = pl => Object.values(S.houses).some(h => h.at === pl && h.members.some(p => i.stakes[p])) || pl === this.at(i.by);
        for (const r of i.rows) if (r.pl && room(r.pl)) tally[r.pl] = (tally[r.pl] ?? 0) + 1;
        const first_ = i.customs[0].k, outdoors = ['take', 'shun', 'omen', 'turns', 'tab', 'bargain'].includes(first_) || !Object.keys(tally).length, first = i.rows.at(-1);
        const place = outdoors && i.w !== 'taking' || !Object.keys(tally).length ? this.at(i.by) : Object.keys(tally).sort((a, b) => tally[b] - tally[a] || (a < b ? -1 : 1))[0], hour = first.at % DAY;
        const mid = Math.abs(this.mod - this.noon) < 50, mod = first_ === 'turns' || place === this.at(i.by) && mid && i.w !== 'taking' ? this.noon - 5 : i.w === 'taking' ? this.night - 60 : hour >= this.eve && hour < this.night - 60 ? Math.floor(hour / 15) * 15 : this.eve + 30;
        const gaps = i.rows.length > 1 ? Math.floor((i.rows.at(-1).at - i.rows[0].at) / DAY / (i.rows.length - 1)) : 3, every = first_ === 'claim' ? 1 : first_ === 'bargain' ? 3 : clamp(gaps, 2, 5);
        const g = {id: `gr${S.next++}`, kind: i.kind, w: i.w, x: i.x, at: this.now, by: i.by, rows: i.rows, cause: i.cause, ps: i.ps, stakes: i.stakes, customs: i.customs, tried: i.tried, meet: {place, mod, every}, box: null, keeper: null, count: {}, follow: {[i.by]: 2}, lead: null, quiet: 0, met: 0, nights: 0, rota: 0, stage: null, barred: []};
        const teller = this.members(g).filter(p => this.npc(p)).sort((a, b) => (a === i.by) - (b === i.by) || S.who[b].tr.mouth - S.who[a].tr.mouth || (a < b ? -1 : 1))[0];
        g.name = nameFor(S, g, teller); g.named = teller; g.names = [g.name];
        g.next = this.nextMeet(g, this.now + 60);
        S.list.push(g);
        // Whoever was still being asked is now being asked into this.
        for (const r of [...S.door, ...S.jobs, ...Object.values(S.asks)]) if (r.i === i.id) { r.g = g.id; r.i = null; if (r.what === 'start') r.what = 'join'; }
        const said = this.deed(g, {k: 'done', by: teller, does: `gave it a name, ${g.name.words}`});
        this.log(g, 'named', 8, {i: i.id, c0: g.x && first_ !== 'shun' ? structuredClone(g.customs[0]) : null, fears: first_ === 'watch' ? this.fears().slice(-4).map(f => ({h: f.h, g: f.g ?? null, n: f.n ?? null, k: f.k})) : null, night: this.S.who[i.by].keeps === 'night' ? 1 : 0, again: S.past.findLast(o => o.kind === i.kind)?.name.words ?? null, own: this.own(g, this.members(g)), by: teller, first: i.by, ps: this.members(g), whys: Object.fromEntries(Object.entries(g.stakes).map(([p, s]) => [p, s.why])), want: i.w, x: i.x, rows: i.rows.slice(0, 5), cause: i.cause, meet: g.meet, deed: said, custom: g.customs[0].k});
        // Somebody who was there the night it was taken has come along to ask for it back.
        if (first_ === 'claim') { const ps = this.members(g).filter(p => [...S.fear, ...S.sore].some(r => r.k === 'raided' && (r.x ?? r.by) === g.x && r.with?.includes(p))); if (ps.length) this.log(g, 'one of them', 7, {ps, x: g.x, to: g.customs[0].for, secret: 1}); }
        this.both(g);
        const other = this.members(g).find(p => p !== teller && this.at(p) === this.at(teller)); if (other) this.say(teller, other, 'name', {n: g.name});
    }
    /** Somebody sits in one group and comes through the door with another. Only they know it. */
    both(g) {
        for (const o of this.S.list) for (const [a, b] of [[g, o], [o, g]]) if (a !== b && this.custom(a, 'watch') && this.custom(b, 'take')) {
            const ps = this.members(a).filter(p => b.stakes[p] && !a.both?.includes(p)), hit = b.rows.concat(b.hits ?? []).find(r => this.members(a).some(p => !ps.includes(p) && (r.to === p || r.to === this.home(p)))); if (!ps.length || !hit) continue;
            a.both = [...(a.both ?? []), ...ps]; this.log(a, 'both', 7, {ps, x: this.S.who[hit.to] ? hit.to : this.S.houses[hit.to].members[0], n: b.name, secret: 1});
        }
    }
    /** What each of them had against somebody, of their own. */
    own(g, ps) { return g.w !== 'redress' ? {} : Object.fromEntries(ps.map(p => [p, this.S.sore.findLast(r => r.x === g.x && r.ps.includes(p))?.k ?? null])); }
    nextMeet(g, after) { const d = Math.floor(after / DAY); let t = d * DAY + g.meet.mod; while (t < after) t += DAY; return t; }

    // ---- an evening of it ----
    meet() {
        for (const g of [...this.S.list]) {
            if (g.stage && this.now > g.stage.at) { g.stage.k === 'stay' ? this.sit(g) : this.decide(g); if (!this.S.list.includes(g)) continue; }
            const n = this.now >= g.next - 35 ? 2 : this.now >= g.next - CALL ? 1 : 0;      // told once, and looked for again by whoever is on the way
            if (n > (g.called ?? 0) && this.now < g.next) { g.called = n; for (const p of this.members(g)) if (this.npc(p) && this.at(p) !== g.meet.place) this.duty(p, {way: 'meet', at: g.meet.place, t: g.next}); }
            if (this.now >= g.next + 1 && !g.stage) this.open(g);
        }
    }
    open(g) {
        const here = this.members(g).filter(p => this.at(p) === g.meet.place && this.awake(p));
        g.called = 0; g.next = this.nextMeet(g, (this.day + g.meet.every) * DAY);
        for (const p of this.members(g)) if (here.includes(p)) g.stakes[p].miss = 0; else if (this.npc(p) && ++g.stakes[p].miss >= 4) this.leave(g, p, {k: 'away'});
        if (!this.S.list.includes(g)) return;
        if (here.length < 2) { if (++g.quiet >= 4) this.end(g, {k: 'nobody'}); return; }
        g.quiet = 0; g.met++; this.missing(g, here);
        g.stage = {k: 'stay', at: this.now, here, ans: {}};
        for (const p of here) if (this.npc(p)) this.ask(p, g.lead ?? g.named, 'stay', stakeOf(this, g, p), {g: g.id});
    }
    sit(g) {
        const {here, ans} = g.stage, inn = []; g.stage = null;
        for (const p of here) {
            const s = g.stakes[p], a = ans[p]; if (!s) continue;
            if (!this.npc(p)) { inn.push(p); continue; }
            if (!a) continue;
            if (a.v > 0) { if (a.pro && s.why && a.pro[0] !== s.why[0] && (a.pro[0] === 'coin' || a.pro[0] === 'dream' && this.custom(g, 'supper')) && this.now - (g.turned ?? -NEVER) > 8 * DAY) { g.turned = this.now; this.log(g, 'turned', 4, {by: p, was: s.why, why: a.pro, custom: g.customs.map(c => c.k)}); } s.why = a.pro; s.v = a.v; s.cold = 0; inn.push(p); }
            else if (++s.cold >= 2 || a.v <= -10) this.leave(g, p, {k: 'mind', con: a.con, days: a.days});
        }
        if (!this.S.list.includes(g)) return;
        for (const c of [...g.customs]) { if (!g.customs.includes(c)) continue; if (this[`do_${c.k}`]) this[`do_${c.k}`](g, c, inn); else DOINGS[c.k]?.(this, g, c, inn); }
        if (!this.S.list.includes(g)) return;
        if (!g.customs.some(c => c.k !== 'rule')) return this.end(g, {k: 'done', last: g.lapsed ?? null});
        this.leader(g); this.recount(g);
        if (g.keeper && this.npc(g.keeper) && inn.includes(g.keeper) && this.boxed(g, 'bread') >= 2 && this.short(g.keeper) && !this.custom(g, 'rule')) this.ask(g.keeper, g.keeper, 'dip', {goods: {bread: 2}, wrong: 45, to: Object.fromEntries(this.members(g).filter(x => x !== g.keeper).map(x => [x, -3]))}, {g: g.id, n: 2});
        const c = this.idea(g, inn.filter(p => this.npc(p))); if (c) this.propose(g, c, inn);
    }
    recount(g) { if (g.box) g.count = Object.fromEntries(BOX.map(b => [b, this.boxed(g, b)])); }
    needBox(g) {
        if (g.box) return; g.box = `box.${g.id}`;
        this.ops.push({op: 'lifecycle', act: 'create', value: {id: g.box, kind: 'thing', place: g.meet.place, tags: ['v.box'], quantities: Object.fromEntries(BOX.map(b => [stock(b), 0]))}});
        const live = this.members(g).filter(p => this.npc(p)); g.keeper = live.find(p => this.S.houses[this.home(p)].at === g.meet.place) ?? live.sort((a, b) => this.S.who[b].tr.honest - this.S.who[a].tr.honest || (a < b ? -1 : 1))[0];
    }
    do_pot(g, c, inn) {
        const puts = [], took = []; this.needBox(g);
        for (const p of inn) if (this.npc(p) && !this.short(p)) { const what = this.spare(p); if (what && (this.anyShort(g) || this.boxed(g, 'bread') < 2 * inn.length)) { const n = this.move(`h.${this.home(p)}`, g.box, what[0], what[1], 'put in'); if (n) { puts.push([p, what[0], n]); g.stakes[p].put += n; } } }
        const rule = this.custom(g, 'rule');
        for (const p of inn.filter(p => this.npc(p) && this.short(p)).sort((a, b) => this.days(a) - this.days(b) || (a < b ? -1 : 1))) {
            const L = this.S.houses[this.home(p)].loaf;
            // Whoever has an oven takes the makings home and leaves a loaf for them.
            for (const [raw, k] of [['flour', L], ['grain', 2 * L]]) for (const y of inn) if (this.boxed(g, 'bread') < 2 && this.boxed(g, raw) >= k && this.npc(y) && this.S.houses[this.home(y)].oven && this.has(this.home(y), 'bread') > this.S.houses[this.home(y)].mouths) { this.move(g.box, `h.${this.home(y)}`, raw, k, 'swapped'); this.move(`h.${this.home(y)}`, g.box, 'bread', 1, 'swapped'); }
            let good = 'bread', n = this.move(g.box, `h.${this.home(p)}`, 'bread', 2, 'shared out');
            if (!n && this.S.houses[this.home(p)].oven) for (const [raw, k] of [['flour', L], ['grain', 2 * L]]) if (!n) { n = this.move(g.box, `h.${this.home(p)}`, raw, k, 'shared out'); good = raw; }
            if (!n) continue; took.push([p, n, good]); g.stakes[p].got += n; g.follow[g.keeper] = (g.follow[g.keeper] ?? 0) + 1;
            if (g.keeper !== p && this.at(g.keeper) === this.at(p) && this.now - (g.fed?.[p] ?? -NEVER) > 5 * DAY) { (g.fed ??= {})[p] = this.now; this.deed(g, {k: 'fed', by: g.keeper, to: p, g: good, n}); }
        }
        c.times++; const low = this.anyShort(g); c.idle = low ? 0 : (c.idle ?? 0) + 1; c.bare = took.length || puts.length || !low ? 0 : (c.bare ?? 0) + 1;
        if (puts.length || took.length) this.log(g, 'shared', c.times === 1 ? 5 : took.length ? 2 : 1, {puts, took, place: g.meet.place, rule: rule ? 1 : 0, first: c.times === 1 ? 1 : 0});
        if (c.idle >= 3 && !this.custom(g, 'supper')) this.lapse(g, c, 'fed'); else if (c.bare >= 3) this.lapse(g, c, 'empty');
    }
    anyShort(g) { return this.members(g).some(p => this.npc(p) && this.short(p)); }
    do_supper(g, c, inn) {
        this.needBox(g);
        if (!this.anyShort(g)) for (const p of inn) for (let k = 0; k < 2 && this.boxed(g, 'bread') < inn.length && this.npc(p) && this.spare(p)?.[0] === 'bread'; k++) g.stakes[p].put += this.move(`h.${this.home(p)}`, g.box, 'bread', 1, 'brought');
        const n = this.boxed(g, 'bread'); if (n < inn.length || this.anyShort(g)) { if (!this.anyShort(g) && (c.bare = (c.bare ?? 0) + 1) > 3) this.lapse(g, c, 'bare'); return; }
        c.bare = 0; for (const p of inn) { const got = this.move(g.box, `h.${this.home(p)}`, 'bread', 1, 'supper'); g.stakes[p].got += got; }
        c.times++;
        if (c.times % 3 === 0) for (const p of inn) for (const x of inn) if (x !== p && this.home(x) !== this.home(p)) this.sworn(p, {of: x, l: 1, t: 0, why: `the suppers at ${this.S.places[g.meet.place]}`});
        this.log(g, 'supper', c.times === 1 ? 5 : c.times % 4 === 0 ? 3 : 1, {ps: inn, times: c.times, place: g.meet.place});
    }
    do_watch(g, c, inn) {
        c.times++; if (this.fears().length || this.custom(g, 'levy')?.paid?.length) c.calm = 0; else if ((c.calm = (c.calm ?? 0) + 1) >= 2) return this.lapse(g, c, 'calm');
        g.rota = inn.filter(p => this.npc(p));
    }
    /** Tonight's turn. Whoever it is may still be hungry, hurt or already promised somewhere, and then nobody sits. */
    nights() {
        for (const g of this.S.list) {
            if (!this.custom(g, 'watch') || !Array.isArray(g.rota) || !g.rota.length) continue;
            const f = this.fears(), levy = this.custom(g, 'levy'), doors = uniq([...f.map(x => x.h).reverse(), ...(levy?.paid ?? [])]).filter(h => h && !this.S.houses[h].player && !levy?.off?.includes(h) && !this.custom(g, 'lean')?.on.includes(h)); if (!doors.length) continue;
            const turn = g.rota[this.day % g.rota.length]; if (!g.stakes[turn]) continue;
            const h = doors[0]; this.duty(turn, {way: 'guard', at: this.S.houses[h].at, h, t: this.day * DAY + this.night - 15, mins: 500}); g.sat = {p: turn, h, day: this.day};
        }
    }
    sat(r) { for (const g of this.S.list) if (g.sat?.p === r.by && r.to === g.sat.h && this.now - g.sat.day * DAY < 2 * DAY) { g.nights++; if (g.stakes[r.by] && r.to !== this.home(r.by)) g.stakes[r.by].sat++; g.follow[r.by] = (g.follow[r.by] ?? 0) + 1; g.doors = uniq([...(g.doors ?? []), r.to]); if (g.nights === 1 || g.nights % 6 === 0) this.log(g, 'sat', g.nights === 1 ? 4 : 2, {by: r.by, to: r.to, n: g.nights}); g.sat = null; } }
    do_levy(g, c, inn) {
        const n = this.boxed(g, 'coin'), each = Math.floor(n / Math.max(1, inn.filter(p => !c.from_.includes(this.home(p))).length)); const sat = inn.filter(p => !c.from_.includes(this.home(p))), who = sat.length ? sat : inn; if (each > 0) { for (const p of who) { this.move(g.box, `h.${this.home(p)}`, 'coin', each, 'their trouble'); g.stakes[p].got += each; } this.log(g, 'split coin', 2, {ps: who, n: each}); }
        if (this.now - (c.round ?? -NEVER) < 6 * DAY) return; c.round = this.now;
        const by = g.lead && inn.includes(g.lead) && this.npc(g.lead) ? g.lead : inn.find(p => p === c.by && this.npc(p)) ?? inn.find(p => this.npc(p)); if (!by) return;
        for (const h of uniq([...c.from_, ...(this.custom(g, 'lean')?.on ?? [])])) { const x = this.S.houses[h].members[0]; if (x !== by && !this.S.jobs.some(j => j.by === by && j.what === 'levy' && j.to === x)) { this.visit(by, x, 'levy', {g: g.id, h}); break; } }
    }
    callOn(g, j) {
        const c = this.custom(g, 'levy'); if (!c) return; const lean = this.custom(g, 'lean'), hard = lean?.on.includes(j.h);
        if (!this.npc(j.to)) return this.knock({kind: 'levy', by: j.by, g: g.id, n: c.n, hard: hard ? 1 : 0});
        const bold = this.members(g).reduce((n, p) => n + this.S.who[p].tr.bold, 0), fear = this.fears().filter(f => f.h === j.h).length;
        this.ask(j.to, j.by, 'levy', {goods: {coin: -c.n}, to: hard ? {} : {[j.by]: 4}, stand: hard ? -4 : 0}, {g: g.id, h: j.h, n: c.n, hard}, {hurt: hard ? 10 + bold : 6 + 6 * fear});
    }
    paid(g, q, r, yes) {
        const c = this.custom(g, 'levy'), lean = this.custom(g, 'lean'); if (!c) return; this.needBox(g);
        const n = yes ? this.move(`h.${q.h}`, g.box, 'coin', q.n, q.hard ? 'to be left alone' : 'for the watch') : 0;
        c.paid = (c.paid ?? []).filter(h => h !== q.h); if (n) { c.paid.push(q.h); c.off = (c.off ?? []).filter(h => h !== q.h); g.follow[q.by] = (g.follow[q.by] ?? 0) + 1; if (!g.stakes[q.by].took) g.stakes[q.by].took = 0; g.stakes[q.by].took += n; } else c.off = uniq([...(c.off ?? []), q.h]);
        const again = g.asked?.[q.h] === (n ? 1 : 0); (g.asked ??= {})[q.h] = n ? 1 : 0;
        this.log(g, n ? 'paid' : 'unpaid', again ? 2 : q.hard ? 7 : 5, {by: q.to, to: q.by, h: q.h, n: n || q.n, asked: q.n, hard: q.hard ? 1 : 0, why: n ? r.pro : r.con});
        if (q.hard) { this.sworn(q.to, {of: q.by, l: -3, t: -3, why: `${q.n} coins to be left alone`}); this.S.sore.push({at: this.now, k: 'leaned', x: q.by, id: g.last, g: 'coin', n: q.n, ps: [q.to]}); this.call(g, q.to, 'lean'); this.hears(q.to, g.id, g.last, -1); }
        this.recount(g);
    }
    /** What somebody on the wrong end of it calls them. It is one person's word until others pick it up. */
    call(g, by, k) { if (g.slur) return; g.slur = {by, name: insultFor(k, this.S, g), at: this.now}; this.log(g, 'insult', 5, {by, n: g.slur.name}); const l = this.people().find(p => p !== by && !g.stakes[p] && this.at(p) === this.at(by) && this.awake(p)); if (l) this.say(by, l, 'insult', {n: g.slur.name}); }
    do_take(g, c, inn) {
        if (!this.anyShort(g)) return this.lapse(g, c, 'fed'); if ((c.dry = (c.dry ?? 0) + 1) > 3) return this.lapse(g, c, 'dry');
        const by = g.lead && inn.includes(g.lead) ? g.lead : inn.filter(p => this.npc(p)).sort((a, b) => this.S.who[b].tr.bold - this.S.who[a].tr.bold || (a < b ? -1 : 1))[0]; if (!by || !this.npc(by)) return;
        c.times++; c.sent = by; c.sentAt = this.now; this.duty(by, {way: 'raid', at: g.meet.place, t: this.now, with: inn.filter(p => p !== by), not: []});
    }
    do_shun(g, c, inn) {
        if (c.amends) { for (const p of inn) this.sworn(p, {of: c.x, l: 2, t: 1, why: 'what was put right'}); this.log(g, 'amends', 6, {x: c.x, a: c.amends}); return this.lapse(g, c, 'amends'); }
        if (!c.times++) { for (const p of inn) this.sworn(p, {of: c.x, l: -2, t: -1, why: c.over ?? this.over(g)}); const l = inn[0]; this.log(g, 'shun', 6, {x: c.x, ps: inn, rows: g.rows.slice(-3)}); this.call(g, c.x, 'shun'); if (l) this.say(l, inn[1] ?? l, 'shun', {x: c.x}); }
    }
    over(g) { const r = g.rows.at(-1); return {refused: 'being turned away from a full larder', dear: 'the price of it', away: 'the shelf going off to Town', broke: 'a promise that was never kept', short: 'the short weight', leaned: 'the coin that was taken'}[r?.k] ?? 'what was done'; }
    do_omen(g, c, inn) {
        const t = this.troubled();
        if (!t || c.trial === t.id) return;
        const by = inn.filter(p => this.npc(p) && this.has(this.home(p), 'bread') > 0).sort((a, b) => this.has(this.home(b), 'bread') - this.has(this.home(a), 'bread') || (a < b ? -1 : 1))[0], to = this.people().filter(p => this.npc(p) && this.home(p) !== this.home(by)).sort((a, b) => this.days(a) - this.days(b) || (a < b ? -1 : 1))[0]; if (!by || !to) return;
        const n = this.move(`h.${this.home(by)}`, `h.${this.home(to)}`, 'bread', 1, 'left out'); if (!n) return;
        c.trial = t.id; c.tried = this.now; c.times++; c.last = this.now; g.stakes[by].put += n;
        this.log(g, 'loaf out', c.times === 1 ? 6 : 4, {by, to, t: t.k, deed: this.deed(g, {k: 'fed', by, to, g: 'bread', n})});
    }
    do_teach(g, c, inn) {
        if (!inn.includes(c.by) || !inn.includes(c.to)) return; if (++c.times < 3) return;
        this.sworn(c.to, {work: c.work, of: c.by, l: 2, t: 1, why: 'what was shown at the bench'}); this.S.houses[this.home(c.to)].works.push(c.work); this.log(g, 'taught', 4, {by: c.by, to: c.to, work: c.work.id}); this.lapse(g, c, 'taught', true);
    }
    lapse(g, c, why, quiet) { g.customs = g.customs.filter(x => x !== c); g.lapsed = {k: c.k, why, at: this.now}; if (!quiet) this.log(g, 'lapse', c.k === 'watch' && this.custom(g, 'levy') ? 6 : 3, {c: c.k, why, coin: this.custom(g, 'levy') ? 1 : 0, again: this.S.past.some(o => o.w === g.w) ? 1 : 0}); }

    // ---- it changes, or somebody changes it ----
    idea(g, inn) {
        const S = this.S, has = k => this.custom(g, k), can = k => !has(k) && this.now - (g.tried[`+${k}`] ?? -NEVER) > 12 * DAY, tr = p => S.who[p].tr, c = (k, by, row) => ({k, by, since: this.now, times: 0, ...row});
        if (inn.length < 2) return null;
        const loud = [...inn].sort((a, b) => (b === g.lead) - (a === g.lead) || tr(b).mouth - tr(a).mouth || (a < b ? -1 : 1))[0];
        if ((has('pot') ?? has('oven'))?.idle && inn.length > 2 && can('supper') && !this.anyShort(g) && this.boxed(g, 'bread') + inn.filter(p => this.spare(p)?.[0] === 'bread').length * 2 >= inn.length) return c('supper', loud);
        const sitter = inn.filter(p => (g.stakes[p].sat ?? 0) > 0).sort((a, b) => this.has(this.home(a), 'coin') - this.has(this.home(b), 'coin') || (a < b ? -1 : 1))[0];
        const doors = (g.doors ?? []).filter(h => !S.houses[h].player && sitter && h !== this.home(sitter));
        if (has('watch') && can('levy') && g.nights >= 3 && sitter && doors.length) return c('levy', sitter, {n: 60, from_: doors, paid: [], off: []});
        const levy = has('levy'), hard = [...inn].sort((a, b) => tr(b).bold - tr(b).honest - tr(a).bold + tr(a).honest || (a < b ? -1 : 1))[0];
        if (levy?.off?.length && can('lean')) return c('lean', hard, {n: levy.n, on: [...levy.off]});
        if (has('pot') && can('take') && this.boxed(g, 'bread') < 1 && inn.filter(p => this.days(p) < 15).length * 3 >= inn.length * 2) return c('take', hard);
        const t = has('tab'), owes = t && Object.keys(t.owed ?? {}).find(p => t.owed[p] >= 3 && this.now - (t.since_?.[p] ?? this.now) > 6 * DAY), owed = t && inn.filter(p => t.lent?.[p]).sort((a, b) => t.lent[b] - t.lent[a] || (a < b ? -1 : 1))[0];
        if (owes && owed && owes !== owed && can('dun')) return c('dun', owed, {to: owes, n: t.owed[owes]});
        if (has('turns') && this.now - g.at > 5 * DAY && can('teach')) for (const t of inn) for (const l of inn) { const w = this.home(t) !== this.home(l) && S.houses[this.home(t)].works.find(w => !S.houses[this.home(l)].works.some(v => v.id === w.id) && !w.gives.bread); if (w) return c('teach', t, {to: l, work: w}); }
        return null;
    }
    propose(g, c, inn) {
        g.tried[`+${c.k}`] = this.now; g.stage = {k: 'vote', at: this.now, here: inn, ans: {}, c};
        const now = [...g.customs, c];
        for (const p of inn) if (this.npc(p)) { const fx = stakeOf(this, g, p, now); if (p !== c.by && this.npc(c.by) === false) fx.to[c.by] = (fx.to[c.by] ?? 0) + 8; this.ask(p, c.by, 'vote', fx, {g: g.id}, stakeOf(this, g, p)); }
    }
    decide(g) {
        const {ans, c, here} = g.stage; g.stage = null;
        const yes = here.filter(p => p === c.by || ans[p]?.v > 0), no = here.filter(p => !yes.includes(p) && ans[p]), dead = no.filter(p => ans[p].whole <= 0), mine = this.npc(c.by) ? ans[c.by]?.v > 0 : true;
        if (!mine) { return; }                                            // it crossed their mind, and they thought better of it
        if (yes.length <= no.length) { this.log(g, 'voted down', ['levy', 'lean', 'take'].includes(c.k) ? 6 : 2, {by: c.by, c: c.k, no, why: ans[no[0]]?.con ?? null, x: no[0] ?? null}); if (this.npc(c.by) && ['lean', 'take', 'levy'].includes(c.k)) for (const p of no) this.sworn(c.by, {of: p, l: -1, t: 0, why: 'being talked down in front of the others'}); return; }
        const old = [...g.customs]; g.customs.push(c); g.follow[c.by] = (g.follow[c.by] ?? 0) + 3; if (c.k === 'supper') g.supper = 1;
        const e = this.log(g, 'custom', ['levy', 'lean', 'take', 'dun'].includes(c.k) ? 7 : 5, {by: c.by, c: c.k, yes, no, n: c.n ?? null, x: c.on?.[0] ?? c.from_?.[0] ?? null, to: c.to ?? null, work: c.work?.id ?? null, why: ans[c.by]?.pro ?? null}); c.from = e;
        const l = yes.find(p => p !== c.by); if (l) this.say(c.by, l, c.k, {x: c.on?.[0] ?? c.from_?.[0] ?? null, n: c.n ?? null, to: c.to ?? null});
        if (dead.length >= 2 && uniq(dead.map(p => this.home(p))).length > 1) this.split(g, dead, old, c, ans); else for (const p of dead) this.leave(g, p, {k: 'mind', con: ans[p].con, over: c.k, x: c.by});
        if (this.S.list.includes(g)) this.leader(g);
    }
    split(g, ps, old, c, ans) {
        const S = this.S, by = [...ps].sort((a, b) => S.who[b].tr.mouth - S.who[a].tr.mouth || (a < b ? -1 : 1))[0], n = {...structuredClone(g), id: `gr${S.next++}`, at: this.now, by, box: null, keeper: null, count: {}, stage: null, lead: null, called: 0, slur: null, doors: [], follow: {[by]: 2}, met: 0, nights: 0, names: [], tried: {[`+${c.k}`]: this.now}, customs: old.filter(x => x.k !== 'teach').map(x => ({...x, times: 0})), barred: []};
        n.stakes = Object.fromEntries(ps.map(p => [p, g.stakes[p]])); for (const p of ps) { delete g.stakes[p]; g.barred.push(p); }
        n.customs = structuredClone(n.customs); n.name = {...g.name, words: g.name.words.replace(/^(the )?/, 'the Old '), k: 'split', from: g.id}; n.names = [n.name]; n.named = by; n.next = this.nextMeet(n, this.now + DAY); S.list.push(n);
        this.log(g, 'split', 9, {by, ps, x: c.by, over: c.k, new: n.id, n: n.name, why: ans[by].con}); this.log(n, 'went on', 6, {by, ps, was: g.name.words, custom: n.customs[0]?.k ?? null, over: c.k});
        if (this.members(g).length < 2) this.end(g, {k: 'split'});
    }
    leave(g, p, why) {
        const s = g.stakes[p]; if (!s || !this.S.list.includes(g)) return; delete g.stakes[p]; g.tried[p] = this.now; delete g.follow[p]; (g.gone ??= {})[p] = this.now + (['wrong', 'tie'].includes(why.con?.[0]) ? 30 : 12) * DAY;
        this.log(g, 'left', why.over ? 6 : g.lead === p || ['wrong', 'tie', 'fear'].includes(why.con?.[0]) ? 5 : 4, {by: p, why, was: s.why, on: g.x, doing: g.customs.map(c => c.k), low: this.anyShort(g) ? 1 : 0, led: g.lead === p ? 1 : 0, stayed: Math.floor((this.now - s.since) / DAY)});
        if (g.lead === p) { g.lead = null; g.was = p; } if (g.keeper === p) g.keeper = this.members(g).find(x => this.npc(x)) ?? null;
        const t = this.custom(g, 'tab'), owe = t?.owed?.[p], y = owe && Object.keys(t.lent).filter(y => y !== p && t.lent[y]).sort((a, b) => t.lent[b] - t.lent[a] || (a < b ? -1 : 1))[0];
        if (y) { this.log(g, 'left owing', 6, {by: p, to: y, n: owe}); this.sworn(y, {of: p, l: -3, t: -4, why: `what was still on the page`}); delete t.owed[p]; t.lent[y] = Math.max(0, t.lent[y] - owe); }
        if (this.members(g).length < 2 || !this.members(g).some(x => this.npc(x))) this.end(g, {k: 'left', by: p, why});
    }
    end(g, why) {
        if (!this.S.list.includes(g)) return;
        const left = this.members(g); if (g.box) { const live = left.length ? left : g.keeper ? [g.keeper] : [g.named]; for (const b of BOX) { const n = this.boxed(g, b), each = Math.floor(n / live.length); live.forEach((p, i) => this.move(g.box, `h.${this.home(p)}`, b, each + (i < n - each * live.length ? 1 : 0), 'shared out')); } this.ops.push({op: 'lifecycle', act: 'end', holder: g.box}); }
        this.log(g, 'end', 8, {why, ps: left, days: Math.floor((this.now - g.at) / DAY), met: g.met, again: this.S.past.some(o => o.kind === g.kind) ? 1 : 0, last: g.lapsed ?? null, want: g.w, x: g.x});
        this.S.list = this.S.list.filter(x => x !== g); this.S.jobs = this.S.jobs.filter(j => j.g !== g.id); this.S.door = this.S.door.filter(w => w.g !== g.id);
        this.S.past = [...this.S.past, {id: g.id, kind: g.kind, w: g.w, x: g.x, name: g.name, names: [...g.names], at: g.at, ended: {at: this.now, why: structuredClone(why)}, customs: g.customs.map(c => c.k), last: left}].slice(-10);
    }
    leader(g) {
        const rows = Object.entries(g.follow).filter(([p]) => g.stakes[p]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), [p, n] = rows[0] ?? [];
        if (!p || n < 6 || n < (rows[1]?.[1] ?? 0) + 3 || g.lead === p) return;
        const was = g.lead ?? g.was ?? null; g.lead = p; this.log(g, 'lead', was ? 7 : 5, {by: p, was, kept: g.keeper === p ? 1 : 0, coin: g.stakes[p].took ?? 0, sat: g.stakes[p].sat ?? 0});
    }
    // ---- the box ----
    dip(g, j) { const n = g.box ? this.move(g.box, `h.${this.home(j.by)}`, 'bread', j.n, 'dipped') : 0; if (n) this.log(g, 'dipped', 6, {by: j.by, n, secret: 1}); }
    missing(g, here) {
        if (!g.box) return; const n = (g.count.bread ?? 0) - this.boxed(g, 'bread'), coin = (g.count.coin ?? 0) - this.boxed(g, 'coin'); if (n <= 0 && coin <= 0) return;
        const by = g.keeper, good = n > 0 ? 'bread' : 'coin', short = n > 0 ? n : coin; g.shame = {by, at: this.now, g: good, n: short};
        if (!this.custom(g, 'rule')) { const e = this.log(g, 'found out', 8, {by, good, n: short, ps: here}); g.customs.push({k: 'rule', what: 'count', since: this.now, times: 0, from: e, by: here.find(p => p !== by) ?? here[0]}); }
        for (const p of here) if (p !== by) this.sworn(p, {of: by, l: -3, t: -3, why: short === 1 && good === 'bread' ? 'the loaf that went from the box' : `what went from the box`});
        g.keeper = here.filter(p => p !== by && this.npc(p)).sort((a, b) => this.S.who[b].tr.honest - this.S.who[a].tr.honest || (a < b ? -1 : 1))[0] ?? by; this.recount(g);
    }
    offered(g, q, r, yes) {
        if (!yes) return this.log(g, 'not bought', 5, {by: q.to, x: q.by, n: q.n, why: r.con});
        const n = this.move(`h.${this.home(q.by)}`, `h.${this.home(q.to)}`, 'coin', q.n, 'to walk away'); this.log(g, 'bought', 7, {by: q.to, x: q.by, n, secret: 1}); if (n) this.leave(g, q.to, {k: 'bought', x: q.by, n});
    }

    // ---- noon ----
    daily() {
        if (this.mod < this.noon || this.S.day === this.day) return; const S = this.S; S.day = this.day;
        this.troubles(); this.raise();
        for (const g of [...S.list]) { this.court(g, 'join'); this.slander(g); if (g.shame && this.now - g.shame.at > 10 * DAY) g.shame = null; }
        for (const g of [...S.list]) for (const o of S.list) if (g !== o && S.list.includes(g) && S.list.includes(o) && !g.x && !o.x && !['take', 'lean', 'levy'].some(k => this.custom(g, k) || this.custom(o, k)) && g.at <= o.at && !g.stage && !o.stage && this.now - o.at > 5 * DAY) { const both = this.members(o).filter(p => g.stakes[p]); if (both.length >= 2 && both.length * 3 >= this.members(o).length * 2) this.merge(g, o, both); }
        for (const [id, q] of Object.entries(S.asks)) if (this.now - q.at > 5) delete S.asks[id];
        S.door = S.door.filter(w => w.kind !== 'join' || this.now - w.at < 6 * DAY);
    }
    /** After supper: whose turn it is. */
    evening() { if (this.mod < this.night - 90 || this.S.eve === this.day) return; this.S.eve = this.day; this.nights(); }
    merge(g, o, both) {
        for (const [p, s] of Object.entries(o.stakes)) g.stakes[p] ??= s;
        for (const c of o.customs) if (!this.custom(g, c.k)) g.customs.push(c);
        if (o.box) { this.needBox(g); for (const b of BOX) this.move(o.box, g.box, b, this.boxed(o, b), 'put together'); this.ops.push({op: 'lifecycle', act: 'end', holder: o.box}); this.recount(g); }
        g.nights += o.nights; g.doors = uniq([...(g.doors ?? []), ...(o.doors ?? [])]); if (Array.isArray(o.rota)) g.rota = o.rota;
        this.log(g, 'merged', 7, {ps: both, o: o.id, n: o.name}); this.S.list = this.S.list.filter(x => x !== o); this.S.past = [...this.S.past, {id: o.id, kind: o.kind, w: o.w, x: o.x, name: o.name, names: o.names, at: o.at, ended: {at: this.now, why: {k: 'merged', into: g.id}}, customs: [], last: both}].slice(-10);
    }
    /** An insult sticks when more people outside have only heard ill of them than have joined. */
    slander(g) {
        if (!g.slur || g.names.length > 1 || this.now - g.slur.at < 2 * DAY) return;
        const ill = this.people().filter(p => !g.stakes[p] && (this.S.heard[p]?.[g.id] ?? []).reduce((n, r) => n + r[1], 0) < 0); if (ill.length < 2 && !(ill.length && this.custom(g, 'lean'))) return;
        g.name = {...g.slur.name, by: g.slur.by}; g.names.push(g.name); this.log(g, 'stuck', 6, {by: g.slur.by, was: g.names[0], n: g.name});
    }
    troubles() {
        const S = this.S, crop = S.field ? this.view.amount(S.field, stock('grain')) : 0;
        for (const t of S.trouble.filter(t => !t.over)) {
            t.ps = uniq([...t.ps, ...this.people().filter(p => this.npc(p) && this.at(p) === this.view.placeOf(REC) && this.awake(p))]);      // it is all anybody at the well talks about
            const cart = Object.keys(S.houses).find(h => S.houses[h].beyond), over = t.k === 'late' ? cart && this.view.placeOf(`h.${cart}`) !== S.houses[cart].at : t.k === 'poor' ? crop >= (S.crop ?? 0) + 14 : this.soundness() >= t.was + 15;
            if (!over) { if (this.now - t.at > 12 * DAY) t.over = this.now; continue; }
            t.over = this.now; const hit = S.list.map(g => [g, this.custom(g, 'omen')]).find(([, c]) => c?.trial === t.id);
            if (hit) { const [g, c] = hit, near = this.now - c.tried < 4 * DAY; near ? c.hits++ : c.miss++; this.log(g, near ? 'worked' : 'did not', 5, {t: t.k, hits: c.hits, miss: c.miss, days: Math.ceil((this.now - c.tried) / DAY)}); continue; }
            const sign = S.signs.findLast(s => s.at >= t.at - DAY && this.now - s.at < 4 * DAY), hungry = this.people().filter(p => this.npc(p) && (t.ps.includes(p) && (this.short(p) || this.now - (S.saw[p] ?? -NEVER) < 10 * DAY)));
            if (sign && hungry.length) S.luck.push({at: this.now, k: t.k, sign, ps: uniq([...hungry, sign.by, sign.to].filter(p => this.npc(p) && this.local(p)))});
        }
        S.crop = crop; S.trouble = S.trouble.filter(t => this.now - t.at < 30 * DAY).slice(-8); S.luck = S.luck.filter(r => this.now - r.at < WANTS.luck.span * DAY);
    }

    run() { this.listen(); this.daily(); this.evening(); this.jobs(); this.ideas(); this.meet(); return this.finish(); }
    finish() {
        const S = this.S, noon = (this.mod < this.noon ? this.day : this.day + 1) * DAY + this.noon; let next = noon;
        const due = t => { next = Math.min(next, Math.max(t, this.now + 1)); };
        for (const g of S.list) { if (g.stage) due(g.stage.at + 1); due(g.called === 2 ? g.next + 1 : g.called ? g.next - 35 : g.next - CALL); }
        if (S.eve !== this.day && S.list.some(g => g.rota?.length)) due(this.day * DAY + this.night - 90);
        for (const j of S.jobs) due(j.call ? j.call : j.t + 2);
        const out = [...this.ops, {op: 'state', holder: REC, value: S}]; if (this.told) out.push({op: 'state', holder: TOLD, value: this.told});
        if (this.view.amount(REC, 'wake') !== next) out.push({op: 'set', holder: REC, quantity: 'wake', amount: next, source: 'wake'});
        return [...out, ...this.pub];
    }
}

/** What a place remembers of what was done and said there until somebody next takes stock. */
function overhear(view, here, e) {
    const d = e.detail; let row = null, soon = false;
    switch (e.kind) {
    case KINDS.planned: if (d.way === 'guard') row = {t: 'plan', id: d.id, by: e.by, way: d.way, h: d.at}; break;
    case KINDS.done: if (d.way === 'guard') row = {t: 'done', id: d.id, by: e.by, way: d.way, good: d.good}; break;
    case KINDS.told: if (WORD.includes(d.kind) || String(d.about).startsWith('dg')) row = {t: 'told', by: e.by, to: d.to, about: d.about}; break;
    case K.answer: row = {t: 'answer', ...d}; soon = true; break;
    default: if (d?.deed && SEEN.includes(d.deed.k) && !d.deed.id.startsWith('dg')) { const {id, k, by, to, g, n, with: w} = d.deed; row = {t: 'seen', d: {id, k, by, to, g, n, ...(w ? {with: w} : {})}, ...(TROUBLE.includes(k) || ['dear', 'away'].includes(k) ? {here: view.present(here).filter(p => view.holder(p).tags.includes('v.person'))} : {})}; }
    }
    if (!row || !view.holder(REC)) return [];
    const had = view.state(here) ?? {heard: []}, ops = [{op: 'state', holder: here, value: {...had, heard: [...had.heard, {i: e.seq, at: view.clock, ...row}]}}];
    if (soon && view.amount(REC, 'wake') > view.clock + 1) ops.push({op: 'set', holder: REC, quantity: 'wake', amount: view.clock + 1, source: 'wake'});
    return ops;
}

export function createGroupsPack() {
    const mine = h => h.id === REC;
    return {
        id: G_PACK, revision: 0, quantities: [QUANTITIES.stock, QUANTITIES.condition, WAKE], reads: ['stock', 'condition', 'wake'], writes: ['stock', 'wake'], lifecycle: {acts: ['create', 'end']},
        publishes: [K.ask, K.sworn, K.duty, KINDS.goods_moved, KINDS.seen, KINDS.waiting], hears: HEARD,
        laws: [{
            id: 'gather', appliesTo: mine, horizon: (view, id) => Math.max(1, view.amount(id, 'wake') - view.clock),
            decide: (view, id) => view.clock < view.amount(id, 'wake') ? [] : new Gather(view).run(),
        }],
        reactors: [{id: 'overhear', on: HEARD, appliesTo: h => h.kind === 'place', react: overhear}],
    };
}
export {K as GROUP_KINDS};
