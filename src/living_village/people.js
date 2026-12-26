// The people pack: one law wakes a person when their day has something in it, lets them look, talk, eat,
// think and act, and puts them back to sleep until the next thing. Nobody is polled by the minute: `wake`
// is a quantity on each person, so a far Village settles in a few dozen segments a day and one jump equals
// many steps. Goods move only through Turn.move/make/use, which keep the books of what came in and went out.
import {DAY, KINDS, PACKS, PROPERTIES, QUANTITIES, stock} from './vocabulary.js';
import {DEFAULT_DRAW_ROOT, drawAt, drawsOf} from '../engine_records.js';
import {linkReach, worldLinks} from '../world_substrate.js';
import {DEEDS, amount, cap, clamp, dayOf, deedWords, eventLine, larder, learnDeed, learnStore, list, memory, num, ordinal, poss, tell, tieOf, topics, whenSaid, wordClause} from './word.js';
import {plotKey, answerAsk, headOf, output, usefulJob, meeting, nextOpen, pressing, quoteWay, reader, watchman, weigh, worth} from './plans.js';

const P = PACKS.people, NEVER = 1_000_000_000;
const WAKE = Object.freeze({id: 'wake', unit: 'minute', min: 0, max: NEVER});
const LOG_KEPT = 260, SAID_KEPT = 24;
export const PEOPLE_KINDS = Object.freeze([KINDS.seen, KINDS.told, KINDS.planned, KINDS.dropped, KINDS.done, KINDS.waiting, KINDS.answered, KINDS.goods_moved]);

// ---- one turn: a working copy over the world, written back as engine ops ----

export class Turn {
    constructor(view) { this.view = view; this.clock = view.clock; this.minds = {}; this.houseRows = {}; this.records = {}; this.dirty = new Set(); this.sums = new Map(); this.moves = {}; this.wakes = {}; this.out = []; this.memos = {}; }
    memo(key, make) { return this.memos[key] ??= make(); }
    record(name) { return this.records[name] ??= this.view.state(`v.${name}`); }
    edit(name) { this.dirty.add(`v.${name}`); return this.record(name); }
    mind(id) { return this.minds[id] ??= this.view.state(id); }
    mark(id) { this.dirty.add(id); }
    write(id) { this.mark(id); return this.mind(id); }
    house(id) { return this.houseRows[id] ??= this.view.state(`h.${id}`); }
    houseRow(id) { return this.house(id); }
    editHouse(id) { this.dirty.add(`h.${id}`); return this.house(id); }
    who(x) { return this.record('roster')[x]; }
    mindHouse(x) { return this.house(this.who(x).h); }
    isHouse(id) { return this.record('scene').houses.includes(id); }
    isPerson(id) { return this.record('scene').people.includes(id); }
    houseFor(id) { return this.isPerson(id) ? this.who(id).h : id; }
    people() { return this.record('scene').people; }
    houses() { return this.record('scene').houses; }
    mates(id) { return this.house(this.who(id).h).members.filter(x => x !== id); }
    placeOf(id) { return this.moves[id] ?? this.view.placeOf(id); }
    /** What a seller has out for sale: a miller keeps two days' flour back for the house. */
    onSale(h, g) { const H = this.house(h), held = this.amt(h, g); return g === 'flour' && H.mouths ? Math.max(0, held - H.mouths * H.loaf * 2) : held; }
    houseHere(h) { return this.placeOf(`h.${h}`) !== 'road'; }
    at(place) { return this.people().filter(x => this.placeOf(x) === place && !this.mind(x).go); }
    amt(h, g) { return this.view.amount(`h.${h}`, stock(g)) + (this.sums.get(`h.${h}|${stock(g)}`)?.n ?? 0); }
    qty(id, q) { return this.view.amount(id, q) + (this.sums.get(`${id}|${q}`)?.n ?? 0); }
    draw(...parts) { return this.view.draw(parts); }
    seedOf(id) { return this.memo(`seed ${id}`, () => this.draw('seed', id) % 1000); }
    walk(a, b) { return a === b ? 0 : this.memo(`from ${a}`, () => this.view.reach(a))[b] ?? 240; }
    toolsOf(h) { return this.record('scene').tools.filter(t => t.of === h).map(t => ({...t, sound: this.qty(t.id, 'condition')})); }
    looksHungry(id) { return (this.mindHouse(id).missed ?? 0) > 0; }
    asleep(m) { const t = this.clock % DAY; return !m.busy && !m.go && !(m.plan?.up) && m.keeps !== 'player' && (m.keeps === 'night' ? t >= 360 && t < 690 : t >= 1290 || t < 360); }
    atWell(m, day) { return m.keeps !== 'shop' || (day + this.seedOf(m.id)) % 2 === 0; }

    add(id, q, n, why) {
        const key = `${id}|${q}`, row = this.sums.get(key) ?? {id, q, n: 0, parts: []};
        if (!n) return;
        row.n += n; row.parts.push([n, why]); this.sums.set(key, row);
    }
    count(h, g, n) { const H = this.editHouse(h); H.count[g] = (H.count[g] ?? 0) + n; }
    /** `quiet` leaves the owner's own count alone, so they find it short in the morning. */
    move(from, to, g, n, why, quiet = false) {
        n = Math.min(n, this.amt(from, g)); if (n <= 0) return 0;
        this.add(`h.${from}`, stock(g), -n, why); this.add(`h.${to}`, stock(g), n, why);
        if (!quiet) this.count(from, g, -n);
        this.count(to, g, n);
        return n;
    }
    book(side, g, n, why) { const b = this.edit('books')[side]; (b[why] ??= {})[g] = (b[why][g] ?? 0) + n; }
    make(h, g, n, why) { if (n > 0) { this.add(`h.${h}`, stock(g), n, why); this.count(h, g, n); this.book('in', g, n, why); } }
    use(h, g, n, why) { n = Math.min(n, this.amt(h, g)); if (n > 0) { this.add(`h.${h}`, stock(g), -n, why); this.count(h, g, -n); this.book('out', g, n, why); } return n; }

    wake(id, t) { if (this.who(id)?.keeps === 'player') return; this.wakes[id] = Math.min(this.wakes[id] ?? this.view.amount(id, 'wake'), Math.max(t, this.clock + 1)); }
    sleep(id, t) { this.wakes[id] = Math.max(t, this.clock + 1); }
    step(id, to) { if (this.placeOf(id) !== to) this.moves[id] = to; }
    publish(kind, place, by, detail) { this.out.push({op: 'publish', kind, place, by, detail}); }
    said(row) { const t = this.edit('talk'); t.list = [...t.list, {at: this.clock, place: this.placeOf(row.s), ...row}].slice(-SAID_KEPT); this.publish(KINDS.told, this.placeOf(row.s), row.s, {to: row.l, about: row.d?.id ?? row.key, kind: row.d?.k ?? 'store'}); }

    /** Something somebody did. The doer knows; whoever is awake in the same place sees it (through the engine). */
    deed(row, {knows = [], hidden = false, place} = {}) {
        const a = this.edit('annals'), id = `d${a.next++}`, d = {id, at: this.clock, pl: place ?? (row.by ? this.placeOf(row.by) : 'lane'), from: 'eyes', sure: 96, ...row};
        for (const x of new Set([...(row.by ? [row.by] : []), ...(row.with ?? []), ...knows])) learnDeed(this, this.mind(x), {...d, root: x});
        if (!hidden) this.publish(KINDS.seen, d.pl, row.by ?? 'v', {deed: d});
        return id;
    }
    /** What a reader may later be told. `w` is how much it is worth telling. */
    log(row, w) {
        const a = this.edit('annals'), id = `e${a.next++}`;
        a.list.push({id, at: this.clock, w, ...row});
        if (a.list.length > LOG_KEPT) {
            const i = a.list.reduce((k, r, j) => j < LOG_KEPT / 2 && r.w < a.list[k].w ? j : k, 0);
            a.list.splice(i, 1);
        }
        return id;
    }
    ops() {
        const state = (holder, value) => ({op: 'state', holder, value}), ops = [];
        for (const {id, q, parts} of this.sums.values()) for (const [n, why] of parts) ops.push({op: 'add', holder: id, quantity: q, amount: n, source: why});
        for (const key of [...this.dirty].sort()) ops.push(state(key, this.minds[key] ?? (key.startsWith('h.') ? this.houseRows[key.slice(2)] : this.records[key.slice(2)])));
        for (const [id, t] of Object.entries(this.wakes)) if (this.view.amount(id, 'wake') !== t) ops.push({op: 'set', holder: id, quantity: 'wake', amount: t, source: 'wake'});
        for (const [holder, to] of Object.entries(this.moves)) ops.push({op: 'move', holder, to});
        return [...ops, ...this.out];
    }
}
const inside = view => ({...view, reach: from => Object.fromEntries(view.within(from, {kinds: ['path']}).map(r => [r.place, r.cost]))});

// ---- a person's day ----

const SLOTS = {
    day: [[0, 'sleep'], [360, 'home'], [390, 'work'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1290, 'sleep']],
    night: [[0, 'watch'], [360, 'sleep'], [690, 'home'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1260, 'watch']],
};
const ROUND = [[0, 'mill'], [150, 'holding'], [210, 'field'], [300, 'gate'], [1260, 'lane'], [1340, 'shop'], [1400, 'elder'], [1420, 'mill']];   // where the watch stands, by the minute
function slotNow(T, m) {
    const day = Math.floor(T.clock / DAY), mod = T.clock % DAY, rows = SLOTS[m.keeps === 'night' ? 'night' : 'day'];
    let i = rows.length - 1; while (rows[i][0] > mod) i--;
    let kind = rows[i][1], until = day * DAY + (rows[i + 1]?.[0] ?? DAY + rows[1][0]);
    if (kind === 'lane' && !T.atWell(m, day)) kind = 'work';
    return {kind, until, key: day * 10 + i, mod, day};
}

const bump = (T, m, key, v, extra) => {
    const old = m.xp[key], now = old ? Math.trunc(old[0] / (1 + Math.floor((T.clock - old[1]) / (10 * DAY)))) : 0;
    m.xp[key] = [clamp(now + v, -18, 14), T.clock, ...(extra ? [extra] : [])];
    const keys = Object.keys(m.xp); if (keys.length > 24) delete m.xp[keys.reduce((a, k) => m.xp[k][1] < m.xp[a][1] ? k : a)];
};

function turn(T, id) {
    const m = T.write(id), now = T.clock;
    if (m.keeps === 'cart') return cartTurn(T, m);
    if (m.go) { if (now < m.go.at) return T.sleep(id, m.go.at); T.step(id, m.go.to); m.go = null; }
    if (m.busy) { if (now < m.busy.end) return T.sleep(id, m.busy.end); const b = m.busy; m.busy = null; if (b.job) finishJob(T, m, b.job); }
    morning(T, m);
    look(T, m);
    meal(T, m);
    talk(T, m);
    consider(T, m);
    act(T, m);
}

/** Once a day, on waking: count the larder, mind the promises, heal. */
function morning(T, m) {
    const day = Math.floor(T.clock / DAY), mod = T.clock % DAY, H = T.house(m.h);
    if (m.day === day || mod < 330) return;
    m.day = day;
    if (m.hurt) m.hurt = Math.max(0, m.hurt - DAY);
    if (H.ate !== undefined && H.ate < day - 1) eat(T, m, H, day - 1);
    for (const g of ['bread', 'flour', 'grain', 'coin']) {
        const gone = (H.count[g] ?? 0) - T.amt(m.h, g);
        if (gone > 0) {
            T.editHouse(m.h).count[g] = T.amt(m.h, g);
            const id = T.deed({k: 'missing', by: null, to: m.h, g, n: gone, pl: H.at}, {knows: H.members});
            const s = suspect(T, m, g);
            T.log({k: 'missing', by: m.id, g, n: gone, who: s?.x ?? null, why: s?.why ?? null, deed: id}, 8);
            if (s) for (const x of H.members) learnDeed(T, T.write(x), {id: `${id}s`, k: 'stole', by: s.x, to: m.h, g, n: gone, at: T.clock, pl: H.at, from: m.id, root: m.id, sure: 45, guess: 1});
        } else if (gone < 0) T.editHouse(m.h).count[g] = T.amt(m.h, g);
    }
    if (day % 7 === 6 && H.members[0] === m.id) T.use(m.h, 'cloth', 1, 'worn out');
    const S = T.record('scene'), pr = T.record('promises');
    if (watchman(T) === m.id && day % S.watch.every === 0) for (const [by, n] of Object.entries(S.watch.dues)) {
        const row = T.edit('promises'); row.list.push({id: `p${row.next++}`, by: headOf(T, by), to: m.id, g: 'coin', n, due: (day + 1) * DAY + 1200, kind: 'watch'});
    }
    for (const p of pr.list) if (p.to === m.id && !p.broken && T.clock > p.due + DAY) {
        T.edit('promises'); p.broken = T.clock;
        const d = T.deed({k: 'broke', by: p.by, to: m.id, g: p.g, n: p.n}, {knows: [m.id], hidden: true});
        T.log({k: 'broke', by: p.by, to: m.id, g: p.g, n: p.n, kind: p.kind, had: T.amt(T.who(p.by).h, p.g), deed: d}, p.kind === 'loan' ? 8 : 5);
    }
    T.edit('promises').list = pr.list.filter(p => !(p.broken > 1 && T.clock > p.broken + 21 * DAY));
}

// Nobody saw it. People still think of someone: whoever they can't stand, or whoever was going without.
function suspect(T, m, g) {
    const rows = T.people().filter(x => T.mind(x).h !== m.h && !T.mindHouse(x).beyond && x !== 'player').map(x => {
        const hungry = m.deeds.find(d => d.k === 'hungry' && d.by === x), before = m.deeds.find(d => ['stole', 'raided'].includes(d.k) && d.by === x);
        return {x, v: (hungry ? 5 : 0) + (before ? 6 : 0) - tieOf(m, x).l, why: before ? {k: 'before'} : hungry ? {k: 'hungry', from: hungry.from, root: hungry.root} : {k: 'dislike'}};
    }).sort((a, b) => b.v - a.v || (a.x < b.x ? -1 : 1));
    return rows[0]?.v >= 4 ? rows[0] : null;
}

/** See what is in plain sight: open shelves and their prices, the crop, who is limping, who went without. */
function look(T, m) {
    const here = T.placeOf(m.id);
    if (T.asleep(m)) return;
    for (const x of T.at(here)) if (x !== m.id && T.mind(x).hurt && !m.deeds.some(d => d.k === 'hurt' && d.by === x)) learnDeed(T, m, {id: `d.limp.${x}`, k: 'hurt', by: x, at: T.clock, pl: here, from: 'eyes', root: m.id, sure: 96});
    for (const h of T.houses()) {
        if (h === m.h || T.placeOf(`h.${h}`) !== here) continue;
        const H = T.house(h); if (!H.open) continue;
        for (const g of H.player ? ['bread', 'flour', 'grain'] : Object.keys(H.sells)) {
            const n = T.onSale(h, g), c = H.sells[g], old = m.b[`${h}:${g}`];
            if (H.player && !n) continue;
            if (!old || old.n !== n || old.c !== c || T.clock - old.at > DAY) learnStore(T, m, `${h}:${g}`, {n, at: T.clock, from: 'eyes', root: m.id, sure: 96, ...(c !== undefined ? {c} : {})});
        }
    }
}

function talk(T, m) {
    if (T.asleep(m) || m.keeps === 'player') return;
    for (const x of T.at(T.placeOf(m.id))) {
        const o = T.mind(x);
        if (x === m.id || T.asleep(o) || o.busy?.quiet || T.clock - (m.talked[x] ?? -NEVER) < 170) continue;
        m.talked[x] = T.clock; T.write(x).talked[m.id] = T.clock;
        const say = (s, l) => { let k = s.h === l.h ? 3 : s.tr.mouth >= 6 ? 2 : 1; for (const topic of topics(T, s, l)) { if (!k--) break; tell(T, s, l, topic); } };
        say(m, o); if (o.keeps !== 'player') say(o, m);
        if (o.stir.length && (o.stir.some(r => r.key.startsWith('d') || o.plan?.rests.includes(r.key)))) T.wake(x, T.clock + 1);
    }
}

function eat(T, m, H, day) {
    T.editHouse(m.h).ate = day;
    if (!H.mouths) return;
    const halves = H.mouths * (H.ration ? 1 : 2) + (H.half ?? 0), loaves = halves >> 1;
    H.half = halves & 1;
    let left = loaves - T.use(m.h, 'bread', loaves, 'eaten');
    if (left && H.oven) left -= Math.floor(T.use(m.h, 'flour', Math.min(left, Math.floor(T.amt(m.h, 'flour') / H.loaf)) * H.loaf, 'eaten') / H.loaf);
    H.missed = left > 0 ? H.missed + 1 : 0;
    if (H.ration && reader(T, m.id).days() >= 60) H.ration = 0;
    for (const x of H.members) {
        const v = T.qty(x, 'vitality'), to = clamp(v + (left > 0 ? -7 : 5), 5, 100);
        T.add(x, 'vitality', to - v, left > 0 ? 'hunger' : 'supper');
    }
    if (left > 0) {
        T.deed({k: 'hungry', by: m.id, pl: T.placeOf(m.id)}, {knows: H.members});
        if (H.missed === 1 || H.missed % 3 === 0) T.log({k: 'hungry', by: m.id, n: H.missed}, 4 + Math.min(4, H.missed));
        for (const x of H.members) T.write(x).stir.push({key: 'bread', was: null, now: 0, from: 'eyes', root: x});
    }
}
function meal(T, m) {
    const mod = T.clock % DAY, day = Math.floor(T.clock / DAY), H = T.house(m.h);
    if (mod < 1140 || H.ate === day || T.placeOf(m.id) !== H.at) return;
    eat(T, m, H, day);
}

// ---- thinking ----

const TELL = {steal: 9, raid: 10, borrow: 5, beg: 5, pool: 6, hire: 5, undercut: 7, slander: 7, give: 5, warn: 7, dissuade: 7, guard: 6, sorry: 5, reprice: 4, tend: 4, dream: 3, ration: 4, mend: 4};
const snapshot = (T, m, keys) => keys.map(key => { const r = memory(m, key); if (!r) return null; const {told, ...row} = r; return {key, ...row}; }).filter(Boolean);
const wantOf = (T, C, q) => {
    const d = C.days(), top = q.terms.find(t => t[1] > 0);
    return {days: d, coin: C.own('coin'), top: top?.[0] ?? null, ...(top?.[2] ? {who: top[2], over: tieOf(C.m, top[2]).why, l: tieOf(C.m, top[2]).l} : {}), ...(C.H.missed ? {missed: C.H.missed} : {})};
};

function consider(T, m) {
    if (T.asleep(m) && !m.stir.length) return;
    const C = reader(T, m.id), why = m.stir, slot = slotNow(T, m).key, plan = m.plan;
    m.stir = [];
    if (plan) {
        if (plan.held || plan.pledge && !why.length || !why.length) return;
        const hit = why.find(r => plan.rests.includes(r.key));
        if (hit && !plan.pledge) {
            const again = quoteWay(C, plan.o);
            if (again.ok && again.score >= 3 && again.score >= plan.score - 14) { plan.score = again.score; return; }
            drop(T, m, {k: 'belief', key: hit.key, was: hit.was, n: hit.now, from: hit.from, root: hit.root, no: again.no ?? null});
        } else if (!plan.pledge) {
            const rival = weigh(C).find(q => q.ok);
            if (!rival || rival.way === plan.way || rival.score < plan.score + 14 + 5 * plan.i) return;
            drop(T, m, {k: 'rival', way: rival.way});
        } else return;
    } else if (!why.length && m.thought === slot) return;
    m.thought = slot;
    const list = weigh(C), top = list.find(q => q.ok);
    if (top && top.score > 4) return make(T, m, C, top, list);
    if (pressing(C) >= 2 && T.clock - (m.sat ?? -NEVER) > 4 * DAY) {
        m.sat = T.clock;
        const near = list.find(q => q.x || q.h);
        T.log({k: 'sat', by: m.id, want: {days: C.days(), coin: C.own('coin')}, way: near?.way ?? null, x: near?.x ?? near?.h ?? null, no: near?.no ?? null, term: near?.risk?.filter(t => t[1] < 0).at(-1) ?? near?.terms?.at(-1) ?? null, word: near ? snapshot(T, m, near.rests) : []}, 4);
    }
}

function make(T, m, C, q, list) {
    const {way, score, rests, steps, p, fx, bad, terms, risk, xp, ok, seen, ...o} = q;
    const other = list.find(x => x !== q && x.way !== way && (x.ok ? x.score > 0 : pressing(C)) && x.no !== 'they already owe there');
    const food = q.terms.some(t => t[0] === 'food' && t[1] > 5) || way === 'ration', topic = food ? 'food' : `${way} ${o.id ?? o.x ?? o.h ?? ''}`;
    const old = m.th?.[topic], fresh = old && T.clock - old.at < 4 * DAY;
    const id = `n${T.edit('annals').next++}`, th = fresh ? old.id : id;
    m.th = Object.fromEntries([...Object.entries(m.th ?? {}).filter(([, r]) => T.clock - r.at < 4 * DAY), [topic, {id: th, at: T.clock}]]);
    if (o.id && ['warn', 'dissuade'].includes(way)) m.xp[`warn:${plotKey(m, o.id)}`] = [0, T.clock];      // once is enough
    m.plan = {id, way, o: {way, ...o}, score, rests, steps, i: 0, th};
    const w = way === 'dream' && m.dream.done ? 1 : TELL[way] ?? (food && C.days() < 15 ? 2 : 0);
    const want = wantOf(T, C, q), word = snapshot(T, m, rests);
    m.plan.want = want;
    if (w) m.plan.log = T.log({k: 'plan', by: m.id, way, o: {...o}, th, p, want, word, terms: terms.slice(0, 3), but: terms.filter(t => t[1] < 0).at(-1) ?? null, other: other ? {way: other.way, x: other.x ?? other.h ?? null, no: other.no ?? null} : null}, w);
    T.publish(KINDS.planned, T.placeOf(m.id), m.id, {id, way, want: want.top, with: o.with ?? (o.x ? [o.x] : []), at: o.h ?? null});
}
function drop(T, m, because) {
    const {id, way, o, th, i} = m.plan;
    m.plan = null;
    for (const x of o.with ?? []) if (T.mind(x).plan?.pledge === id) { T.write(x).plan = null; T.wake(x, T.clock + 1); }
    if (TELL[way] || because.k === 'belief') T.log({k: 'drop', by: m.id, way, o, th, i, because}, (TELL[way] ?? 1) >= 5 ? 6 : 3);
    T.publish(KINDS.dropped, T.placeOf(m.id), m.id, {id, way, because});
}
function finish(T, m, good, facts = {}, w) {
    const {id, way, o, th, want} = m.plan, relief = good && want?.top === 'food' && want.days < 20 ? 1 : 0;
    m.plan = null; m.stir.push({key: 'self', was: null, now: null, from: 'eyes', root: m.id});
    bump(T, m, way, ['borrow', 'beg', 'hire', 'pool'].includes(way) ? (good ? -2 : -4) : good ? 1 : -5); if (o.x && ['borrow', 'beg', 'hire', 'pool'].includes(way)) bump(T, m, `ask:${o.x}`, good ? 1 : -4, good ? null : way);
    if (w || relief || w === undefined && TELL[way]) T.log({k: good ? 'done' : 'fail', by: m.id, way, o, th, ...(relief ? {relief, days: want.days} : {}), ...facts}, w || TELL[way] || 1);
    if (good && m.th?.food?.id === th && reader(T, m.id).days() >= 15) delete m.th.food;      // that trouble is over; the next is its own
    T.publish(KINDS.done, T.placeOf(m.id), m.id, {id, way, good});
    T.wake(m.id, T.clock + 1);
    return 'over';
}

// ---- acting ----

function act(T, m) {
    const id = m.id;
    let due = NEVER;
    for (let guard = 0; guard < 8 && m.plan && !m.plan.held; guard++) {
        const plan = m.plan, s = plan.steps[plan.i];
        if (!s) { finish(T, m, true); break; }
        if (s.t === null || s.t === undefined) {
            const C = reader(T, id), spot = s.do === 'ask' ? meeting(C, s.who ?? plan.o.x) : nextOpen(C, s.at ?? T.house(m.h).at, 400, 1050);
            if (!spot) { finish(T, m, false, {no: 'away'}); break; }
            Object.assign(s, spot);
        }
        const leave = s.t - T.walk(T.placeOf(id), s.at);
        if (T.clock < leave) { due = leave; break; }
        if (T.placeOf(id) !== s.at) { m.go = {to: s.at, at: T.clock + T.walk(T.placeOf(id), s.at)}; plan.up = 1; return T.sleep(id, m.go.at); }
        if (T.clock < s.t) { due = s.t; break; }
        if (s.mins && !s.begun) { s.begun = 1; m.busy = {end: T.clock + s.mins, quiet: s.do === 'guard' ? 0 : 1, ...(s.do === 'guard' ? {guard: plan.o.h} : {})}; return T.sleep(id, m.busy.end); }
        const r = DO[s.do](T, m, plan, s);
        if (r === 'over' || !m.plan) break;
        if (r === 'held') return T.sleep(id, m.plan.held);
        if (r?.again) { s.tries = (s.tries ?? 0) + 1; if (s.tries > 3) { finish(T, m, false, {no: 'away'}); break; } s.t = null; s.at = s.do === 'ask' ? null : s.at; if (s.do !== 'ask') s.t = T.clock + 40; else { const C = reader(T, id), spot = meeting(C, s.who ?? plan.o.x, T.clock + 60); if (!spot) { finish(T, m, false, {no: 'away'}); break; } Object.assign(s, spot); } continue; }
        plan.i++;
    }
    routine(T, m, due);
}

function routine(T, m, due) {
    const id = m.id, slot = slotNow(T, m), H = T.house(m.h), here = T.placeOf(id), end = Math.min(due, slot.until);
    const to = place => { if (place === here) return false; const at = T.clock + T.walk(here, place); if (at + T.walk(place, here) >= due) return false; m.go = {to: place, at}; T.sleep(id, at); return true; };
    if (slot.kind === 'watch') {
        const rows = m.hurt ? ROUND.filter(r => ['lane', 'gate'].includes(r[1])) : ROUND, k = rows.findLastIndex(r => r[0] <= slot.mod), row = rows[k < 0 ? rows.length - 1 : k];
        const nextAt = slot.day * DAY + (rows[k + 1]?.[0] ?? DAY);
        // The watch does not stand at a door whose owner broke the promise to pay it.
        const unpaid = T.record('promises').list.some(p => p.to === id && p.broken && T.house(T.mind(p.by).h).at === row[1]);
        if (slot.mod === 60 || slot.mod >= 1430) oldWound(T, m, slot.day);
        if (!unpaid && to(row[1])) return;
        return T.sleep(id, Math.min(nextAt, end));
    }
    if (slot.kind === 'lane') { if (to('lane')) return; return T.sleep(id, end); }
    if (slot.kind === 'work' && m.worked !== slot.key) {
        const job = chooseJob(T, m);
        if (job && T.clock + T.walk(here, job.at) + 200 <= Math.min(due, slot.until + 30)) {
            if (here !== job.at) { m.go = {to: job.at, at: T.clock + T.walk(here, job.at)}; return T.sleep(id, m.go.at); }
            m.worked = slot.key; m.busy = {end: T.clock + 200, job}; return T.sleep(id, m.busy.end);
        }
        if (!job) m.worked = slot.key;
    }
    if (to(H.at)) return;
    const supper = slot.day * DAY + 1140;
    T.sleep(id, H.ate !== slot.day && T.clock < supper ? Math.min(supper, end) : end);
}
// One round in forty, the leg gives. The draw is the night's; a hurt watch keeps to the well and the gate.
function oldWound(T, m, day) {
    if (m.hurt || m.wound === day || T.draw('wound', m.id, day) % 40) return;
    m.wound = day; m.hurt = 8 * DAY;
    T.log({k: 'hurt', by: m.id, deed: T.deed({k: 'hurt', by: m.id})}, 6);
}

// ---- trades ----

const REAP = {id: 'reap', at: 'field', takes: {}, gives: {}};
function chooseJob(T, m) {
    if (m.hurt) return null;
    const C = reader(T, m.id), H = C.H, F = T.memo('field', () => T.view.state('field.crop'));
    const home = (H.works ?? []).filter(w => m.keeps !== 'shop' || w.at === H.at), jobs = [...home, ...(m.keeps === 'shop' && home.some(w => output(w, g => C.own(g))) ? [] : [REAP])];   // a shop with something to do keeps its owner in
    let top = null;
    for (const w of jobs) {
        const tool = w.tool && T.toolsOf(m.h).find(t => t.id === w.tool);
        if (tool && tool.sound <= tool.stop) continue;
        if (T.mates(m.id).some(x => T.mind(x).busy?.job?.id === w.id && w.id !== 'reap')) continue;
        const got = w.id === 'reap' ? Math.floor(Math.min(F.reap, m.saw?.day === C.day ? m.saw.n : F.reap) * (T.house(m.h).tithe ? 5 : 4) / 5) : 0;
        const goods = w.id === 'reap' ? {grain: got} : output(w, g => C.own(g)); if (!goods) continue;
        const v = worth(C, {goods, tired: 2, mins: 2 * T.walk(H.at, w.at)}).v + T.draw(m.id, 'job', w.id, C.day) % 3;
        if (v > 0 && (!top || v > top.v)) top = {v, id: w.id, at: w.at, takes: w.takes, gives: w.gives, most: w.most, ...(w.tool ? {tool: w.tool, wear: w.wear} : {})};
    }
    return top;
}
function finishJob(T, m, job, h = m.h) {
    if (job.id === 'reap') {
        const n = Math.min(T.memo('field', () => T.view.state('field.crop')).reap, T.qty('field.crop', stock('grain')));
        m.saw = {day: Math.floor(T.clock / DAY), n: Math.min(30, T.qty('field.crop', stock('grain')) - n)};
        const tithe = T.houses().find(x => T.house(x).tithe && x !== h), cut = tithe ? Math.floor(n / T.house(tithe).tithe) : 0;
        T.add('field.crop', stock('grain'), -n, 'reaped');
        for (const [to, k] of [[h, n - cut], [tithe, cut]]) if (k > 0) { T.add(`h.${to}`, stock('grain'), k, 'reaped'); T.count(to, 'grain', k); }
        return n - cut;
    }
    const made = output(job, g => T.amt(h, g)); if (!made) return 0;
    for (const [g, n] of Object.entries(made)) n < 0 ? T.use(h, g, -n, job.id) : T.make(h, g, n, job.id);
    if (job.tool) {
        T.add(job.tool, 'condition', -job.wear, 'use');
        const t = T.toolsOf(h).find(x => x.id === job.tool);
        if (t && t.sound <= t.stop) T.log({k: 'stalled', by: m.id, name: t.name, deed: T.deed({k: 'stalled', by: null, pl: T.placeOf(m.id)}, {knows: T.house(h).members})}, 6);
    }
    return 1;
}

// ---- what each step does ----

const target = (T, h) => headOf(T, h);
const pay = (T, from, to, n, why) => T.move(from, to, 'coin', n, why);
const present = (T, x, m) => T.placeOf(x) === T.placeOf(m.id) && !T.mind(x).go && !T.asleep(T.mind(x));
const ASKS = {hire: 'hire', borrow: 'borrow', beg: 'beg', pool: 'pool', raid: 'raid', mend: 'mend', dream: 'help'};

const DO = {
    buy(T, m, plan) {
        const {h, g, n} = plan.o, H = T.house(h), c = H.sells[g], head = target(T, h);
        if (tieOf(T.mind(head), m.id).l <= -7) { const d = T.deed({k: 'refused', by: head, to: m.id}); return finish(T, m, false, {no: 'refused', x: head, over: tieOf(T.mind(head), m.id).why, deed: d}, 7); }
        const got = c === undefined ? 0 : Math.min(n, T.onSale(h, g), Math.floor(T.amt(m.h, 'coin') / c));
        if (got <= 0) return finish(T, m, false, {no: 'bare'}, 2);
        T.move(h, m.h, g, got, 'sold'); pay(T, m.h, h, got * c, 'sold');
        return finish(T, m, true, {n: got, c}, plan.want.days < 12 && g !== 'cloth' ? 2 : 0);
    },
    sell(T, m, plan) {
        const {h, g, n} = plan.o, H = T.house(h), c = H.buys[g], room = H.keep?.[g] ? Math.max(0, H.keep[g] * 2 - T.amt(h, g)) : n;
        if (T.placeOf(`h.${h}`) !== T.placeOf(m.id)) return finish(T, m, false, {no: 'away'}, 0);
        // A buyer with no coin pays in bread, at what bread goes for, if there is any past two days' own.
        const most = Math.min(n, room, T.amt(m.h, g)), got = Math.min(most, Math.floor(T.amt(h, 'coin') / c)), loaf = Math.min(...Object.entries(m.b).filter(([k, r]) => k.endsWith(':bread') && r.c).map(([, r]) => r.c));
        const loaves = got < most && !H.beyond && H.mouths && loaf < NEVER ? Math.min(Math.floor((most - got) * c / loaf), T.amt(h, 'bread') - 2 * H.mouths, 4) : 0;
        if (loaves > 0) {
            const more = Math.ceil(loaves * loaf / c); T.move(m.h, h, g, more, 'swapped'); T.move(h, m.h, 'bread', loaves, 'swapped');
            if (got <= 0) return finish(T, m, true, {n: more, swap: loaves, g, x: headOf(T, h)}, 4);
        }
        if (got <= 0) return finish(T, m, false, {no: 'full'}, 0);
        T.move(m.h, h, g, got, 'sold'); pay(T, h, m.h, got * c, 'sold');
        if (g === 'bread') return finish(T, m, true, {n: got, c, shop: T.house(m.h).sells.bread, deed: T.deed({k: 'away', by: m.id, n: got, c})}, 7);
        return finish(T, m, true, {n: got, c}, 0);
    },
    bake(T, m, plan) { const f = Math.min(plan.o.n, Math.floor(T.amt(m.h, 'flour') / T.house(m.h).loaf)); T.use(m.h, 'flour', f * T.house(m.h).loaf, 'bake'); T.make(m.h, 'bread', f, 'bake'); return finish(T, m, true, {n: f}, 0); },
    mill(T, m, plan) {
        const {h} = plan.o, tool = T.toolsOf(h)[0], n = Math.min(plan.o.n, T.amt(m.h, 'grain')), toll = Math.floor(n / 5);
        if (tool && tool.sound <= tool.stop) { learnDeed(T, m, {...(T.mind(headOf(T, h)).deeds.findLast(d => d.k === 'stalled') ?? {id: `d.${tool.id}.${Math.floor(T.clock / DAY)}`, k: 'stalled', by: null, at: T.clock}), from: 'eyes', root: m.id, sure: 96}); return finish(T, m, false, {no: 'stalled'}, 3); }
        T.move(m.h, h, 'grain', toll, 'toll'); T.use(m.h, 'grain', n - toll, 'grind'); T.make(m.h, 'flour', n - toll, 'grind');
        return finish(T, m, true, {n: n - toll}, 0);
    },
    ration(T, m) { T.editHouse(m.h).ration = 1; return finish(T, m, true, {}, 0); },
    ask(T, m, plan, s) {
        const x = s.who ?? plan.o.x;
        if (T.mindHouse(x).player) return atDoor(T, m, plan, ASKS[plan.way], x);
        if (!present(T, x, m)) return {again: 1};
        const o = plan.o, kind = plan.way === 'dream' && !s.helper ? 'share' : ASKS[plan.way], X = T.write(x);
        const D = plan.way === 'dream' ? T.record('dreams')[o.id] : null, g = kind === 'share' ? D.share : o.g;
        const r = answerAsk(T, x, {by: m.id, kind, g: kind === 'pool' || kind === 'help' || kind === 'mend' ? null : g, n: kind === 'share' ? 1 : o.n, h: o.h, all: o.n});
        const busy = kind === 'raid' && X.plan && !X.plan.pledge && TELL[X.plan.way] >= 6;
        if (r.yes && !busy) return agreed(T, m, plan, x, kind, r);
        const [why, , who] = r.why ?? ['need'], wtie = tieOf(X, who ?? m.id);
        const e = {k: 'refuse', by: x, to: m.id, way: plan.way, kind, o, th: plan.th, why, who: who ?? null, l: wtie.l, over: wtie.why, days: r.C.days()};
        if (kind === 'raid') {
            const d = {k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, plan: plan.id, root: x};
            T.log(e, 7);
            T.deed(d, {knows: [x], hidden: true});
            if (tieOf(X, m.id).l > 0) { m.ties[x] = {...tieOf(m, x), l: tieOf(m, x).l - 1}; }
            o.with = o.with.filter(y => y !== x);
            bump(T, m, `join:${x}`, -6);
            return o.with.length ? 'next' : (drop(T, m, {k: 'alone', x, why}), 'over');
        }
        if (kind === 'share') { T.log(e, 2); return 'next'; }
        if (kind === 'help' || kind === 'mend') { T.log(e, 3); if (D?.teacher) return finish(T, m, false, {no: 'refused', x}, 4); return 'next'; }
        T.log(e, 6); T.deed({k: 'refused', by: x, to: m.id});
        return finish(T, m, false, {no: 'refused', x}, 0);
    },
    fetch(T, m, plan) { const {h, c} = plan.o, f = 6 * T.record('scene').loaf; if (T.amt(h, 'flour') < f || T.amt(m.h, 'coin') < f * c) return finish(T, m, false, {no: 'bare'}); T.move(h, m.h, 'flour', f, 'sold'); pay(T, m.h, h, f * c, 'sold'); plan.fetched = 1; return 'next'; },
    poolbake(T, m, plan) {
        const {x, h, c, n} = plan.o, X = T.mind(x), f = 6 * T.record('scene').loaf;
        if (!plan.fetched) { if (T.amt(h, 'flour') < f || T.amt(m.h, 'coin') < f * c) return finish(T, m, false, {no: 'bare'}); T.move(h, m.h, 'flour', f, 'sold'); pay(T, m.h, h, f * c, 'sold'); }
        T.use(m.h, 'flour', f, 'bake'); T.make(m.h, 'bread', 6, 'bake'); T.move(m.h, X.h, 'bread', 6 - n, 'shared');
        const d = T.deed({k: 'pooled', by: m.id, to: x}, {knows: [x]});
        return finish(T, m, true, {n, x, deed: d});
    },
    toil(T, m, plan) {
        const {x, g, n} = plan.o, h = T.mind(x).h, H = T.house(h), job = usefulJob(reader(T, x));
        if (job) finishJob(T, m, job, h);
        const d = T.deed({k: 'helped', by: m.id, to: x}, {knows: [x]}), paid = T.move(h, m.h, g, n, 'wages');
        return finish(T, m, true, {n: paid, g, x, deed: d});
    },
    muster(T, m, plan) {
        const o = plan.o, here = o.with.filter(x => T.placeOf(x) === T.placeOf(m.id) && T.mind(x).plan?.pledge === plan.id), lost = o.with.filter(x => !here.includes(x));
        for (const x of [...here]) {
            const r = answerAsk(T, x, {by: m.id, kind: 'raid', g: o.g, n: o.n, all: o.n, h: o.h});
            if (!r.yes && r.v < -8) { here.splice(here.indexOf(x), 1); lost.push(x); T.write(x).plan = null; T.log({k: 'backed', by: x, to: m.id, way: 'raid', o, th: plan.th, why: r.why?.[0], who: r.why?.[2] ?? null}, 8); T.deed({k: 'turned', by: x}, {hidden: true}); }
        }
        o.with = here;
        const q = here.length ? quoteWay(reader(T, m.id), o) : null;
        if (!q?.ok || q.score < 3) { drop(T, m, here.length ? {k: 'thin', with: here, x: lost[0] ?? null} : {k: 'alone', x: lost[0] ?? null}); return 'over'; }
        const s = plan.steps[plan.i + 1];
        for (const x of here) Object.assign(T.write(x).plan, {steps: [{do: 'stand', at: s.at, t: s.t - 1}], i: 0, held: null}), T.wake(x, T.clock + 1);
        return 'next';
    },
    follow(T, m, plan) { plan.held = T.clock + 60; return 'held'; },      // there on time; if nobody comes for them they go home
    stand(T, m, plan) { plan.held = T.clock + 120; return 'held'; },
    raid(T, m, plan) {
        const o = plan.o, H = T.house(o.h), head = target(T, o.h), with_ = o.with.filter(x => T.placeOf(x) === T.placeOf(m.id));
        for (const x of with_) T.write(x).plan = null, T.wake(x, T.clock + 1);
        if (H.player) { plan.o.with = with_; return atDoor(T, m, plan, 'raid', head); }
        const bold = x => T.mind(x).tr.bold - (T.mind(x).hurt ? 4 : 0) + 1, near = T.at(T.placeOf(m.id)).filter(x => x !== m.id && !with_.includes(x));
        const arms = [m.id, ...with_].reduce((n, x) => n + bold(x), 0), against = near.reduce((n, x) => n + bold(x), 0);
        const won = T.draw('raid', plan.id) % 100 < clamp(50 + 6 * (arms - against), 5, 95);
        for (const x of near) T.wake(x, T.clock + 1);
        if (!won) {
            const by = near.reduce((a, x) => bold(x) > bold(a) ? x : a, near[0] ?? head), d = T.deed({k: 'stood', by, to: o.h}, {knows: near});
            for (const x of near) learnDeed(T, T.write(x), {id: `${d}m`, k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, at: T.clock, pl: H.at, from: 'eyes', root: x, sure: 96, plan: plan.id});
            return finish(T, m, false, {no: 'stood', x: by, with: with_, deed: d}, 10);
        }
        const all = Math.min(o.n, T.amt(o.h, o.g)), each = Math.floor(all / (with_.length + 1));
        for (const x of with_) T.move(o.h, T.mind(x).h, o.g, each, 'raided');
        const got = T.move(o.h, m.h, o.g, all - each * with_.length, 'raided');
        const d = T.deed({k: 'raided', by: m.id, to: o.h, g: o.g, n: all, with: with_}, {knows: H.members});
        bump(T, m, `did:${head}`, 0, {g: o.g, n: got});
        return finish(T, m, true, {n: all, with: with_, past: near, deed: d}, 10);
    },
    take(T, m, plan) {
        const o = plan.o, H = T.house(o.h), head = target(T, o.h);
        if (H.player) return atDoor(T, m, plan, 'steal', head);
        const up = T.at(T.placeOf(m.id)).find(x => x !== m.id && !T.asleep(T.mind(x)) && T.mind(x).h !== m.h);
        if (up) {
            const d = T.deed({k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, plan: plan.id}, {knows: [up], hidden: true});
            m.ties[up] = tieOf(m, up); T.wake(up, T.clock + 1);
            return finish(T, m, false, {no: 'awake', x: up, sat: T.mind(up).busy?.guard === o.h ? 1 : 0, deed: d}, 9);
        }
        const heard = H.members.filter(x => T.placeOf(x) === H.at && T.draw('heard', x, plan.id) % 100 < 14 + 3 * T.mind(x).tr.bold), n = T.move(o.h, m.h, o.g, o.n, 'stolen', true);
        if (!n) return finish(T, m, false, {no: 'bare'}, 6);
        const d = T.deed({k: 'stole', by: m.id, to: o.h, g: o.g, n}, {knows: heard, hidden: true});
        if (heard.length) T.editHouse(o.h).count[o.g] -= n;
        bump(T, m, `did:${head}`, 0, {g: o.g, n});
        return finish(T, m, true, {n, seen: heard, deed: d, secret: heard.length ? 0 : 1}, 9);
    },
    bakefor(T, m) { const L = T.house(m.h).loaf, k = Math.min(8, Math.floor(T.amt(m.h, 'flour') / L)); T.use(m.h, 'flour', k * L, 'bake'); T.make(m.h, 'bread', k, 'bake'); return 'next'; },
    hawk(T, m, plan) {
        const {c, x} = plan.o; let sold = 0; const to = [];
        for (const y of T.at('lane')) {
            const Y = T.mind(y), C = reader(T, y); if (Y.h === m.h || !C.H.mouths || Y.h === T.mind(x).h) continue;
            let top = null; for (let k = 1; k <= 4 && k <= T.amt(m.h, 'bread') && k * c <= C.own('coin'); k++) { const v = worth(C, {goods: {bread: k, coin: -k * c}, to: {[x]: -1}}).v; if (v > (top?.v ?? 2)) top = {k, v}; }
            if (top) { T.move(m.h, Y.h, 'bread', top.k, 'sold'); pay(T, Y.h, m.h, top.k * c, 'sold'); sold += top.k; to.push(y); }
        }
        const d = T.deed({k: 'undercut', by: m.id, to: x}, {knows: to});
        return finish(T, m, sold > 0, {n: sold, c, x, to, deed: d});
    },
    slander(T, m, plan, s) {
        const y = s.who, x = plan.o.x; if (!present(T, y, m)) return {again: 1};
        m.xp[`story:${x}`] = [0, T.clock];         // told once; it does its own walking after that
        const Y = T.write(y), believed = tieOf(Y, m.id).t * 2 + 3 - tieOf(Y, x).l - tieOf(Y, x).t > 0;
        const a = T.edit('annals'), lie = {id: `d${a.next++}`, k: 'short', by: x, at: T.clock, pl: T.placeOf(m.id), from: m.id, root: m.id, sure: believed ? 60 : 15, lie: 1};
        if (believed) { learnDeed(T, Y, lie); T.said({s: m.id, l: y, d: lie, q: tieOf(m, x).l}); }
        else T.deed({k: 'slander', by: m.id, to: x}, {knows: [y], hidden: true});
        return finish(T, m, believed, {x, y, over: tieOf(m, x).why});
    },
    reprice(T, m, plan, s) {
        const H = T.editHouse(m.h), g = plan.o.g, was = H.sells[g]; H.fair ??= was; H.moved = T.clock; H.sells[g] = s.c;
        const d = s.c > H.fair && s.c > was ? T.deed({k: 'dear', by: m.id, g, n: s.c}) : null;
        return finish(T, m, true, {was, g, c: s.c, ...(d ? {deed: d} : {})}, Math.abs(s.c - H.fair) * 4 > H.fair ? 4 : 2);
    },
    repay(T, m, plan) {
        const pr = T.edit('promises'), p = pr.list.find(p => p.id === plan.o.id), x = p?.to;
        if (!p) return finish(T, m, true, {}, 0);
        if (!present(T, x, m)) return {again: 1};
        const {g, all: n} = plan.o; if (T.amt(m.h, g) < n) return finish(T, m, false, {no: 'short'}, 4);
        T.move(m.h, T.mind(x).h, g, n, 'repaid'); pr.list = pr.list.filter(q => q !== p);
        if (p.kind !== 'loan' && !p.broken) return finish(T, m, true, {}, 0);
        const d = T.deed({k: 'repaid', by: m.id, to: x, g, n}, {knows: [x]});
        return finish(T, m, true, {x, g, n, late: p.broken ? 1 : 0, kind: p.kind, deed: d}, p.kind === 'loan' ? 5 : p.broken ? 4 : 0);
    },
    give(T, m, plan) {
        const {x, g, n} = plan.o; if (!T.mindHouse(x).player && !present(T, x, m)) return {again: 1};
        m.xp[`fed:${x}`] = [0, T.clock];
        const got = T.move(m.h, T.mind(x).h, g, n, 'given'); if (!got) return finish(T, m, false, {no: 'bare'}, 0);
        return finish(T, m, true, {x, g, n: got, deed: T.deed({k: 'gave', by: m.id, to: x, g, n: got}, {knows: [x]})});
    },
    warn(T, m, plan) {
        const {x, id} = plan.o, d = memory(m, id); if (!d) return finish(T, m, false, {}, 0);
        if (T.mindHouse(x).player) { const {told, ...row} = d; learnDeed(T, T.write(x), {...row, from: m.id}); T.said({s: m.id, l: x, d: row, q: tieOf(m, d.by).l}); return finish(T, m, true, {x, d: row}, 8); }
        if (!present(T, x, m)) return {again: 1};
        tell(T, m, T.write(x), {d: m.deeds.find(y => y.id === id)}); T.wake(x, T.clock + 1);
        const {told, ...row} = d;
        return finish(T, m, true, {x, d: row, deed: T.deed({k: 'warned', by: m.id, to: x}, {knows: [x]})});
    },
    dissuade(T, m, plan) {
        const {x, id} = plan.o, d = memory(m, id); if (!present(T, x, m)) return {again: 1};
        const X = T.write(x), live = X.plan && d && X.plan.id === d.plan;
        const heed = live && 6 * tieOf(X, m.id).l + 4 * X.tr.honest > X.plan.score + 10;
        if (heed) drop(T, X, {k: 'talked', x: m.id});
        return finish(T, m, !!heed, {x, no: live ? 'unmoved' : 'over', d: d && {k: d.k, to: d.to, g: d.g, from: d.from, root: d.root}}, live ? 8 : 0);
    },
    guard(T, m, plan) { return finish(T, m, true, {h: plan.o.h}, 3); },
    sorry(T, m, plan) {
        const {x, back, g, n} = plan.o; if (!present(T, x, m)) return {again: 1};
        const did = m.xp[`did:${x}`]; delete m.xp[`did:${x}`]; m.xp[`sorry:${x}`] = [0, T.clock];
        const sent = back ? T.move(m.h, T.mind(x).h, g, n, 'returned') : 0;
        const d = T.deed({k: sent ? 'amends' : 'sorry', by: m.id, to: x, ...(sent ? {g, n: sent} : {})}, {knows: [x]});
        return finish(T, m, true, {x, back: sent, g: g ?? null, did: did ? 1 : 0, over: tieOf(m, x).why, deed: d});
    },
    tend(T, m, plan) { const {x, id} = plan.o; m.xp[`tend:${id}`] = [0, T.clock]; T.write(x).hurt = Math.max(0, T.mind(x).hurt - 3 * DAY); return finish(T, m, true, {x, deed: T.deed({k: 'helped', by: m.id, to: x}, {knows: [x]})}); },
    mend(T, m, plan) { const t = T.toolsOf(m.h).find(t => t.id === plan.o.id); T.add(t.id, 'condition', Math.min(100 - t.sound, plan.helped ? 60 : 40), 'mended'); const d = plan.helped ? T.deed({k: 'helped', by: plan.helped, to: m.id}, {knows: [plan.helped]}) : null; return finish(T, m, true, {name: t.name, x: plan.helped ?? null, stopped: plan.o.stopped, ...(d ? {deed: d} : {})}, plan.o.stopped ? 5 : 3); },
    dream(T, m, plan) {
        const S = T.record('scene'), id = plan.o.id, D = T.record('dreams')[id], dr = m.dream;
        if (!dr.done) {
            for (const [g, n] of Object.entries(D.needs)) if (T.amt(m.h, g) < n) { dr.rest = Math.floor(T.clock / DAY) + 4; return finish(T, m, false, {no: 'short', g}, 4); }
            for (const [g, n] of Object.entries(D.needs)) g === 'coin' ? T.use(m.h, g, n, 'spent in Town') : T.use(m.h, g, n, D.share === g ? 'eaten' : 'built');
        }
        dr.done += plan.helped ? 2 : 1; dr.with = [...new Set([...(dr.with ?? []), ...(plan.helped ? [plan.helped] : []), ...(plan.shared ?? [])])];
        if (dr.done < D.days) return finish(T, m, true, {part: 1}, 1);
        const G = D.gives, people = dr.with; dr.i++; dr.done = 0; dr.with = []; dr.rest = Math.floor(T.clock / DAY) + S.dreamRest;
        const warm = (x, l, t = 0) => { const X = T.write(x), old = tieOf(X, m.id); X.ties[m.id] = {...old, l: clamp(old.l + l, -10, 10), t: clamp(old.t + t, 0, 10)}; };
        if (G.all || G.trust) for (const x of T.people()) if (T.mind(x).h !== m.h && !T.mindHouse(x).beyond) warm(x, G.all ?? 0, G.trust ?? 0);
        if (G.like) warm(G.like[0], G.like[1]);
        if (G.skill && !T.house(m.h).works.some(w => w.id === G.skill)) { const w = T.houses().flatMap(h => T.house(h).works ?? []).find(w => w.id === G.skill); T.editHouse(m.h).works.push(w); }
        if (G.tool) T.add(G.tool[0], 'condition', Math.min(100 - T.qty(G.tool[0], 'condition'), G.tool[1]), 'mended');
        return finish(T, m, true, {does: D.does, with: people.filter(x => x !== D.teacher), deed: T.deed({k: 'done', by: m.id, does: D.does})}, 6);
    },
};

/** A neighbour said yes. What was asked for changes hands now, or the two of them have an appointment. */
function agreed(T, m, plan, x, kind, r) {
    const o = plan.o, X = T.mind(x), e = {k: 'agree', by: x, to: m.id, way: plan.way, kind, o, th: plan.th, why: r.why?.[0] ?? null, who: r.why?.[2] ?? null, l: tieOf(X, m.id).l, over: tieOf(X, m.id).why};
    if (kind === 'beg') { const n = T.move(X.h, m.h, o.g, o.n, 'given'); return finish(T, m, true, {x, g: o.g, n, deed: T.deed({k: 'gave', by: x, to: m.id, g: o.g, n}, {knows: [x]}), agree: 1}, 6); }
    if (kind === 'borrow') {
        const n = T.move(X.h, m.h, o.g, o.n, 'lent'), pr = T.edit('promises'), due = (Math.floor(T.clock / DAY) + 7) * DAY + 1200;
        const free = e.l >= 6 && !o.c;          // a close friend will not hear of being paid back
        if (!free) pr.list.push({id: `p${pr.next++}`, by: m.id, to: x, g: o.c ? 'coin' : o.g, n: o.c ? n * o.c : n, due, kind: 'loan'});
        return finish(T, m, true, {x, g: o.g, n, ...(free ? {free: 1} : {due}), deed: T.deed({k: free ? 'gave' : 'lent', by: x, to: m.id, g: o.g, n}, {knows: [x]}), agree: 1}, 6);
    }
    if (kind === 'share') { const g = T.record('dreams')[o.id].share; T.move(X.h, m.h, g, 1, 'given'); plan.shared = [...(plan.shared ?? []), x]; return 'next'; }
    if (kind === 'help' || kind === 'mend') { plan.helped = x; T.log(e, 2); return 'next'; }
    if (kind === 'raid') { T.log(e, 7); const s = plan.steps.find(s => s.do === 'muster'); T.write(x).plan = {pledge: plan.id, id: `${plan.id}.${x}`, way: 'raid', o: {way: 'raid', h: o.h, g: o.g, n: o.n, with: []}, rests: plan.rests, score: r.v, steps: [{do: 'follow', at: s.at, t: s.t - 5}], i: 0, th: plan.th}; T.wake(x, T.clock + 1); return 'next'; }
    if (kind === 'hire') Object.assign(plan.steps[plan.i + 1], {at: usefulJob(r.C)?.at ?? T.house(X.h).at});
    T.log(e, 3);
    return 'next';
}

// ---- the player's door ----

const WAITS = {hire: 720, borrow: 720, beg: 720, pool: 720, help: 720, mend: 720, raid: 240, steal: 120};
/** Whatever needs the player's word stops here and nothing changes hands until it is given. If it never is,
 *  the caller goes home with nothing; only an answer lets anything of the player's be taken. */
function atDoor(T, m, plan, kind, x) {
    const door = T.edit('door'), id = `w${door.next++}`, until = T.clock + WAITS[kind];
    door.list.push({id, kind, by: m.id, to: x, with: plan.o.with ?? [], h: plan.o.h ?? T.mind(x).h, g: plan.o.g ?? null, n: plan.o.n ?? null, at: T.clock, until, plan: plan.id, th: plan.th, want: plan.want ?? null, word: snapshot(T, m, plan.rests)});
    plan.held = until; plan.door = id; plan.up = 1;
    T.publish(KINDS.waiting, T.placeOf(m.id), m.id, {id, kind});
    return 'held';
}
function doorLapsed(T, m) {
    const door = T.edit('door'), w = door.list.find(w => w.id === m.plan.door); door.list = door.list.filter(x => x !== w);
    finish(T, m, false, {no: 'unanswered', x: 'player', kind: w?.kind}, 4);
}

// ---- the cart and the field ----

function cartTurn(T, m) {
    const S = T.edit('scene'), c = S.cart, day = Math.floor(T.clock / DAY), mod = T.clock % DAY, H = T.editHouse(m.h), goods = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'];
    if (T.houseHere(m.h)) {
        if (mod < c.to) { look(T, m); talk(T, m); return T.sleep(m.id, Math.min(day * DAY + c.to, T.clock + 170)); }
        for (const g of goods) T.use(m.h, g, T.amt(m.h, g), 'gone to Town');
        T.step(m.id, 'road'); T.step(`h.${m.h}`, 'road');
        c.next = day + c.every; c.told = null; m.b = {}; m.plan = null; m.stir = [];
        return T.sleep(m.id, c.next * DAY + c.from);
    }
    if (c.told !== c.next && T.draw('cart', c.next) % c.late === 0 || c.hold && c.told !== c.next) {   // the road was bad: everyone at the well sees she has not come
        c.told = c.next; c.arrives = c.next + 1 + T.draw('road', c.next) % 3; if (c.hold) { c.arrives = c.next + c.hold; c.hold = 0; }
        const d = T.deed({k: 'late', by: null, pl: 'lane'});
        T.log({k: 'late', by: m.id, deed: d}, 5);
        return T.sleep(m.id, c.arrives * DAY + c.from);
    }
    if (c.told === c.next && day < c.arrives) return T.sleep(m.id, c.arrives * DAY + c.from);
    c.told = c.next;
    for (const g of goods) T.make(m.h, g, c.load[g] ?? 0, 'from Town');
    T.step(m.id, 'lane'); T.step(`h.${m.h}`, 'lane');
    const price = ([a, b], ...k) => a + T.draw('town', c.next, ...k) % (b - a + 1);
    for (const [g, r] of Object.entries(c.pays)) H.buys[g] = price(r, 'pays', g);
    for (const [g, r] of Object.entries(c.asks)) H.sells[g] = price(r, 'asks', g);
    for (const [h, n] of Object.entries(S.notes ?? {})) { const p = T.edit('promises'), by = headOf(T, h); if (!p.list.some(x => x.kind === 'note' && x.by === by)) p.list.push({id: `p${p.next++}`, by, to: m.id, g: 'coin', n, due: day * DAY + c.to, kind: 'note'}); }
    T.log({k: 'cart', by: m.id, late: day > c.next ? 1 : 0}, 1);
    T.sleep(m.id, T.clock + 1);
}

function fieldTurn(view) {
    const f = view.state('field.crop'), T = new Turn(inside(view)), day = Math.floor(view.clock / DAY), have = view.amount('field.crop', stock('grain'));
    if (!f.bad && T.draw('rats', day) % f.rats === 0) { f.bad = 5; const eaten = Math.floor(have / 2); T.add('field.crop', stock('grain'), -eaten, 'rats'); if (eaten) T.book('out', 'grain', eaten, 'rats'); T.log({k: 'poor', by: null, deed: T.deed({k: 'poor', by: null, pl: 'field'})}, 6); }
    else if (f.bad) f.bad--;
    const spread = f.grow * (75 + T.draw('grown', day) % 51) * f.weeks[Math.floor(day / 7) % f.weeks.length] / 10000, n = Math.min(f.most - T.qty('field.crop', stock('grain')), Math.floor(spread * f.poor / 100 / (f.bad ? 4 : 1)));
    if (n > 0) { T.add('field.crop', stock('grain'), n, 'grown'); T.book('in', 'grain', n, 'grown'); }
    T.sleep('field.crop', view.clock + DAY);
    return [{op: 'state', holder: 'field.crop', value: f}, ...T.ops()];
}

// ---- the pack ----

export function createPeoplePack() {
    const isPerson = h => h.tags.includes('v.person');
    const due = (view, id) => view.clock >= view.amount(id, 'wake');
    const rest = (view, id) => { const w = view.amount(id, 'wake'); return w >= NEVER ? Infinity : Math.max(1, w - view.clock); };
    return {
        id: P, revision: 0,
        quantities: [QUANTITIES.stock, QUANTITIES.want, QUANTITIES.vitality, QUANTITIES.condition, WAKE],
        properties: [PROPERTIES.alive, PROPERTIES.flammable, PROPERTIES.perishable],
        reads: ['stock', 'want', 'vitality', 'condition', 'wake'], writes: ['stock', 'vitality', 'condition', 'wake'],
        publishes: [...PEOPLE_KINDS], hears: [KINDS.seen, KINDS.spoiled, KINDS.caught_fire],
        laws: [{
            id: 'field', appliesTo: h => h.tags.includes('v.field'), horizon: rest,
            decide: (view, id) => due(view, id) ? fieldTurn(view) : [],
        }, {
            id: 'day', appliesTo: isPerson, horizon: rest,
            decide: (view, id) => {
                if (!due(view, id) || view.amount(id, 'wake') >= NEVER) return [];      // the player is never woken: only they decide what they do
                const T = new Turn(inside(view)), m = T.mind(id);
                if (m.plan?.held && view.clock >= m.plan.held) { T.mark(id); m.plan.door ? doorLapsed(T, m) : m.plan = null; }
                turn(T, id);
                return T.ops();
            },
        }],
        reactors: [{
            // Whoever is awake in the place sees what was done there.
            id: 'witness', on: [KINDS.seen], appliesTo: isPerson,
            react: (view, id, effect) => {
                const d = effect.detail?.deed; if (!d || d.hush || d.by === id) return [];
                const T = new Turn(inside(view)), m = T.mind(id);
                if (T.asleep(m) || m.deeds.some(x => x.id === d.id && x.by)) return [];
                if (learnDeed(T, m, {...d, from: 'eyes', root: id}) && m.stir.length && m.keeps !== 'player' && !m.busy && !m.go) T.wake(id, T.clock + 1);
                return T.ops();
            },
        }, {
            // Damp, rot or fire took it, in front of the owner: a loss, and nobody to blame for it.
            id: 'loss', on: [KINDS.spoiled, KINDS.caught_fire], appliesTo: h => h.tags.includes('v.house'),
            react: (view, id) => { const H = view.state(id); for (const g of Object.keys(H.count)) H.count[g] = view.amount(id, stock(g)); return [{op: 'state', holder: id, value: H}]; },
        }],
    };
}

// ---- from outside: the player, the host, readers ----

const worldOf = x => x.world ?? x;
/** A Turn over a settled world, for a player's act or a reader. Draws come from the engine's root when given one. */
export function outsideTurn(x) {
    const world = worldOf(x), draws = x.draws ?? drawsOf(DEFAULT_DRAW_ROOT), links = worldLinks(world);
    return new Turn({clock: world.clock, state: id => structuredClone(world.holders[id]?.state[P] ?? null), amount: (id, q) => world.holders[id].quantities[q] ?? 0,
        placeOf: id => world.holders[id]?.place ?? id, draw: parts => drawAt(draws, 'law', P, ...parts),
        reach: from => Object.fromEntries([...linkReach(links, from, {kinds: ['path']}).values()].map(r => [r.place, r.cost]))});
}
export const outsideOps = T => T.ops().map(op => op.op === 'state' ? {...op, pack: P} : op);
export {finish, drop, bump, make, act as proceed, TELL, P as PEOPLE_PACK, look};

// ---- readers ----

function names(T) {
    const ro = T.record('roster'), dreams = () => T.record('dreams');
    const name = id => id === 'player' ? 'you' : ro[id]?.name ?? (T.isHouse(id) ? T.house(id).name : id);
    return {N: name, name, P: (id, k) => T.isPerson(id) ? T.mind(id).they[k] : ['they', 'them', 'their'][k], house: h => T.house(h).player ? 'you' : T.house(h).name,
        homeName: h => T.view.state(T.house(h).at === 'road' ? 'lane' : T.house(h).at)?.name ?? h, place: p => T.view.state(p)?.name ?? p,
        dream: id => dreams()[id].name, tool: id => T.record('scene').tools.find(t => t.id === id)?.name ?? id, over: (a, b) => tieOf(T.mind(a), b).why,
        grudgers: e => T.people().filter(y => y !== 'player' && y !== e.by && T.who(y).h !== T.who(e.by)?.h && !T.mindHouse(y).beyond && (r => r && r.l < 0 && typeof r.why === 'object' && r.why?.at === e.at && ['away', 'broke', 'stole', 'raided', 'undercut', 'slander'].includes(r.why.k))(T.mind(y).ties[e.by])),
        proper: line => T.people().some(p => line.startsWith(name(p)) && p !== 'player') || /^(I|Town)\b/.test(line)};
}

/** Decisions that are the player's: who is at the door, what they want, and the ways to answer. */
export function waiting(x) {
    const T = outsideTurn(x), S = names(T);
    return T.record('door').list.map(w => ({...w, who: S.N(w.by), text: doorText(S, w), ways: ANSWERS[w.kind].map(([id, label]) => ({id, label: label(S, w)}))}));
}
const doorText = (S, w) => {
    const he = S.P(w.by, 0), many = he === 'they', others = w.with.length ? ` and ${list(w.with.map(S.N))}` : '', need = w.want && larder(w.want)?.replace(/^had/, many ? 'have' : 'has').replace(/^was/, many ? 'are' : 'is'), what = w.g ? amount(w.g, w.n) : '';
    const word = wordClause({...S, name: () => he}, w.by, w.word?.filter(r => r.key.startsWith('player'))), said = word ? ` ${cap(word)}.` : '';
    if (w.kind === 'raid') return `${cap(S.N(w.by))}${others} ${w.with.length ? 'are' : 'is'} standing in your yard in the dark. They have come for ${what}.${said}`;
    if (w.kind === 'steal') return `Someone is at your barn. It is ${S.N(w.by)}, and ${he} ${he === 'they' ? 'have' : 'has'} not seen you.${said}`;
    if (w.kind === 'hire') return `${cap(S.N(w.by))} is at the door. ${cap(he)} ${need ?? (many ? 'need work' : 'needs work')} and would work half a day for ${what}.${said}`;
    return `${cap(S.N(w.by))} is at the door. ${cap(he)} ${need ?? 'could use some help'} and ${he === 'they' ? 'ask' : 'asks'} for ${what}${w.kind === 'borrow' ? ', to be paid back in a week' : ''}.${said}`;
};
const share = w => w.g === 'bread' ? 1 + w.with.length : Math.min(w.n, 10 * (1 + w.with.length));
const ANSWERS = {
    hire: [['yes', (S, w) => `Take ${S.P(w.by, 1)} on for ${amount(w.g, w.n)}`], ['give', (S, w) => `Give ${S.P(w.by, 1)} ${amount(w.g, w.n)} and send ${S.P(w.by, 1)} home`], ['no', () => 'Say no']],
    borrow: [['yes', (S, w) => `Lend ${amount(w.g, w.n)}`], ['give', (S, w) => `Give ${amount(w.g, w.n)} and ask for nothing back`], ['no', () => 'Say no']],
    beg: [['give', (S, w) => `Give ${amount(w.g, w.n)}`], ['work', (S, w) => `Give it for half a day’s work`], ['no', () => 'Say no']],
    raid: [['feed', (S, w) => `Hand out ${amount(w.g, share(w))} and talk`], ['stand', () => 'Stand in the doorway'], ['let', (S, w) => `Let them take ${amount(w.g, w.n)}`]],
    steal: [['call', (S, w) => `Say ${poss(S.N(w.by))} name out loud`], ['feed', (S, w) => `Walk out with ${amount(w.g, share(w))} for ${S.P(w.by, 1)}`], ['let', () => 'Say nothing and let it go']],
};

/** Ops for one answer; apply them with applyEngineOps(engine, ops, 'player'). `arms` lets the host bring the player's real strength (0 to 20). */
export function answer(x, id, choice, {arms = null} = {}) {
    const T = outsideTurn(x), door = T.edit('door'), w = door.list.find(r => r.id === id);
    if (!w) throw new Error(`Nothing called ${id} is waiting.`);
    if (!ANSWERS[w.kind].some(([k]) => k === choice)) throw new Error(`${choice} is not one of the ways to answer that.`);
    door.list = door.list.filter(r => r !== w);
    const m = T.write(w.by), me = T.write('player'), all = [w.by, ...w.with], g = w.g;
    m.plan.held = null; m.plan.up = 0;
    const like = (who, l, t) => { const M = T.write(who), o = tieOf(M, 'player'); M.ties.player = {l: clamp(o.l + l, -10, 10), t: clamp(o.t + t, 0, 10), why: {k: l > 0 ? 'fed' : 'refused', to: who, at: T.clock, from: 'eyes', root: who}}; };
    const hand = (n, k) => { const got = T.move('player', m.h, g, n, k === 'lent' ? 'lent' : 'given'); return {got, d: T.deed({k, by: 'player', to: w.by, g, n: got}, {knows: all})}; };
    let good = false, facts = {x: 'player', choice, kind: w.kind};
    if (choice === 'give' || choice === 'work' || choice === 'yes' && w.kind === 'hire') {
        const {got, d} = hand(w.n, choice === 'give' ? 'fed' : 'gave'); good = got > 0; facts = {...facts, g, n: got, deed: d};
        if (choice !== 'give' && good) { const n = finishJob(T, m, REAP, 'player'); T.deed({k: 'helped', by: w.by, to: 'player', n}, {knows: ['player'], hidden: true}); facts.reaped = n; }
    } else if (choice === 'yes') {
        const {got, d} = hand(w.n, 'lent'), pr = T.edit('promises'), due = (Math.floor(T.clock / DAY) + 7) * DAY + 1200; good = got > 0;
        if (good) pr.list.push({id: `p${pr.next++}`, by: w.by, to: 'player', g, n: got, due, kind: 'loan'});
        facts = {...facts, g, n: got, due, deed: d};
    } else if (choice === 'no') {
        T.deed({k: 'refused', by: 'player', to: w.by}, {knows: [w.by]}); T.log({k: 'refuse', by: 'player', to: w.by, way: m.plan.way, kind: w.kind, o: m.plan.o, th: w.th, why: null, l: 0, days: 0}, 5);
    } else if (choice === 'feed') {
        let n = 0; for (const y of all) n += T.move('player', T.who(y).h, g, Math.floor(share(w) / all.length), 'given');
        for (const y of all) like(y, 5, 2);
        facts = {...facts, g, n, deed: T.deed({k: 'fed', by: 'player', to: w.by, g, n}, {knows: all})}; good = n > 0;
        delete m.xp['did:player'];
    } else if (choice === 'call') {
        facts.deed = T.deed({k: 'means', by: w.by, to: 'player', g, n: w.n, plan: w.plan}, {knows: ['player']}); like(w.by, -1, 0); facts.no = 'called';
    } else {
        const theirs = all.reduce((n, y) => n + T.who(y).bold, 0), mine = (arms ?? me.tr.bold) + T.at(T.placeOf('player')).filter(y => y !== 'player' && !all.includes(y)).reduce((n, y) => n + T.who(y).bold, 0);
        const held = choice === 'stand' && T.draw('raid', w.id) % 100 < clamp(55 + 6 * (mine - theirs), 5, 95);
        if (held) { facts.no = 'stood'; facts.with = w.with; facts.deed = T.deed({k: 'stood', by: 'player', to: 'player'}, {knows: all}); for (const y of all) learnDeed(T, me, {id: `${facts.deed}${y}`, k: 'means', by: y, to: 'player', g, n: w.n, at: T.clock, pl: T.placeOf('player'), from: 'eyes', root: 'player', sure: 96, plan: w.plan}); }
        else {
            const n = Math.min(w.n, T.amt('player', g)), each = Math.floor(n / all.length); let got = 0;
            for (const y of all) got += T.move('player', T.who(y).h, g, y === w.by ? n - each * w.with.length : each, w.kind === 'raid' ? 'raided' : 'stolen');
            bump(T, m, 'did:player', 0, {g, n: n - each * w.with.length}); good = got > 0;
            facts = {...facts, g, n: got, with: w.with, seen: ['player'], deed: T.deed({k: w.kind === 'raid' ? 'raided' : 'stole', by: w.by, to: 'player', g, n: got, with: w.with}, {knows: ['player']})};
        }
    }
    finish(T, m, good, facts, w.kind === 'raid' ? 10 : 7);
    for (const y of all) T.wake(y, T.clock + 1);
    T.publish(KINDS.answered, T.placeOf('player'), 'player', {id, choice});
    return outsideOps(T);
}

/** The player's own moves on the people. `do`: give, sell, hire, warn, tell, store, dissuade, take, raid. Returns ops, like `answer`. */
export function playerDoes(x, a) {
    const T = outsideTurn(x), me = T.write('player'), H = a.to && T.isPerson(a.to) ? T.who(a.to).h : a.to;
    const near = a.to && T.isPerson(a.to) ? [a.to] : H ? T.house(H).members.filter(y => T.placeOf(y) === T.placeOf('player')) : [];
    switch (a.do) {
    case 'give': { const n = T.move('player', H, a.g, a.n, 'given'); if (n) { const d = T.deed({k: near.some(y => T.mindHouse(y).missed) ? 'fed' : 'gave', by: 'player', to: a.to, g: a.g, n}, {knows: near}); T.log({k: 'done', by: 'player', way: 'give', o: {x: a.to}, x: a.to, g: a.g, n, deed: d}, 5); } break; }
    case 'sell': { // whoever buys from the barn has seen into it
        const n = Math.min(a.n, T.amt('player', a.g), Math.floor(T.amt(H, 'coin') / a.c)); T.move('player', H, a.g, n, 'sold'); pay(T, H, 'player', n * a.c, 'sold');
        for (const y of near) learnStore(T, T.mind(y), `player:${a.g}`, {n: T.amt('player', a.g), at: T.clock, from: 'eyes', root: y, sure: 90}); break; }
    case 'store': T.deed({k: 'stored', by: 'player', g: a.g, n: a.n, held: T.amt('player', a.g)}, {knows: a.seenBy ?? []}); break;
    case 'hire': { const n = T.move('player', H, a.g, a.n, 'wages'); if (n) { const got = finishJob(T, T.write(a.to), REAP, 'player'); T.log({k: 'done', by: a.to, way: 'hire', o: {x: 'player'}, x: 'player', g: a.g, n, reaped: got, deed: T.deed({k: 'helped', by: a.to, to: 'player'}, {knows: [a.to, 'player']})}, 4); } break; }
    case 'warn': case 'tell': {
        const d = a.deed && me.deeds.find(y => y.id === a.deed), row = a.about && me.b[a.about];
        if (d) { tell(T, me, T.write(a.to), {d}); if (a.do === 'warn') T.deed({k: 'warned', by: 'player', to: a.to}, {knows: [a.to]}); }
        else if (row) tell(T, me, T.write(a.to), {key: a.about, row});
        T.wake(a.to, T.clock + 1); break; }
    case 'dissuade': { const M = T.write(a.to); if (M.plan && !M.plan.pledge && 6 * tieOf(M, 'player').l + 4 * M.tr.honest > M.plan.score + 10) { drop(T, M, {k: 'talked', x: 'player'}); T.wake(a.to, T.clock + 1); } break; }
    case 'take': case 'raid': {
        const row = T.house(H), up = row.members.filter(y => T.placeOf(y) === row.at), awake = up.filter(y => !T.asleep(T.mind(y))), arms = (a.arms ?? me.tr.bold) + (a.with ?? []).reduce((n, y) => n + T.who(y).bold, 0);
        const against = up.reduce((n, y) => n + T.who(y).bold, 0), won = a.do === 'take' ? !awake.length : T.draw('player raid', T.clock) % 100 < clamp(50 + 6 * (arms - against), 5, 95);
        const knows = a.do === 'raid' ? up : awake;
        if (won) { const n = T.move(H, 'player', a.g, a.n, a.do === 'raid' ? 'raided' : 'stolen', a.do === 'take'); T.log({k: 'done', by: 'player', way: a.do === 'raid' ? 'raid' : 'steal', o: {h: H, g: a.g, n}, n, with: a.with ?? [], seen: knows, deed: T.deed({k: a.do === 'raid' ? 'raided' : 'stole', by: 'player', to: H, g: a.g, n, with: a.with ?? []}, {knows, hidden: a.do === 'take'})}, 9); }
        else { T.log({k: 'fail', by: 'player', way: a.do === 'raid' ? 'raid' : 'steal', o: {h: H, g: a.g, n: a.n}, no: a.do === 'raid' ? 'stood' : 'awake', x: knows[0], with: a.with ?? [], deed: T.deed({k: 'means', by: 'player', to: H, g: a.g, n: a.n}, {knows})}, 9); }
        for (const y of knows) T.wake(y, T.clock + 1); break; }
    default: throw new Error(`The player cannot ${a.do}.`);
    }
    return outsideOps(T);
}

/** What the player can weigh for themself, priced by the same quote everyone uses, on what the player knows. */
export const quotesFor = (x, who = 'player') => { const T = outsideTurn(x); return weigh(reader(T, who)); };

/** Things said lately within earshot of a place, each in its speaker's mouth. */
export function overheard(x, place, {since = 720} = {}) {
    const T = outsideTurn(x), S = names(T);
    return T.record('talk').list.filter(r => r.place === place && T.clock - r.at <= since).map(r => ({at: r.at, who: r.s, to: r.l, text: `${cap(S.N(r.s))}, to ${S.N(r.l)}: “${cap(spoken(T, S, r))}”`}));
}
function spoken(T, S, r) {
    const N = id => id === r.l ? 'you' : id === 'player' ? 'the newcomer' : S.N(id), V = T.record('voices')?.[r.s] ?? {}, pick = xs => xs?.length ? ` ${xs[(r.at / 10 | 0) % xs.length]}` : '';
    if (r.d) {
        const d = r.d, via = d.from && !['eyes', r.s, d.by].includes(d.from) ? `${N(d.from)} says ` : '', bad = DEEDS[d.k].ill || d.k === 'away';
        const line = `${via}${deedWords(N, d, {me: r.s, place: S.place})}${d.at < r.at - DAY ? `, ${whenSaid(d.at, r.at)}` : ''}${d.guess ? ', I’d bet on it' : ''}.`;
        return d.by === r.s ? line : line + (bad ? pick(r.q >= 3 ? V.excuse : V.blame) : DEEDS[d.k].by[0] > 0 ? pick(V.praise) : '');
    }
    const [h, g] = r.key.split(':'), saw = r.from === 'eyes' ? 'I saw it myself' : `${N(r.from)} told me`;
    return r.n ? `${T.house(h).player ? 'the newcomer has' : `${N(h)} ${T.house(h).members.length > 1 ? 'have' : 'has'}`} ${amount(g, r.n)}. ${cap(saw)}.${pick(V.store)}` : `there’s no ${g} at ${S.homeName(h)}. ${cap(saw)}.${pick(V.store)}`;
}

/** The want, the word and the means behind one event, in a sentence or two. */
export function why(x, eventId) {
    const T = outsideTurn(x), S = names(T), log = T.record('annals').list, e = log.find(r => r.id === eventId || r.deed === eventId);
    if (!e) return null;
    const p = e.k === 'plan' ? e : e.th ? log.findLast(r => r.k === 'plan' && r.th === e.th && r.at <= e.at && r.by === (e.k === 'refuse' || e.k === 'agree' ? e.to : e.by)) : null;
    if (!p || e.k === 'refuse') return eventLine(S, e, S.N(e.by));
    const said = eventLine(S, p, S.N(p.by)), but = p.but && Math.abs(p.but[1]) >= 5 ? BUT[p.but[0]]?.(S, p) : null, other = p.other && !['steal', 'raid', 'beg'].includes(p.way) && OTHER[p.other.way];
    return [said, other ? `${cap(S.P(p.by, 0))} thought about ${other(S, p.other)} first${p.other.no ? `, but ${p.other.no}` : ''}.` : but ? `${cap(S.P(p.by, 0))} ${but}.` : ''].filter(Boolean).join(' ');
}
const BUT = {wrong: () => 'knew it was wrong', stand: () => 'did not like how it would look', owe: () => 'hated to owe anyone', fear: () => 'knew it could go badly', coin: () => 'felt it in the purse', tie: (S, p) => p.but[2] ? `did not like doing it to ${S.N(p.but[2])}` : null};
const OTHER = {buy: () => 'buying some', borrow: (S, o) => `borrowing from ${S.N(o.x)}`, beg: (S, o) => `asking ${S.N(o.x)} outright`, hire: (S, o) => `working for ${S.N(o.x)}`, pool: (S, o) => `baking with ${S.N(o.x)}`, steal: (S, o) => `${S.homeName(o.x)}, after dark`, raid: (S, o) => `taking it from ${S.house(o.x)}`, ration: () => 'eating less'};

/** Whether anyone outside it knows who did a hidden thing. A reader for the player can leave the rest untold. */
const outInTheOpen = (T, e) => T.people().some(y => y !== e.by && !(e.with ?? []).includes(y) && T.mind(y).deeds.some(d => d.id === e.deed && d.by));

/** The few things worth telling from a stretch. `knows: 'player'` leaves out what only a thief knows. Threads that
 *  one act set off are told together: whoever found the shelf bare belongs to the story of who emptied it. */
export function chronicle(x, from = 0, to = Infinity, {most = 8, knows = 'all'} = {}) {
    const T = outsideTurn(x), S = names(T), log = T.record('annals').list.filter(e => e.at >= from && e.at < to && !(knows === 'player' && e.secret && !outInTheOpen(T, e)));
    const threads = new Map(), into = new Map(), root = k => into.has(k) ? root(into.get(k)) : k;
    for (const e of log) { const key = e.th ?? e.id; threads.set(key, [...(threads.get(key) ?? []), e]); }
    for (const e of log) {
        const mine = e.th ?? e.id, said = [...(e.word ?? []).map(r => r.key), e.because?.key].filter(Boolean);
        const bare = e.k === 'drop' && e.because.n !== null && e.because.n <= 1 ? e.because.key : e.k === 'fail' && e.no === 'bare' ? `${e.o.h}:${e.o.g}` : null;
        // A grudge remembers the deed that made it, however long ago; the rest must be recent.
        const sore = [e.k === 'fail' || e.l < 0 ? e.over : null, ['undercut', 'slander'].includes(e.way) ? e.want?.over : null].find(o => o && typeof o === 'object');
        const cause = sore && log.findLast(c => c.deed && c.at === sore.at && (c.th ?? c.id) !== mine) || log.findLast(c => c.at <= e.at && e.at - c.at < 4 * DAY && (c.th ?? c.id) !== mine && (c.deed && said.includes(c.deed) || e.k === 'missing' && c.k === 'done' && c.way === 'steal' && c.o.h === T.houseFor(e.by) && c.o.g === e.g || bare && c.k === 'done' && c.way === 'sell' && !c.swap && `${T.houseFor(c.by)}:bread` === bare));
        if (cause && root(mine) !== root(cause.th ?? cause.id)) into.set(root(mine), root(cause.th ?? cause.id));
    }
    for (const [key, es] of [...threads]) if (into.has(key)) { const to_ = root(key); threads.set(to_, [...threads.get(to_), ...es].sort((a, b) => a.at - b.at || (Number(a.id.slice(1)) - Number(b.id.slice(1))))); threads.delete(key); }
    const seen = new Map(), rows = [...threads.values()].map(es => {
        const turns = es.filter(e => ['drop', 'refuse', 'backed'].includes(e.k)).length, who = new Set(es.flatMap(e => [e.by, e.to, e.x].filter(Boolean)));
        const lead = es.reduce((a, e) => e.w > a.w ? e : a);
        return {es, v: lead.w >= 4 ? lead.w * 2 + Math.min(4, turns) * 2 + Math.min(4, who.size) : 0, kind: `${lead.by} ${lead.way ?? lead.k}`};
    }).filter(r => r.v >= 8).sort((a, b) => b.v - a.v || a.es[0].at - b.es[0].at).filter(r => { const n = seen.get(r.kind) ?? 0; seen.set(r.kind, n + 1); return !n; }).slice(0, most);
    return rows.sort((a, b) => a.es[0].at - b.es[0].at).map(r => ({from: r.es[0].at, to: r.es.at(-1).at, who: [...new Set(r.es.map(e => e.by).filter(Boolean))], events: r.es.map(e => e.id), ...paragraph(S, r.es)})).filter(r => r.text).sort((a, b) => a.from - b.from);
}
const ASKING = ['borrow', 'beg', 'hire', 'pool'], PLAIN = ['dream', 'reprice', 'mend', 'give', 'tend', 'sorry', 'repay', 'sell', 'comfort'];
/** Doors tried one after another become one line: who was asked, and what each of them said. */
function rounds(es) {
    const out = [], open = {};
    es.forEach((e, i) => {
        if (e.k === 'plan' && ASKING.includes(e.way)) {
            const no = es.slice(i + 1).find(r => r.by === e.by && r.k === 'plan' || r.k === 'refuse' && r.to === e.by || r.k === 'done' && r.by === e.by);
            if (no?.k === 'refuse') { const last = open[e.by]; if (last) { last.asks.push(no); last.until = no.at; } else out.push(open[e.by] = {...e, k: 'round', asks: [no], plan: e, until: no.at}); no.told = 1; return; }
        }
        if (e.k === 'refuse' && e.told) return;
        if (e.by && e.k !== 'refuse') delete open[e.by];
        out.push(e);
    });
    return out;
}
function paragraph(S, es) {
    const out = [], need = {}; let last = null, called = null, from = null;
    es = es.filter((e, i) => (e.w >= 3 || e.relief || e.k === 'drop' || i === 0) && !(e.k === 'plan' && PLAIN.includes(e.way) && (e.way === 'reprice' || es.some(f => f.k === 'done' && f.way === e.way && f.by === e.by))));
    let rows = rounds(es.map(e => ({...e})));
    // Seven sentences is plenty for one person's trouble, ten when it runs between several: past that, the quieter middle goes first.
    while (rows.length > (new Set(rows.map(e => e.by)).size > 2 ? 10 : 7)) { const mid = rows.slice(1, -1), least = mid.reduce((a, e) => (e.w ?? 0) < (a.w ?? 0) ? e : a); rows = rows.filter(e => e !== least); }
    const heard = new Set(); let nights = false;
    for (const e of rows) {
        if (e.k === 'plan' && e.way === 'guard') { if (nights) continue; nights = true; }
        for (const p of [e, e.plan].filter(Boolean)) if (p.word) p.word = p.word.filter(r => !heard.has(`${p.by} ${r.key}`) && heard.add(`${p.by} ${r.key}`));
        const subject = e.by && called === e.by ? S.P(e.by, 0) : e.by ? S.N(e.by) : null;
        if (e.want) { const now = Math.min(3, Math.floor(e.want.days / 5)); if (need[e.by] !== undefined && need[e.by] <= now) e.again = 1; else need[e.by] = now; if (e.plan) e.plan.again = e.again; }
        S.called = called; const line = eventLine(S, e, subject);
        if (!line || out.at(-1)?.endsWith(line)) continue;
        const day = dayOf(e.at), mod = e.at % DAY;
        let when = '';
        if (last === null) when = `On the ${ordinal(day)} day `;
        else if (day - last === 1) when = mod < 300 ? 'That night ' : 'The next day ';
        else if (day > last) when = day - last > 6 ? `On the ${ordinal(day)} day ` : `${cap(num(day - last))} days later `;
        out.push(when ? when + (S.proper(line) ? line : line[0].toLowerCase() + line.slice(1)) : line);
        from ??= e.at; last = day; if (e.by && !['refuse', 'agree', 'backed'].includes(e.k)) called = e.by;
        const cold = e.deed ? S.grudgers(e) : [];
        if (cold.length) out.push(`${cap(list(cold.map(S.N)))} ${cold.length > 1 ? 'have' : 'has'} held it against ${S.P(e.by, 1)} since.`);
    }
    return {from, text: out.join(' ').replace(/\b(They|they|You|you) was\b/g, '$1 were')};
}
