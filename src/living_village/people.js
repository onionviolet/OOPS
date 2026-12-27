// The people pack: one law wakes a person when their day has something in it, lets them look, talk, eat,
// think and act, and puts them back to sleep until the next thing. Nobody is polled by the minute: `wake`
// is a quantity on each person, so a far Village settles in a few dozen segments a day and one jump equals
// many steps. Goods move only through Turn.move/make/use, which keep the books of what came in and went out.
import {DAY, KINDS, PACKS, PROPERTIES, QUANTITIES, stock} from './vocabulary.js';
import {DEFAULT_DRAW_ROOT, drawAt, drawsOf} from '../engine_records.js';
import {linkReach, worldLinks} from '../world_substrate.js';
import {DEEDS, cap, clamp, dayOf, deedWords, eventLine, searchLine, learnDeed, learnStore, list, memory, num, ordinal, poss, ruledOut, tell, tieOf, tongue, topics, turn as inTurn, whenSaid, wordClause} from './word.js';
import {plotKey, worldFor, answerAsk, headOf, output, usefulJob, meeting, nextOpen, pressing, quoteWay, reader, watchman, weigh, worth} from './plans.js';

const P = PACKS.people, NEVER = 1_000_000_000;
const WAKE = Object.freeze({id: 'wake', unit: 'minute', min: 0, max: NEVER});
const LOG_KEPT = 260, SAID_KEPT = 40, STILL = new Set(['scene', 'roster', 'voices', 'dreams', 'land']);       // records nobody writes to after the first morning
export const PEOPLE_KINDS = Object.freeze([KINDS.handled, KINDS.seen, KINDS.told, KINDS.planned, KINDS.dropped, KINDS.done, KINDS.waiting, KINDS.answered, KINDS.goods_moved]);

// ---- one turn: a working copy over the world, written back as engine ops ----

export class Turn {
    constructor(view, ports = {}) { this.view = view; this.ports = ports; this.flow = []; this.poured = new Set(); this.clock = view.clock; this.minds = {}; this.houseRows = {}; this.records = {}; this.dirty = new Set(); this.sums = new Map(); this.moves = {}; this.wakes = {}; this.out = []; this.memos = {}; }
    memo(key, make) { return this.memos[key] ??= make(); }
    record(name) { return this.records[name] ??= STILL.has(name) && this.view.peek ? this.view.peek(`v.${name}`) : this.view.state(`v.${name}`); }
    edit(name) { if (STILL.has(name) && !this.dirty.has(`v.${name}`)) this.records[name] = this.view.state(`v.${name}`); this.dirty.add(`v.${name}`); return this.record(name); }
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
    /** What a seller has out for sale: two days' flour is kept back for the house, and tonight's supper. */
    onSale(h, g) { const H = this.house(h), held = this.amt(h, g); return !H.mouths ? held : g === 'flour' ? Math.max(0, held - H.mouths * H.loaf * 2) : g === 'bread' ? Math.max(0, held - H.mouths) : held; }
    houseHere(h) { return this.placeOf(`h.${h}`) !== 'road'; }
    trait(x, k) { const m = this.minds[x]; return m ? m[k] : this.view.field ? this.view.field(x, k) : this.mind(x)[k]; }       // one thing about somebody, without reading their whole mind
    at(place) { return this.people().filter(x => this.placeOf(x) === place && !this.trait(x, 'go')); }
    /** A house's larder, or what a person has in their arms: `@id`. */
    key(h) { return h[0] === '@' ? h.slice(1) : `h.${h}`; }
    amt(h, g) { const id = this.key(h), q = stock(g); return (this.view.has(id, q) ? this.view.amount(id, q) : 0) + (this.sums.get(`${id}|${q}`)?.n ?? 0); }
    load(id) { return CARRIED.reduce((n, g) => n + this.amt(`@${id}`, g) * HEFT[g], 0); }
    /** A house's own and what its people are carrying, added up once until something moves. */
    held(h, g) { if (this.stale) { this.heldBy = {}; this.stale = false; } return (this.heldBy ??= {})[`${h}|${g}`] ??= this.amt(h, g) + this.inHand(h, g); }
    inHand(h, g) { return this.house(h).members.reduce((n, x) => n + this.amt(`@${x}`, g), 0); }
    qty(id, q) { return this.view.amount(id, q) + (this.sums.get(`${id}|${q}`)?.n ?? 0); }
    draw(...parts) { return this.view.draw(parts); }
    seedOf(id) { return this.memo(`seed ${id}`, () => this.draw('seed', id) % 1000); }
    walk(a, b) { return a === b ? 0 : this.memo(`from ${a}`, () => this.view.reach(a))[b] ?? 240; }
    toolsOf(h) { return this.record('scene').tools.filter(t => t.of === h).map(t => ({...t, sound: this.qty(t.id, 'condition')})); }
    looksHungry(id) { return (this.mindHouse(id).missed ?? 0) > 0; }
    asleep(m) { const t = this.clock % DAY; return !(m.woke > this.clock) && !m.busy && !m.go && !(m.plan?.up) && m.keeps !== 'player' && doing(this.slots(m.keeps), t) === 'sleep'; }
    slots(keeps) { return (this.record('scene').day?.slots ?? HOURS.slots)[keeps === 'night' ? 'night' : 'day']; }
    noon() { return this.record('scene').day?.noon ?? HOURS.noon; }
    round() { const all = this.record('roster')[':places']; return (this.record('scene').day?.round ?? HOURS.round).filter(r => !all || all.includes(r[1])); }
    atWell(m, day) { return m.keeps !== 'shop' || (day + this.seedOf(m.id)) % 2 === 0; }

    add(id, q, n, why) {
        const key = `${id}|${q}`, row = this.sums.get(key) ?? {id, q, n: 0};
        if (!n) return;
        this.stale = true; row.n += n; this.sums.set(key, row); this.flow.push({id, q, n, why, late: n < 0 && this.poured.has(key)});
    }
    count(h, g, n) { if (h[0] === '@') return; const H = this.editHouse(h); H.count[g] = (H.count[g] ?? 0) + n; }
    /** `quiet` leaves the owner's own count alone, so they find it short in the morning. */
    move(from, to, g, n, why, quiet = false) {
        n = Math.min(n, this.amt(from, g)); if (n <= 0 || this.stuck(from, g)) return 0;
        const a = this.key(from), b = this.key(to), q = stock(g);
        this.stale = true;
        if (this.ports.pour && g !== 'coin') {          // matter carries the damp and the mould across with it
            for (const [id, by] of [[a, -n], [b, n]]) { const key = `${id}|${q}`, row = this.sums.get(key) ?? {id, q, n: 0}; row.n += by; this.sums.set(key, row); this.poured.add(key); }
            this.flow.push({pour: 1, a, b, g, n, quiet});
        } else { this.add(a, q, -n, why); this.add(b, q, n, why); }
        if (!quiet) this.count(from, g, -n);
        this.count(to, g, n);
        return n;
    }
    /** Somebody's working holds it where it is. */
    stuck(h, g) { const fs = this.ports.pour && this.view.lawFields ? this.view.lawFields(this.key(h), 'block') : []; return fs.some(f => f.params.threshold === undefined && ['*', 'move'].includes(f.params.verb) && ['*', 'stock', stock(g)].includes(f.params.object)); }
    /** Grey spots on what a house has put by: 0 none to speak of, 1 spotted, 2 gone through. */
    mould(h) { const id = this.key(h), q = 'residue:mould', n = this.view.has(id, q) ? this.view.amount(id, q) : 0; return n >= 30 ? 2 : n >= 8 ? 1 : 0; }
    book(side, g, n, why) { const b = this.edit('books')[side]; (b[why] ??= {})[g] = (b[why][g] ?? 0) + n; }
    make(h, g, n, why) { if (n > 0) { this.add(this.key(h), stock(g), n, why); this.count(h, g, n); this.book('in', g, n, why); } }
    use(h, g, n, why) { n = Math.min(n, this.amt(h, g)); if (n > 0) { this.add(this.key(h), stock(g), -n, why); this.count(h, g, -n); this.book('out', g, n, why); } return n; }

    /** Somebody opened, lifted or knocked something: the shape spells.js calls handledOp, so tied spells and caught sounds hear it. */
    handled(holder, by, how = 'touched', sound = null) { this.out.push({op: 'publish', kind: KINDS.handled, place: this.placeOf(by), by, detail: {holder, how, sound}}); }

    wake(id, t) { if (this.view.amount(id, 'wake') >= NEVER) return;       // the player is woken by nobody
        this.wakes[id] = Math.min(this.wakes[id] ?? this.view.amount(id, 'wake'), Math.max(t, this.clock + 1)); }
    sleep(id, t) { this.wakes[id] = Math.max(t, this.clock + 1); }
    step(id, to) { if (this.placeOf(id) !== to) this.moves[id] = to; }
    publish(kind, place, by, detail) { this.out.push({op: 'publish', kind, place, by, detail}); }
    said(row) {
        // One piece of news is worth one telling in a place for a few days, whoever is telling it. The same thing done again is the same news.
        const news = r => r.d ? `${r.d.k} ${r.d.by} ${r.d.to} ${r.d.g} ${r.d.does}` : r.key, about = row.d?.id ?? row.key, old = this.record('talk').list.some(r => news(r) === news(row) && r.place === this.placeOf(row.s) && this.clock - r.at < 4 * DAY);
        this.publish(KINDS.told, this.placeOf(row.s), row.s, {to: row.l, about, kind: row.d?.k ?? 'store'}); if (old && this.who(row.l).keeps !== 'player') return;      // the newcomer has not heard it until they have
        const t = this.edit('talk'); t.list = [...t.list, {at: this.clock, place: this.placeOf(row.s), ...row}].slice(-SAID_KEPT); }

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
        const line = {id, at: this.clock, w, ...row}; a.list.push(this.view.keep ? this.view.keep(line) : line);
        if (a.list.length > LOG_KEPT) {
            const i = a.list.reduce((k, r, j) => j < LOG_KEPT / 2 && r.w < a.list[k].w ? j : k, 0);
            a.list.splice(i, 1);
        }
        return id;
    }
    ops() {
        const state = (holder, value) => ({op: 'state', holder, value, given: 1}), ops = [];
        const carried = new Set(), late = [], at = id => this.placeOf(id), left = {};      // what each source should be down to, pour by pour
        const now = (id, q) => left[`${id}|${q}`] ??= (this.view.has(id, q) ? this.view.amount(id, q) : 0) + this.flow.reduce((n, f) => f.id === id && f.q === q && !f.late ? n + f.n : n, 0);
        for (const f of this.flow) {
            // A pour lands after everything decided here, so what is used out of it goes down the same queue behind it.
            if (f.pour) {
                const q = stock(f.g); left[`${f.a}|${q}`] = now(f.a, q) - f.n; left[`${f.b}|${q}`] = now(f.b, q) + f.n;
                late.push(this.ports.pour(f.a, f.b, f.g, f.n, at(f.a)), {op: 'publish', kind: KINDS.goods_moved, place: at(f.a), by: f.a, detail: {from: f.a, to: f.b, good: f.g, n: f.n, left: left[`${f.a}|${q}`], quiet: f.quiet}}); continue; }
            if (f.late) { left[`${f.id}|${f.q}`] = now(f.id, f.q) + f.n; late.push({op: 'publish', kind: KINDS.goods_moved, place: at(f.id), by: f.id, detail: {use: f.id, q: f.q, n: f.n, why: f.why}}); continue; }
            if (!this.view.has(f.id, f.q) && !carried.has(f.id + f.q)) { carried.add(f.id + f.q); ops.push({op: 'carry', holder: f.id, quantity: f.q, amount: 0}); }
            ops.push({op: 'add', holder: f.id, quantity: f.q, amount: f.n, source: f.why});
        }
        for (const key of [...this.dirty].sort()) ops.push(state(key, this.minds[key] ?? (key.startsWith('h.') ? this.houseRows[key.slice(2)] : this.records[key.slice(2)])));
        for (const [id, t] of Object.entries(this.wakes)) if (this.view.amount(id, 'wake') !== t) ops.push({op: 'set', holder: id, quantity: 'wake', amount: t, source: 'wake'});
        for (const [holder, to] of Object.entries(this.moves)) ops.push({op: 'move', holder, to});
        return [...ops, ...late, ...this.out];
    }
}
// What a pair of arms can hold up, and how heavy it is: a full load is thirty.
const CARRIED = ['bread', 'flour', 'grain', 'wood', 'cloth', 'stool'], HEFT = {bread: 1, flour: 1, grain: 1, wood: 4, cloth: 3, stool: 8}, HEAVY = 24;
const inside = view => ({...view, reach: from => Object.fromEntries(view.within(from, {kinds: ['path']}).map(r => [r.place, r.cost]))});

// ---- a person's day ----

/** The shape of the day where a scene (or an older save) gives none: what day and night workers do from which minute, where
 *  the watch stands, and when people are found at the meeting place. A scene's `day` replaces any of the three. The kinds are
 *  sleep, home, work, lane (at the meeting place) and watch; a round only goes where the scene has a place. */
const HOURS = {slots: {
    day: [[0, 'sleep'], [360, 'home'], [390, 'work'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1290, 'sleep']],
    night: [[0, 'watch'], [360, 'sleep'], [690, 'home'], [705, 'lane'], [770, 'work'], [1080, 'home'], [1260, 'watch']],
}, round: [[0, 'mill'], [150, 'holding'], [210, 'field'], [300, 'gate'], [1260, 'lane'], [1340, 'shop'], [1400, 'elder'], [1420, 'mill']], noon: [725, 765]};
const doing = (rows, t) => { let i = rows.length - 1; while (rows[i][0] > t) i--; return rows[i][1]; };
function slotNow(T, m) {
    const day = Math.floor(T.clock / DAY), mod = T.clock % DAY, rows = T.slots(m.keeps);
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
    if (m.go) {
        if (now < m.go.at) return T.sleep(id, m.go.at);
        const {to, end} = m.go; T.step(id, to); m.go = null;
        if (end && end !== to) { road(T, m); if (m.go) return; return go(T, m, end); }
    }
    if (m.busy) { if (now < m.busy.end) return T.sleep(id, m.busy.end); const b = m.busy; m.busy = null; if (b.job) finishJob(T, m, b.job); }
    unload(T, m);
    morning(T, m);
    look(T, m);
    meal(T, m);
    talk(T, m);
    consider(T, m);
    act(T, m);
}

// ---- the road ----

/** Set off. Empty-handed people cut across; anyone carrying something, or out at night on business, goes by way of the places between and is there to be met. */
function go(T, m, end) {
    const here = T.placeOf(m.id), all = T.walk(here, end), load = T.load(m.id), mod = T.clock % DAY;
    let to = end;
    if (load || m.plan?.dark && (mod >= 1290 || mod < 360)) for (const p of T.record('roster')[':places'] ?? [])
        if (p !== here && p !== end && T.walk(here, p) + T.walk(p, end) === all && T.walk(here, p) < T.walk(here, to)) to = p;
    const far = T.walk(here, to), slow = m.hurt || load >= HEAVY && !(m.eased > T.clock) ? Math.ceil(far / 2) : 0;       // a full load, or a bad leg, walks half as long again
    m.go = {to, end, at: T.clock + Math.max(1, far + slow)};
    T.sleep(m.id, m.go.at);
}
/** Passing through with something in their arms: who sees it, who lends a hand, and who is hungry enough to stand in the way. */
function road(T, m) {
    const goods = CARRIED.filter(g => T.amt(`@${m.id}`, g)), here = T.placeOf(m.id), mod = T.clock % DAY, night = mod >= 1290 || mod < 330;
    if (!goods.length) return;
    const food = goods.find(g => ['bread', 'flour', 'grain'].includes(g)), n = food && T.amt(`@${m.id}`, food);
    for (const x of T.at(here)) {
        if (x === m.id || T.who(x).h === m.h || T.asleep(T.mind(x))) continue;
        const X = T.mind(x), l = tieOf(X, m.id).l;
        if (food && n >= (food === 'bread' ? 3 : 20) && !T.house(m.h).beyond) learnStore(T, X, `${m.h}:${food}`, {n, at: T.clock, from: 'eyes', root: x, sure: 85, ...(X.b[`${m.h}:${food}`]?.c !== undefined ? {c: X.b[`${m.h}:${food}`].c} : {})});
        if (night) learnDeed(T, X, {id: `d.out.${m.id}.${Math.floor((T.clock + 400) / DAY)}`, k: 'carrying', by: m.id, g: goods[0], n: T.amt(`@${m.id}`, goods[0]), at: T.clock, pl: here, from: 'eyes', root: x, sure: 96});
        if (X.keeps === 'player' || X.keeps === 'cart' || X.go || X.busy) continue;
        if (food && !X.plan) {
            const C = reader(T, x);
            if (C.days() < 10 && !T.ports.instead?.(T)?.has('waylay')) { const q = quoteWay(C, {way: 'waylay', x: m.id, g: food, n: Math.min(n, food === 'bread' ? 4 : 30)}); if (q.ok && q.score > 6) { waylay(T, T.write(x), m, q, C); if (!T.load(m.id)) return; continue; } }
        }
        if (T.load(m.id) >= HEAVY && !(m.eased > T.clock) && l >= 4 && !X.plan && T.clock - (X.xp[`carry:${m.id}`]?.[1] ?? -NEVER) > 6 * DAY) {
            T.write(x); bump(T, X, `carry:${m.id}`, 0); m.eased = T.clock + 240;
            T.log({k: 'eased', by: x, to: m.id, g: goods[0], n: T.amt(`@${m.id}`, goods[0]), l, over: tieOf(X, m.id).why, deed: T.deed({k: 'helped', by: x, to: m.id}, {knows: [m.id]})}, 3);
        }
    }
}
function waylay(T, x, m, q, C) {
    const others = T.at(T.placeOf(m.id)).filter(y => y !== m.id && y !== x.id && !T.asleep(T.mind(y))), bold = y => T.who(y).bold - (T.mind(y).hurt ? 4 : 0);
    const won = T.draw('road', m.id, x.id, T.clock) % 100 < clamp(50 + 6 * (bold(x.id) - bold(m.id) - others.length), 5, 95), want = wantOf(T, C, q);
    T.log({k: 'plan', by: x.id, way: 'waylay', o: {x: m.id, g: q.g, n: q.n}, th: `w${T.clock}.${x.id}`, p: q.p, want, word: [], terms: q.terms.slice(0, 3), but: null, other: null}, 9);
    const n = won ? T.move(`@${m.id}`, `@${x.id}`, q.g, q.n, 'taken on the road') : 0;
    const d = T.deed({k: won ? 'robbed' : 'stood', by: won ? x.id : m.id, to: won ? m.id : m.h, g: q.g, n: n || q.n}, {knows: [m.id, x.id]});
    if (!won) learnDeed(T, m, {id: `${d}m`, k: 'means', by: x.id, to: m.h, g: q.g, n: q.n, at: T.clock, pl: T.placeOf(m.id), from: 'eyes', root: m.id, sure: 96});
    bump(T, x, 'waylay', won ? 0 : -6); if (won) bump(T, x, `did:${m.id}`, 0, {g: q.g, n});
    T.log({k: won ? 'done' : 'fail', by: x.id, way: 'waylay', o: {x: m.id, g: q.g, n: q.n}, x: m.id, th: `w${T.clock}.${x.id}`, n, no: won ? null : 'stood', ...(won ? {relief: 1} : {}), deed: d}, 9);
    m.stir.push({key: 'self', was: null, now: null, from: 'eyes', root: m.id});
}
/** Home with it: whatever is in the arms goes on the shelf, unless it was only just picked up to take somewhere. */
function unload(T, m) {
    if (m.plan?.loaded || T.placeOf(m.id) !== T.house(m.h).at) return;
    let any = false; for (const g of [...CARRIED, 'coin']) if (T.move(`@${m.id}`, m.h, g, T.amt(`@${m.id}`, g), 'carried home')) any = true;
    if (any) T.handled(`h.${m.h}`, m.id, 'opened');
}

/** Once a day, on waking: count the larder, mind the promises, heal. */
function morning(T, m) {
    const day = Math.floor(T.clock / DAY), mod = T.clock % DAY, H = T.house(m.h);
    if (m.day === day || mod < 330) return;
    m.day = day;
    if (m.hurt) m.hurt = Math.max(0, m.hurt - DAY);
    for (const p of T.ports.means ?? []) if (m.arts?.[p.id] && p.renews) { const {quantity: q, most} = p.renews, have = T.view.has(m.id, q) ? T.view.amount(m.id, q) : 0; if (have < most) T.add(m.id, q, most - have, 'rest'); }      // a night's sleep
    if (H.ate !== undefined && H.ate < day - 1) eat(T, m, H, day - 1);
    for (const g of ['bread', 'flour', 'grain', 'coin']) {
        const gone = (H.count[g] ?? 0) - T.amt(m.h, g);
        if (gone > 0) {
            T.editHouse(m.h).count[g] = T.amt(m.h, g);
            const id = T.deed({k: 'missing', by: null, to: m.h, g, n: gone, pl: H.at}, {knows: H.members});
            const s = suspect(T, m, g);
            T.log({k: 'missing', by: m.id, g, n: gone, who: s?.x ?? null, why: s?.why ?? null, ...(s ? {over: tieOf(m, s.x).why} : {}), deed: id}, 8);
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
        T.log({k: 'broke', by: p.by, to: m.id, g: p.g, n: p.n, kind: p.kind, o: {id: p.id}, had: T.amt(T.who(p.by).h, p.g), deed: d}, p.kind === 'loan' ? 8 : 5);
    }
    T.edit('promises').list = pr.list.filter(p => !(p.broken > 1 && T.clock > p.broken + 21 * DAY));
}

// Nobody saw it. People still think of someone: whoever they can't stand, or whoever was going without.
function suspect(T, m, g) {
    const rows = T.people().filter(x => T.mind(x).h !== m.h && !T.mindHouse(x).beyond && x !== 'player').map(x => {
        const met = m.deeds.find(d => d.k === 'carrying' && d.by === x && d.g === g && T.clock - d.at < DAY), hungry = m.deeds.find(d => d.k === 'hungry' && d.by === x), before = m.deeds.find(d => ['stole', 'raided'].includes(d.k) && d.by === x);
        return {x, v: (met ? 12 : 0) + (hungry ? 5 : 0) + (before ? 6 : 0) - tieOf(m, x).l, why: met ? {k: 'met', from: met.from, root: met.root} : before ? {k: 'before'} : hungry ? {k: 'hungry', from: hungry.from, root: hungry.root} : {k: 'dislike'}};
    }).sort((a, b) => b.v - a.v || (a.x < b.x ? -1 : 1));
    return rows[0]?.v >= 4 ? rows[0] : null;
}

/** See what is in plain sight: open shelves and their prices, the crop, who is limping, who went without. */
function look(T, m) {
    const here = T.placeOf(m.id);
    if (T.asleep(m)) return;
    for (const x of T.at(here)) if (x !== m.id && T.trait(x, 'hurt') && !m.deeds.some(d => d.k === 'hurt' && d.by === x)) learnDeed(T, m, {id: `d.limp.${x}`, k: 'hurt', by: x, at: T.clock, pl: here, from: 'eyes', root: m.id, sure: 96});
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
        if (x === m.id || T.clock - (m.talked[x] ?? -NEVER) < 170) continue;
        const o = T.mind(x); if (T.asleep(o) || o.busy?.quiet) continue;
        m.talked[x] = T.clock; T.write(x).talked[m.id] = T.clock;
        const say = (s, l) => { let k = s.h === l.h ? 3 : s.tr.mouth >= 6 ? 2 : 1; for (const topic of topics(T, s, l)) { if (!k--) break; tell(T, s, l, topic); } };
        say(m, o); if (o.keeps !== 'player') say(o, m);
        if (o.stir.length && (o.stir.some(r => /^d[\d.]/.test(r.key) || o.plan?.rests.includes(r.key)))) T.wake(x, T.clock + 1);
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

const TELL = {steal: 9, raid: 10, waylay: 9, present: 4, showpiece: 5, press: 5, bolt: 3, mediate: 7, craft: 6, borrow: 5, beg: 5, pool: 6, hire: 5, undercut: 7, bar: 7, slander: 7, give: 5, warn: 7, dissuade: 7, guard: 6, sorry: 5, reprice: 4, tend: 4, dream: 3, ration: 4, mend: 4};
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
    if (w) m.plan.log = T.log({k: 'plan', by: m.id, way, o: {...o}, th, p, want, word, terms: terms.slice(0, 3), but: terms.filter(t => t[1] < 0).at(-1) ?? null, other: other ? {way: other.way, x: other.x ?? other.h ?? null, no: other.no ?? null} : null, ...(['undercut', 'slander', 'bar'].includes(way) ? {sore: tieOf(m, o.x).why} : {})}, w);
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
    for (const x of o.with ?? []) if (T.mind(x).plan?.pledge === id) { T.write(x).plan = null; T.wake(x, T.clock + 1); }
    if (way === 'present') m.xp[`gift:${o.x}`] = [0, T.clock];
    bump(T, m, way, ['borrow', 'beg', 'hire', 'pool'].includes(way) ? (good ? -2 : -4) : good ? 1 : -5); if (o.x && ['borrow', 'beg', 'hire', 'pool'].includes(way)) bump(T, m, `ask:${o.x}`, good ? 1 : -4, good ? null : way);
    if (w || relief || w === undefined && TELL[way]) T.log({k: good ? 'done' : 'fail', by: m.id, way, o, th, ...(relief ? {relief, days: want.days} : {}), ...facts}, w || TELL[way] || 1);
    if (good && m.th?.food?.id === th && reader(T, m.id).days() >= 15) delete m.th.food;      // that trouble is over; the next is its own
    T.publish(KINDS.done, T.placeOf(m.id), m.id, {id, way, good});
    T.wake(m.id, T.clock + 1);
    return 'over';
}

// ---- acting ----

/** Went to find somebody and never did: who it was, so the record can say so. */
const notIn = (T, plan, s) => { const x = s.who ?? plan.promised?.x ?? plan.o.x ?? T.record('promises').list.find(p => p.id === plan.o.id)?.to; return {no: 'away', ...(x ? {x} : {})}; };

function act(T, m) {
    const id = m.id;
    let due = NEVER;
    if (m.plan?.held && (m.plan.pledge || ['raid', 'steal'].includes(m.plan.way))) return T.sleep(id, m.plan.held);      // whoever is standing in the dark stays there until it is settled
    for (let guard = 0; guard < 8 && m.plan && !m.plan.held; guard++) {
        const plan = m.plan, s = plan.steps[plan.i];
        if (!s) { finish(T, m, true); break; }
        if (s.t === null || s.t === undefined) {
            const C = reader(T, id), spot = s.do === 'ask' || s.who ? meeting(C, s.who ?? plan.o.x) : nextOpen(C, s.at ?? T.house(m.h).at, 400, 1050);
            if (!spot) { finish(T, m, false, notIn(T, plan, s)); break; }
            Object.assign(s, spot);
        }
        const leave = s.t - T.walk(T.placeOf(id), s.at);
        if (T.clock < leave) { due = leave; break; }
        if (T.placeOf(id) !== s.at) { plan.up = 1; return go(T, m, s.at); }
        if (T.clock < s.t) { due = s.t; break; }
        if (s.mins && !s.begun) { s.begun = 1; m.busy = {end: T.clock + s.mins, quiet: s.do === 'guard' ? 0 : 1, ...(s.do === 'guard' ? {guard: plan.o.h} : {})}; return T.sleep(id, m.busy.end); }
        const step = DO[s.do] ?? T.ports.steps?.[s.do]; if (!step) { finish(T, m, false, {no: 'forgot'}, 0); break; }      // a save from a world that had more to it
        const r = step(T, m, plan, s, HANDS);
        if (r === 'over' || !m.plan) break;
        if (r === 'held') return T.sleep(id, m.plan.held);
        if (r?.again) { s.tries = (s.tries ?? 0) + 1; if (s.tries > 3) { finish(T, m, false, notIn(T, plan, s)); break; } s.t = null; s.at = s.do === 'ask' || s.who ? null : s.at; if (s.do !== 'ask' && !s.who) s.t = T.clock + 40; else { const C = reader(T, id), spot = meeting(C, s.who ?? plan.o.x, T.clock + 60); if (!spot) { finish(T, m, false, notIn(T, plan, s)); break; } Object.assign(s, spot); } continue; }
        plan.i++;
    }
    routine(T, m, due);
}

function routine(T, m, due) {
    const id = m.id, slot = slotNow(T, m), H = T.house(m.h), here = T.placeOf(id), end = Math.min(due, slot.until);
    const to = place => { if (place === here || T.clock + 2 * T.walk(here, place) >= due) return false; go(T, m, place); return true; };
    if (T.load(id) && !m.plan?.loaded && to(H.at)) return;
    if (slot.kind === 'watch') {
        const all = T.round(), rows = m.hurt ? all.filter(r => ['lane', 'gate'].includes(r[1])) : all, k = rows.findLastIndex(r => r[0] <= slot.mod), row = rows[k < 0 ? rows.length - 1 : k];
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
            if (here !== job.at) return go(T, m, job.at);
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
    m.wound = day; m.hurt = 8 * DAY; T.add(m.id, 'vitality', -Math.min(30, T.qty(m.id, 'vitality') - 5), 'old wound');
    T.log({k: 'hurt', by: m.id, deed: T.deed({k: 'hurt', by: m.id})}, 6);
}

// ---- trades ----

const thingName = (T, id) => {
    const h = T.view.holder(id), tool = T.record('scene').tools.find(t => t.id === id); if (tool) return tool.name; if (!h || h.kind === 'place') return 'the air';
    const p = T.view.properties(id); return h.refs?.called ? `the ${h.refs.called}` : p.holds ? 'a tub' : p.material ? `an old piece of ${p.material}` : 'something in the corner';
};
const REAP = {id: 'reap', at: 'field', takes: {}, gives: {}}, GATHER = {id: 'gather', at: 'field', takes: {}, gives: {}};
function chooseJob(T, m) {
    if (m.hurt) return null;
    const C = reader(T, m.id), H = C.H, F = T.memo('field', () => T.view.state('field.crop'));
    const home = (H.works ?? []).filter(w => m.keeps !== 'shop' || w.at === H.at), jobs = [...home, ...(m.keeps === 'shop' && home.some(w => output(w, g => C.own(g))) ? [] : [REAP]), ...(H.tithe && T.view.holder('field.heap') && T.view.amount('field.heap', stock('grain')) >= 12 ? [GATHER] : [])];   // a shop with something to do keeps its owner in
    let top = null;
    for (const usual of jobs) {
        const w = T.ports.going ? T.ports.going(T, m, usual) : usual; if (!w) continue;      // the weather leaves some work undone, or only part of it
        const tool = w.tool && T.toolsOf(m.h).find(t => t.id === w.tool);
        if (tool && tool.sound <= tool.stop) continue;
        if (T.mates(m.id).some(x => T.mind(x).busy?.job?.id === w.id && w.id !== 'reap')) continue;
        const got = w.id === 'reap' ? Math.floor(Math.min(F.reap, m.saw?.day === C.day ? m.saw.n : F.reap) * (T.house(m.h).tithe ? 10 : 9) * (w.part ?? 100) / 1000) : w.id === 'gather' ? Math.min(HEAVY * 2, T.view.amount('field.heap', stock('grain'))) : 0;
        const goods = got ? {grain: got} : output(w, g => C.own(g)); if (!goods) continue;
        const good = worth(C, {goods, tired: 2, mins: 2 * T.walk(H.at, w.at)}).v, v = good + T.draw(m.id, 'job', w.id, C.day) % 3;      // whim picks between jobs worth doing, never a pointless one
        if (good > 0 && (!top || v > top.v)) top = {v, id: w.id, at: w.at, takes: w.takes, gives: w.gives, most: w.most, ...(w.part ? {part: w.part} : {}), ...(w.tool ? {tool: w.tool, wear: w.wear} : {})};
    }
    return top;
}
function finishJob(T, m, job, h = m.h) {
    if (job.id === 'reap') {
        const n = Math.min(Math.floor(T.memo('field', () => T.view.state('field.crop')).reap * (job.part ?? 100) / 100), T.qty('field.crop', stock('grain')));
        m.saw = {day: Math.floor(T.clock / DAY), n: Math.min(30, T.qty('field.crop', stock('grain')) - n)};
        // One measure in ten is left on the elder's heap at the edge of the field, for whoever keeps it to carry in.
        const heap = T.view.holder('field.heap') && !T.house(h).tithe ? Math.floor(n / 10) : 0;
        T.add('field.crop', stock('grain'), -n, 'reaped');
        if (heap) T.add('field.heap', stock('grain'), heap, 'reaped');
        // Reaped for the newcomer it goes into the newcomer's barn; reaped for a neighbour it goes home in their arms.
        if (T.house(h).player) { T.add(T.key(h), stock('grain'), n - heap, 'reaped'); T.count(h, 'grain', n - heap); } else T.add(m.id, stock('grain'), n - heap, 'reaped');
        return n - heap;
    }
    if (job.id === 'gather') { const n = Math.min(HEAVY * 2, T.qty('field.heap', stock('grain'))); T.add('field.heap', stock('grain'), -n, 'carried in'); T.add(m.id, stock('grain'), n, 'carried in'); return n; }
    const made = output(job, g => T.amt(h, g)); if (!made) return 0;
    const to = T.placeOf(m.id) === T.house(h).at ? h : `@${m.id}`;
    for (const [g, n] of Object.entries(made)) n < 0 ? T.use(h, g, -n, job.id) : T.make(to, g, n, job.id);
    if (job.tool) {
        T.handled(job.tool, m.id, 'turned', T.record('scene').tools.find(t => t.id === job.tool).name.replace(/^the /, 'a '));
        T.add(job.tool, 'condition', -job.wear, 'use');
        const t = T.toolsOf(h).find(x => x.id === job.tool);
        if (t && t.sound <= t.stop) T.log({k: 'stalled', by: m.id, name: t.name, deed: T.deed({k: 'stalled', by: null, does: t.name, pl: T.placeOf(m.id)}, {knows: T.house(h).members})}, 6);
    }
    return 1;
}

// ---- what each step does ----

const target = (T, h) => headOf(T, h);
// Where something handed to a person ends up: the shelf when they are at home, their arms anywhere else.
const hold = (T, x) => T.placeOf(x) === T.house(T.who(x).h).at ? T.who(x).h : `@${x}`;
/** Out of a person's own hands: what they carry first, then the larder if they are standing by it. */
function hand(T, x, to, g, n, why) {
    const got = T.move(`@${x}`, to, g, n, why);
    return got + (got < n && hold(T, x) !== `@${x}` ? T.move(T.who(x).h, to, g, n - got, why) : 0);
}
function spend(T, m, g, n, why) { const k = T.use(`@${m.id}`, g, n, why); return k + (k < n && hold(T, m.id) !== `@${m.id}` ? T.use(m.h, g, n - k, why) : 0); }
const has = (T, m, g) => T.amt(`@${m.id}`, g) + (hold(T, m.id) !== `@${m.id}` ? T.amt(m.h, g) : 0);
/** Mould in what was handed over. Whoever got it sees it at once, and minds. */
function spotted(T, from, x, g, by) {
    if (!['bread', 'flour', 'grain'].includes(g) || !T.ports.pour || !T.mould(from) || T.who(x).keeps === 'player' && by === 'player') return null;
    const bad = T.mould(from), d = T.deed({k: 'mouldy', by, to: x, g, bad}, {knows: [x]});
    T.log({k: 'mouldy', by, to: x, g, bad, deed: d}, 5);
    return d;
}
const pay = (T, from, to, n, why) => T.move(from, to, 'coin', n, why);
const present = (T, x, m) => T.placeOf(x) === T.placeOf(m.id) && !T.mind(x).go && !T.asleep(T.mind(x));
const ASKS = {hire: 'hire', borrow: 'borrow', beg: 'beg', pool: 'pool', raid: 'raid', mend: 'mend', dream: 'help'};

// What a port's own steps may use.
const HANDS = {finish: (...a) => finish(...a), drop: (...a) => drop(...a), present: (...a) => present(...a), bump: (...a) => bump(...a), learnDeed, tieOf, headOf};
const DO = {
    buy(T, m, plan) {
        const {h, g, n} = plan.o, H = T.house(h), c = H.sells[g], head = target(T, h);
        // Not at this counter: past liking, told so, or thought (rightly or not) to be the one who was in the larder.
        const thief = T.mind(head).deeds.find(d => ['stole', 'raided'].includes(d.k) && d.by === m.id && T.houseFor(d.to) === h && T.clock - d.at < 10 * DAY);
        if (tieOf(T.mind(head), m.id).l <= -7 || H.bars?.[m.h] > T.clock || thief) { const d = T.deed({k: 'refused', by: head, to: m.id}); m.xp[`shut:${h}`] = [0, T.clock]; return finish(T, m, false, {no: 'refused', x: head, over: thief ? {k: thief.k, g: thief.g} : tieOf(T.mind(head), m.id).why, deed: d}, 7); }
        const got = c === undefined ? 0 : Math.min(n, T.onSale(h, g), Math.floor(T.amt(m.h, 'coin') / c));
        if (got <= 0) return finish(T, m, false, {no: 'bare'}, 2);
        T.handled(`h.${h}`, m.id, 'lifted'); T.move(h, `@${m.id}`, g, got, 'sold'); pay(T, m.h, h, got * c, 'sold'); spotted(T, h, m.id, g, head);
        return finish(T, m, true, {n: got, c}, plan.want.days < 12 && g !== 'cloth' ? 2 : 0);
    },
    sell(T, m, plan) {
        const {h, g, n} = plan.o, H = T.house(h), c = H.buys[g], room = H.keep?.[g] ? Math.max(0, H.keep[g] * 2 - T.amt(h, g)) : n;
        if (T.placeOf(`h.${h}`) !== T.placeOf(m.id)) return finish(T, m, false, {no: 'away'}, 0);
        // A buyer with no coin pays in bread, at what bread goes for, if there is any past two days' own.
        const most = Math.min(n, room, has(T, m, g)), got = Math.min(most, Math.floor(T.amt(h, 'coin') / c)), loaf = Math.min(...Object.entries(m.b).filter(([k, r]) => k.endsWith(':bread') && r.c).map(([, r]) => r.c));
        const loaves = got < most && !H.beyond && H.mouths && loaf < NEVER ? Math.min(Math.floor((most - got) * c / loaf), T.amt(h, 'bread') - 2 * H.mouths, 4) : 0;
        if (loaves > 0) {
            const more = Math.ceil(loaves * loaf / c); hand(T, m.id, h, g, more, 'swapped'); T.move(h, `@${m.id}`, 'bread', loaves, 'swapped');
            if (got <= 0) return finish(T, m, true, {n: more, swap: loaves, g, x: headOf(T, h)}, 4);
        }
        if (got <= 0) return finish(T, m, false, {no: 'full'}, 0);
        hand(T, m.id, h, g, got, 'sold'); pay(T, h, m.h, got * c, 'sold'); spotted(T, m.h, target(T, h), g, m.id);
        if (g === 'bread') return finish(T, m, true, {n: got, c, shop: T.house(m.h).sells.bread, deed: T.deed({k: 'away', by: m.id, n: got, c})}, 7);
        return finish(T, m, true, {n: got, c}, 0);
    },
    bake(T, m, plan) { const f = Math.min(plan.o.n, Math.floor(T.amt(m.h, 'flour') / T.house(m.h).loaf)); T.use(m.h, 'flour', f * T.house(m.h).loaf, 'bake'); T.make(m.h, 'bread', f, 'bake'); return finish(T, m, true, {n: f}, 0); },
    mill(T, m, plan) {
        const {h} = plan.o, tool = T.toolsOf(h)[0], n = Math.min(plan.o.n, has(T, m, 'grain')), toll = Math.floor(n / 5);
        if (tool && tool.sound <= tool.stop) { learnDeed(T, m, {...(T.mind(headOf(T, h)).deeds.findLast(d => d.k === 'stalled') ?? {id: `d.${tool.id}.${Math.floor(T.clock / DAY)}`, k: 'stalled', by: null, does: tool.name, at: T.clock}), from: 'eyes', root: m.id, sure: 96}); return finish(T, m, false, {no: 'stalled'}, 3); }
        hand(T, m.id, h, 'grain', toll, 'toll'); spend(T, m, 'grain', n - toll, 'grind'); T.make(`@${m.id}`, 'flour', n - toll, 'grind'); T.handled(tool?.id ?? `h.${h}`, m.id, 'turned');
        return finish(T, m, true, {n: n - toll}, 0);
    },
    ration(T, m) { T.editHouse(m.h).ration = 1; return finish(T, m, true, {}, 0); },
    craftwork(T, m, plan) { for (const [g, n] of Object.entries(T.house(m.h).piece.needs)) T.use(m.h, g, n, 'showpiece'); return 'next'; },
    show(T, m, plan) {
        const does = plan.o.does, seen = T.at(T.placeOf(m.id)).filter(x => x !== m.id && T.who(x).h !== m.h && x !== 'player');
        const d = T.deed({k: 'showed', by: m.id, does});
        return finish(T, m, seen.length > 0, {does, seen, deed: d});
    },
    press(T, m, plan) {
        const {x, id} = plan.o, pr = T.edit('promises'), p = pr.list.find(p => p.id === id); if (!p) return finish(T, m, true, {}, 0);
        if (T.who(x).keeps === 'player') { m.xp[`press:${id}`] = [0, T.clock]; return finish(T, m, false, {no: 'away', x}, 0); }
        if (!present(T, x, m)) return {again: 1};
        m.xp[`press:${id}`] = [0, T.clock]; T.write(x);
        const X = reader(T, x), able = p.g === 'coin' ? T.amt(X.m.h, 'coin') >= p.n : has(T, X.m, p.g) >= p.n, w = worth(X, {goods: {[p.g]: -p.n}, stand: 14, wrong: -30, to: {[m.id]: 4}});
        if (able && w.v > 0) {
            p.g === 'coin' ? pay(T, X.m.h, m.h, p.n, 'repaid') : hand(T, x, hold(T, m.id), p.g, p.n, 'repaid'); pr.list = pr.list.filter(q => q !== p);
            return finish(T, m, true, {x, g: p.g, n: p.n, ...(p.broken ? {late: 1, kind: p.kind} : {}), deed: T.deed({k: 'repaid', by: x, to: m.id, g: p.g, n: p.n}, {knows: [m.id]})}, 6);
        }
        if (!able && (tieOf(m, x).l >= 3 || m.tr.warm >= 6 && tieOf(m, x).l >= 0)) { pr.list = pr.list.filter(q => q !== p); return finish(T, m, true, {x, g: p.g, n: p.n, forgave: 1, deed: T.deed({k: 'forgave', by: m.id, to: x}, {knows: [x]})}, 7); }
        if (!p.broken) { p.broken = T.clock; T.deed({k: 'broke', by: x, to: m.id, g: p.g, n: p.n}, {knows: [m.id], hidden: true}); }
        const sour = (a, b) => { const M = T.write(a), o = tieOf(M, b); M.ties[b] = {l: clamp(o.l - 2, -10, 10), t: clamp(o.t - 1, 0, 10), why: {k: 'broke', to: m.id, g: p.g, at: p.broken > 1 ? p.broken : p.due, from: 'eyes', root: a}}; };
        sour(m.id, x); sour(x, m.id);
        return finish(T, m, false, {x, g: p.g, n: p.n, no: able ? 'wont' : 'cant', had: T.amt(X.m.h, p.g)}, 7);
    },
    bolt(T, m, plan) { T.editHouse(m.h).bolt = T.clock + 20 * DAY; const d = memory(m, plan.o.id); return finish(T, m, true, {about: d && {k: d.k, by: d.by, to: d.to, g: d.g, n: d.n, from: d.from, root: d.root, at: d.at}, deed: T.deed({k: 'bolted', by: m.id})}, 4); },
    settle(T, m, plan, s) {
        const {x, y, id} = plan.o, who = s.who; if (!present(T, who, m)) return {again: 1};
        const other = who === x ? y : x, W = T.write(who), t = tieOf(W, other), listens = 30 + 5 * tieOf(W, m.id).l + 4 * tieOf(W, m.id).t + 3 * W.tr.warm + 4 * Math.max(-6, t.l);
        bump(T, m, 'mediate', 0);
        if (t.why?.k === 'settled' && T.clock - t.why.at < 6 * DAY) return finish(T, m, false, {no: 'settled already', x: who, y: other}, 0);      // somebody got there first
        if (T.draw('peace', plan.id, who) % 100 >= listens) return finish(T, m, false, {no: 'stubborn', x: who, y: other, over: t.why}, 6);
        if (who === x) return 'next';
        for (const [a, b] of [[x, y], [y, x]]) { const M = T.write(a), o = tieOf(M, b); M.ties[b] = {l: Math.max(o.l + 4, -1), t: clamp(o.t + 2, 0, 10), why: {k: 'settled', to: b, at: T.clock, from: 'eyes', root: a}}; }
        for (const [a, b] of [[x, y], [y, x]]) { const A = T.who(a).h, B = T.who(b).h; if (T.house(A).bars?.[B]) delete T.editHouse(A).bars[B]; }
        const d = memory(m, id);
        // A handshake over money needs some money in it: half now, if it is there, and a week for the rest.
        const p = T.edit('promises').list.find(p => p.broken && p.g === 'coin' && (p.by === x && p.to === y || p.by === y && p.to === x)), half = p && Math.floor(p.n / 2); let terms = null;
        if (half && T.amt(T.who(p.by).h, 'coin') >= half) { pay(T, T.who(p.by).h, T.who(p.to).h, half, 'repaid'); p.n -= half; delete p.broken; p.due = (Math.floor(T.clock / DAY) + 7) * DAY + 1200; delete T.write(p.to).xp[`press:${p.id}`]; terms = {by: p.by, to: p.to, n: half, left: p.n}; }
        return finish(T, m, true, {x, y, ...(terms ? {terms} : {}), about: d && {k: d.k, g: d.g}, deed: T.deed({k: 'settled', by: m.id, with: [x, y]}, {knows: [x, y]})}, 8);
    },
    craft(T, m, plan) {
        const o = plan.o, port = (T.ports.means ?? []).find(p => p.id === o.port), C = reader(T, m.id); if (!port) return finish(T, m, false, {no: 'forgot'}, 0);
        const done = port.perform(worldFor(C, port), m.id, o.act); if (!done) return finish(T, m, false, {no: 'nothing came of it'}, 5);
        if (!o.act.ready) for (const [g, n] of Object.entries(o.act.needs ?? {})) spend(T, m, g, n, port.id);
        const hale = T.isPerson(o.it) ? T.qty(o.it, 'vitality') : 0, into = {};
        for (const op of done.ops) if (op.op === 'add' && op.amount) {
            // Goods go through the books like any others: water wrung out of a wall is water in a tub.
            const g = op.quantity.startsWith('stock:') && op.quantity.slice(6), n = op.quantity === 'vitality' ? Math.max(op.amount, 1 - T.qty(op.holder, 'vitality')) : op.amount, why = op.source ?? port.id;
            T.add(op.holder, op.quantity, n, why); if (g) { T.book(n < 0 ? 'out' : 'in', g, Math.abs(n), port.id); if (op.holder.startsWith('h.')) T.count(op.holder.slice(2), g, n); }
            if (n > 0 && op.holder !== o.it && !['vitality', 'stock:compost'].includes(op.quantity)) into[op.holder] = (into[op.holder] ?? 0) + n;
        }
        if (o.act.ready) {
            const worse = T.qty(o.it, 'vitality') < hale; m.xp[`made:${o.act.work}`] = [0, T.clock, {eases: done.eases}];
            if (!done.eases) return finish(T, m, false, {no: worse ? 'worse' : 'weak', x: o.it, use: o.use, work: o.act.work}, 6);
        } else if (!done.eases && o.want === 'well') done.eases = Math.ceil(T.mind(o.it).hurt / DAY * o.act.gain / 100);
        const where = Object.keys(into).sort((a, b) => into[b] - into[a] || (a < b ? -1 : 1))[0];
        if (done.eases && T.isPerson(o.it)) { const X = T.write(o.it); X.hurt = Math.max(0, X.hurt - done.eases * DAY); }
        const d = T.deed({k: 'helped', by: m.id, to: T.isPerson(o.it) ? o.it : m.id, craft: port.id}, {knows: []});
        return finish(T, m, true, {port: port.id, it: o.it, want: o.want, use: o.use, name: T.toolsOf(m.h).find(t => t.id === o.it)?.name ?? null, ...(where ? {into: where, called: T.isPerson(where) || where.startsWith('h.') ? null : thingName(T, where)} : {}), ...(o.act.ready ? {work: o.act.work} : {}), deed: d}, 6);
    },
    ask(T, m, plan, s) {
        const x = s.who ?? plan.o.x;
        if (T.mindHouse(x).player) return atDoor(T, m, plan, ASKS[plan.way], x);
        if (!present(T, x, m)) return {again: 1};
        const o = plan.o, kind = plan.way === 'dream' && !s.helper ? 'share' : ASKS[plan.way], X = T.write(x);
        const D = plan.way === 'dream' ? T.record('dreams')[o.id] : null, g = kind === 'share' ? D.share : o.g;
        if (kind === 'raid') { const key = `${o.h}:${o.g}`, row = m.b[key]; if (row && !X.b[key]) tell(T, m, X, {key, row}); }      // they are told what is there, and by whom it was seen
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
    fetch(T, m, plan) { const {h, c} = plan.o, f = 6 * T.record('scene').loaf; if (T.amt(h, 'flour') < f || T.amt(m.h, 'coin') < f * c) return finish(T, m, false, {no: 'bare'}); T.move(h, `@${m.id}`, 'flour', f, 'sold'); pay(T, m.h, h, f * c, 'sold'); plan.fetched = plan.loaded = 1; return 'next'; },
    poolbake(T, m, plan) {
        const {x, h, c, n} = plan.o, X = T.mind(x), f = 6 * T.record('scene').loaf;
        if (!plan.fetched) { if (T.amt(h, 'flour') < f || T.amt(m.h, 'coin') < f * c) return finish(T, m, false, {no: 'bare'}); T.move(h, `@${m.id}`, 'flour', f, 'sold'); pay(T, m.h, h, f * c, 'sold'); }
        if (T.amt(`@${m.id}`, 'flour') < f) return finish(T, m, false, {no: 'bare'}, 3);       // somebody met them on the way
        T.use(`@${m.id}`, 'flour', f, 'bake'); T.make(`@${m.id}`, 'bread', n, 'bake'); T.make(X.h, 'bread', 6 - n, 'bake');
        const d = T.deed({k: 'pooled', by: m.id, to: x}, {knows: [x]});
        return finish(T, m, true, {n, x, deed: d});
    },
    toil(T, m, plan) {
        const {x, g, n} = plan.o, h = T.mind(x).h, H = T.house(h), job = usefulJob(reader(T, x));
        if (job) finishJob(T, m, job, h);
        plan.loaded = 1; plan.steps.push({do: 'wages', at: H.at, t: T.clock + T.walk(T.placeOf(m.id), H.at)});
        return 'next';
    },
    wages(T, m, plan) {      // brings in what was reaped, and is paid at the door
        const {x, g, n} = plan.o, h = T.who(x).h;
        if (plan.steps.some(s => s.do === 'toil')) for (const k of CARRIED) T.move(`@${m.id}`, h, k, T.amt(`@${m.id}`, k), 'brought in');
        const d = T.deed({k: 'helped', by: m.id, to: x}, {knows: [x]}), paid = T.move(h, hold(T, m.id), g, n, 'wages');
        if (paid) spotted(T, h, m.id, g, x);
        return finish(T, m, true, {n: paid, g, x, deed: d});
    },
    load(T, m, plan, s) {
        const n = T.move(m.h, `@${m.id}`, s.g, s.n, 'taken along'); if (!n) return finish(T, m, false, {no: 'bare'}, 0);
        plan.loaded = 1; T.handled(`h.${m.h}`, m.id, 'opened'); return 'next';
    },
    collect(T, m, plan) {     // what was promised at the well is fetched from the house that promised it
        const {x, g, n, kind} = plan.promised, X = T.write(x), H = T.house(X.h);
        if (!H.members.some(y => T.placeOf(y) === H.at && !T.asleep(T.mind(y)))) return {again: 1};
        if (T.amt(X.h, g) < n) { T.log({k: 'refuse', by: x, to: m.id, way: plan.way, kind, o: plan.o, th: plan.th, why: 'none', l: 0, days: 0}, 5); return finish(T, m, false, {no: 'gone', x}, 0); }
        return handOver(T, m, plan, x, kind, plan.promised.l);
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
        if (H.player) { plan.o.with = with_; for (const x of with_) T.write(x).plan.held = T.clock + WAITS.raid; return atDoor(T, m, plan, 'raid', head); }
        for (const x of with_) T.write(x).plan = null, T.wake(x, T.clock + 1);
        const bold = x => T.mind(x).tr.bold - (T.mind(x).hurt ? 4 : 0) + 1, near = T.at(T.placeOf(m.id)).filter(x => x !== m.id && !with_.includes(x));
        const arms = [m.id, ...with_].reduce((n, x) => n + bold(x), 0), against = near.reduce((n, x) => n + bold(x), 0) + (H.bolt > T.clock ? 5 : 0);
        const won = T.draw('raid', plan.id) % 100 < clamp(50 + 6 * (arms - against), 5, 95);
        for (const x of near) T.wake(x, T.clock + 1);
        if (!won) {
            const by = near.reduce((a, x) => bold(x) > bold(a) ? x : a, near[0] ?? head), d = T.deed({k: 'stood', by, to: o.h}, {knows: near});
            for (const x of near) learnDeed(T, T.write(x), {id: `${d}m`, k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, at: T.clock, pl: H.at, from: 'eyes', root: x, sure: 96, plan: plan.id});
            return finish(T, m, false, {no: 'stood', x: by, with: with_, deed: d}, 10);
        }
        if (!T.amt(o.h, o.g)) { for (const x of near) learnDeed(T, T.write(x), {id: `r${plan.id}`, k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, at: T.clock, pl: H.at, from: 'eyes', root: x, sure: 96, plan: plan.id}); return finish(T, m, false, {no: 'bare', x: near[0] ?? null, with: with_}, 8); }
        const all = Math.min(o.n, T.amt(o.h, o.g)), each = Math.floor(all / (with_.length + 1));
        T.handled(`h.${o.h}`, m.id, 'opened', 'a door thrown open');
        for (const x of with_) T.move(o.h, `@${x}`, o.g, each, 'raided');
        const got = T.move(o.h, `@${m.id}`, o.g, all - each * with_.length, 'raided');
        const d = T.deed({k: 'raided', by: m.id, to: o.h, g: o.g, n: all, with: with_}, {knows: H.members});
        bump(T, m, `did:${head}`, 0, {g: o.g, n: got});
        return finish(T, m, true, {n: all, with: with_, past: near, deed: d}, 10);
    },
    latch(T, m, plan) { T.handled(`h.${plan.o.h}`, m.id, 'opened', 'a latch'); plan.steps[plan.i + 1].t = T.clock + 2; return 'next'; },      // two minutes in the dark, with whatever that woke
    take(T, m, plan) {
        const o = plan.o, H = T.house(o.h), head = target(T, o.h);
        if (H.player) return atDoor(T, m, plan, 'steal', head);
        if (H.bolt > T.clock && T.draw('bolt', plan.id) % 100 < 75) { m.xp[`bolt:${o.h}`] = [0, T.clock]; return finish(T, m, false, {no: 'bolted'}, 8); }      // felt it with their own hand; they will think of that next time
        const up = T.at(T.placeOf(m.id)).find(x => x !== m.id && !T.asleep(T.mind(x)) && T.mind(x).h !== m.h);
        if (up) {
            const d = T.deed({k: 'means', by: m.id, to: o.h, g: o.g, n: o.n, plan: plan.id}, {knows: [up], hidden: true});
            m.ties[up] = tieOf(m, up); T.wake(up, T.clock + 1);
            return finish(T, m, false, {no: 'awake', x: up, sat: T.mind(up).busy?.guard === o.h ? 1 : 0, deed: d}, 9);
        }
        // Close enough to see the shelf, and it is a shelf like their own.
        const left = T.amt(o.h, o.g);
        if (left && H.mouths && m.tr.warm >= 5 && tieOf(m, head).l > -5 && T.house(m.h).missed < 3 && reader(T, head).days() < 15) { learnStore(T, m, `${o.h}:${o.g}`, {n: left, at: T.clock, from: 'eyes', root: m.id, sure: 96, ...(H.sells[o.g] ? {c: H.sells[o.g]} : {})}); return finish(T, m, false, {no: 'pity', x: head, n: left, secret: 1}, 9); }
        const heard = H.members.filter(x => T.placeOf(x) === H.at && T.draw('heard', x, plan.id) % 100 < 14 + 3 * T.mind(x).tr.bold), n = T.move(o.h, `@${m.id}`, o.g, o.n, 'stolen', true);
        if (!n) return finish(T, m, false, {no: 'bare'}, 6);
        const d = T.deed({k: 'stole', by: m.id, to: o.h, g: o.g, n}, {knows: heard, hidden: true});
        if (heard.length) T.editHouse(o.h).count[o.g] -= n;
        bump(T, m, `did:${head}`, 0, {g: o.g, n});
        return finish(T, m, true, {n, seen: heard, deed: d, secret: heard.length ? 0 : 1}, 9);
    },
    bakefor(T, m) { const L = T.house(m.h).loaf, k = clamp(8 + 2 * T.house(m.h).mouths - T.amt(m.h, 'bread'), 0, Math.min(8, Math.floor(T.amt(m.h, 'flour') / L))); T.use(m.h, 'flour', k * L, 'bake'); T.make(m.h, 'bread', k, 'bake'); return 'next'; },
    hawk(T, m, plan) {
        const {c, x} = plan.o; let sold = 0; const to = [];
        for (const y of T.at('lane')) {
            const Y = T.mind(y), C = reader(T, y); if (Y.h === m.h || !C.H.mouths || Y.h === T.mind(x).h) continue;
            let top = null; for (let k = 1; k <= 4 && k <= has(T, m, 'bread') && k * c <= C.own('coin'); k++) { const v = worth(C, {goods: {bread: k, coin: -k * c}, to: {[x]: -1}}).v; if (v > (top?.v ?? 2)) top = {k, v}; }
            if (top) { hand(T, m.id, hold(T, y), 'bread', top.k, 'sold'); pay(T, Y.h, m.h, top.k * c, 'sold'); sold += top.k; to.push(y); }
        }
        const d = T.deed({k: 'undercut', by: m.id, to: x}, {knows: to});
        return finish(T, m, sold > 0, {n: sold, c, x, to, deed: d});
    },
    bar(T, m, plan) {
        const {h, g, x} = plan.o, H = T.editHouse(m.h); H.bars = {...H.bars, [h]: T.clock + 12 * DAY}; bump(T, m, 'bar', 0);
        return finish(T, m, true, {x, g, over: tieOf(m, x).why, deed: T.deed({k: 'barred', by: m.id, to: x, g})});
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
        const {g, all: n} = plan.o; if ((g === 'coin' ? T.amt(m.h, g) : has(T, m, g)) < n) return finish(T, m, false, {no: 'short'}, 4);
        g === 'coin' ? pay(T, m.h, T.who(x).h, n, 'repaid') : hand(T, m.id, hold(T, x), g, n, 'repaid'); spotted(T, m.h, x, g, m.id); pr.list = pr.list.filter(q => q !== p);
        if (p.kind !== 'loan' && !p.broken) return finish(T, m, true, {}, 0);
        const d = T.deed({k: 'repaid', by: m.id, to: x, g, n}, {knows: [x]});
        return finish(T, m, true, {x, g, n, late: p.broken ? 1 : 0, kind: p.kind, deed: d}, p.kind === 'loan' ? 5 : p.broken ? 4 : 0);
    },
    give(T, m, plan) {
        const {x, g, n} = plan.o; if (!T.mindHouse(x).player && !present(T, x, m)) return {again: 1};
        m.xp[`fed:${x}`] = [0, T.clock];
        const got = hand(T, m.id, hold(T, x), g, n, 'given'); spotted(T, m.h, x, g, m.id); if (!got) return finish(T, m, false, {no: 'bare'}, 0);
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
        const sent = back ? hand(T, m.id, hold(T, x), g, n, 'returned') : 0;
        const d = T.deed({k: sent ? 'amends' : 'sorry', by: m.id, to: x, ...(sent ? {g, n: sent} : {})}, {knows: [x]});
        return finish(T, m, true, {x, back: sent, g: g ?? null, did: did ? 1 : 0, over: tieOf(m, x).why, deed: d});
    },
    tend(T, m, plan) { const {x, id} = plan.o; m.xp[`tend:${id}`] = [0, T.clock]; T.write(x).hurt = Math.max(0, T.mind(x).hurt - 3 * DAY); return finish(T, m, true, {x, deed: T.deed({k: 'helped', by: m.id, to: x}, {knows: [x]})}); },
    mend(T, m, plan) { const t = T.toolsOf(m.h).find(t => t.id === plan.o.id); T.add(t.id, 'condition', Math.min(100 - t.sound, plan.helped ? 60 : 40), 'mended'); const d = plan.helped ? T.deed({k: 'helped', by: plan.helped, to: m.id}, {knows: [plan.helped]}) : null; return finish(T, m, true, {name: t.name, x: plan.helped ?? null, stopped: plan.o.stopped, ...(d ? {deed: d} : {})}, plan.o.stopped ? 5 : 3); },
    dream(T, m, plan) {
        const S = T.record('scene'), id = plan.o.id, D = T.record('dreams')[id], dr = m.dream;
        if (!dr.done) {
            for (const [g, n] of Object.entries(D.needs)) if ((g === 'coin' ? T.amt(m.h, g) : has(T, m, g)) < n) { dr.rest = Math.floor(T.clock / DAY) + 4; return finish(T, m, false, {no: 'short', g}, 4); }
            for (const [g, n] of Object.entries(D.needs)) g === 'coin' ? T.use(m.h, g, n, 'spent in Town') : spend(T, m, g, n, D.share === g ? 'eaten' : 'built');
        }
        dr.done += plan.helped ? 2 : 1; dr.with = [...new Set([...(dr.with ?? []), ...(plan.helped ? [plan.helped] : []), ...(plan.shared ?? [])])];
        if (dr.done < D.days) return finish(T, m, true, {part: 1}, 1);
        const G = D.gives, people = dr.with; dr.i++; dr.done = 0; dr.with = []; dr.rest = Math.floor(T.clock / DAY) + S.dreamRest;
        const warm = (x, l, t = 0) => { const X = T.write(x), old = tieOf(X, m.id); X.ties[m.id] = {...old, l: clamp(old.l + l, -10, 10), t: clamp(old.t + t, 0, 10)}; };
        if (G.all || G.trust) for (const x of T.people()) if (T.mind(x).h !== m.h && !T.mindHouse(x).beyond) warm(x, G.all ?? 0, G.trust ?? 0);
        if (G.like) warm(G.like[0], G.like[1]);
        if (G.skill && !T.house(m.h).works.some(w => w.id === G.skill)) { const w = T.houses().flatMap(h => T.house(h).works ?? []).find(w => w.id === G.skill); T.editHouse(m.h).works.push(w); }
        if (G.tool) T.add(G.tool[0], 'condition', Math.min(100 - T.qty(G.tool[0], 'condition'), G.tool[1]), 'mended');
        return finish(T, m, true, {does: D.does, gives: {...(G.tool ? {tool: S.tools.find(t => t.id === G.tool[0])?.name} : {}), ...(G.like ? {like: G.like[0]} : {}), ...(G.trust ? {trust: 1} : {}), ...(G.skill ? {skill: 1} : {}), ...(G.all ? {all: 1} : {})}, with: people.filter(x => x !== D.teacher), deed: T.deed({k: 'done', by: m.id, does: D.does})}, 6);
    },
};

/** A neighbour said yes. What was asked for changes hands now, or the two of them have an appointment. */
function agreed(T, m, plan, x, kind, r) {
    const o = plan.o, X = T.mind(x), e = {k: 'agree', by: x, to: m.id, way: plan.way, kind, o, th: plan.th, why: r.why?.[0] ?? null, who: r.why?.[2] ?? null, l: tieOf(X, m.id).l, over: tieOf(X, m.id).why};
    if (kind === 'beg' || kind === 'borrow') {
        // At the house it changes hands now. Asked at the well, it has to be fetched, and a good deal can happen first.
        if (hold(T, x) !== `@${x}`) return handOver(T, m, plan, x, kind, e.l);
        plan.promised = {x, g: o.g, n: o.n, kind, l: e.l};
        const day = Math.floor(T.clock / DAY), home = T.house(X.h).at, t = X.keeps === 'shop' && T.clock % DAY < 1000 ? T.clock + T.walk(T.placeOf(m.id), home) : day * DAY + 1105 + (T.clock % DAY > 1200 ? DAY : 0);
        plan.steps.splice(plan.i + 1, 0, {do: 'collect', at: home, t});
        return 'next';
    }
    if (kind === 'share') { const g = T.record('dreams')[o.id].share, n = hand(T, x, `@${m.id}`, g, 1, 'given'); if (n) { plan.loaded = 1; plan.shared = [...(plan.shared ?? []), x]; } return 'next'; }
    if (kind === 'help' || kind === 'mend') { plan.helped = x; T.log(e, 2); return 'next'; }
    if (kind === 'raid') { T.log(e, 7); const s = plan.steps.find(s => s.do === 'muster'); T.write(x).plan = {pledge: plan.id, id: `${plan.id}.${x}`, way: 'raid', o: {way: 'raid', h: o.h, g: o.g, n: o.n, with: []}, rests: plan.rests, score: r.v, steps: [{do: 'follow', at: s.at, t: s.t - 5}], i: 0, th: plan.th, dark: 1}; T.wake(x, T.clock + 1); return 'next'; }
    if (kind === 'hire') { const at = usefulJob(r.C)?.at ?? T.house(X.h).at; Object.assign(plan.steps[plan.i + 1], {at}); }
    T.log(e, 3);
    return 'next';
}
/** The loaves themselves, out of one house and into somebody's arms. */
function handOver(T, m, plan, x, kind, l) {
    const o = plan.o, X = T.mind(x);
    T.handled(`h.${X.h}`, x, 'opened');
    if (kind === 'beg') { const n = T.move(X.h, hold(T, m.id), o.g, o.n, 'given'); spotted(T, X.h, m.id, o.g, x); return finish(T, m, true, {x, g: o.g, n, deed: T.deed({k: 'gave', by: x, to: m.id, g: o.g, n}, {knows: [x]}), agree: 1}, 6); }
    {
        const e = {l}, n = T.move(X.h, hold(T, m.id), o.g, o.n, 'lent'), pr = T.edit('promises'), due = (Math.floor(T.clock / DAY) + 7) * DAY + 1200;
        const free = e.l >= 6 && !o.c;          // a close friend will not hear of being paid back
        if (!free) pr.list.push({id: `p${pr.next++}`, by: m.id, to: x, g: o.c ? 'coin' : o.g, n: o.c ? n * o.c : n, due, kind: 'loan'});
        return finish(T, m, true, {x, g: o.g, n, ...(free ? {free: 1} : {due}), deed: T.deed({k: free ? 'gave' : 'lent', by: x, to: m.id, g: o.g, n}, {knows: [x]}), agree: 1}, 6);
    }
}

// ---- the player's door ----

const WAITS = {hire: 720, borrow: 720, beg: 720, pool: 720, help: 720, mend: 720, raid: 240, steal: 120};
/** Whatever needs the player's word stops here and nothing changes hands until it is given. A call the player has been
 *  shown (heardCall) and leaves alone ends when the caller gives up. One nobody could answer is not over: whoever came
 *  in the night comes back the next, if they still have a reason, and somebody with a question finds no one in. */
function atDoor(T, m, plan, kind, x) {
    const door = T.edit('door'), id = `w${door.next++}`, until = T.clock + WAITS[kind];
    door.list.push({id, kind, by: m.id, to: x, with: plan.o.with ?? [], h: plan.o.h ?? T.mind(x).h, g: plan.o.g ?? null, n: plan.o.n ?? null, at: T.clock, until, plan: plan.id, th: plan.th, want: plan.want ?? null, word: snapshot(T, m, plan.rests)});
    plan.held = until; plan.door = id; plan.up = 1;
    T.publish(KINDS.waiting, T.placeOf(m.id), m.id, {id, kind});
    return 'held';
}
function doorLapsed(T, m) {
    const door = T.edit('door'), w = door.list.find(w => w.id === m.plan.door), plan = m.plan; door.list = door.list.filter(x => x !== w);
    if (w && !w.heard) {
        if (w.kind !== 'raid' && w.kind !== 'steal') return finish(T, m, false, {no: 'nobody in', x: 'player', kind: w.kind}, 0);
        const C = reader(T, m.id), o = {...plan.o, with: w.with}, still = quoteWay(C, o), at = T.house(o.h).at, s = plan.steps[plan.i];
        plan.held = plan.door = null;
        if (C.days() >= 30 || w.kind === 'raid' && !w.with.length || !still.fx) return drop(T, m, {k: 'fed', days: C.days()});
        // Same hour tomorrow, and the same people.
        plan.o.with = w.with; if (w.kind === 'steal') plan.steps.splice(plan.i, 0, {do: 'latch', at, t: w.at + DAY - 2}); s.t = w.at + DAY; s.begun = 0;
        for (const x of w.with) T.write(x).plan = {pledge: plan.id, id: `${plan.id}.${x}`, way: 'raid', o: {way: 'raid', h: o.h, g: o.g, n: o.n, with: []}, rests: plan.rests, score: 0, steps: [{do: 'stand', at, t: s.t - 1}], i: 0, th: plan.th, dark: 1}, T.wake(x, T.clock + 1);
        plan.backs = (plan.backs ?? 0) + 1; if (plan.backs === 1) T.log({k: 'back', by: m.id, way: plan.way, o: plan.o, th: plan.th, with: w.with}, 3);
        return;
    }
    finish(T, m, false, {no: 'unanswered', x: 'player', kind: w?.kind}, 4);
}

// ---- the cart and the field ----

function cartTurn(T, m) {
    const S = T.edit('scene'), c = S.cart, day = Math.floor(T.clock / DAY), mod = T.clock % DAY, H = T.editHouse(m.h), goods = ['bread', 'flour', 'grain', 'coin', 'wood', 'cloth', 'stool'];
    if (T.ports.shut?.(T) && (T.houseHere(m.h) ? mod >= c.to : day >= c.next)) {      // nothing gets in or out today; ask again tomorrow
        if (!T.houseHere(m.h) && c.told !== c.next) { c.told = c.next; c.arrives = day; T.log({k: 'late', by: m.id, deed: T.deed({k: 'late', by: null, pl: 'lane'})}, 5); }
        return T.sleep(m.id, (day + 1) * DAY + c.from);
    }
    if (T.houseHere(m.h)) {
        if (mod < c.to) { look(T, m); talk(T, m); return T.sleep(m.id, Math.min(day * DAY + c.to, T.clock + 170)); }
        for (const g of goods) T.use(m.h, g, T.amt(m.h, g), 'gone to Town');
        T.step(m.id, 'road'); T.step(`h.${m.h}`, 'road');
        c.next = day + c.every; c.told = null; m.b = {}; m.plan = null; m.stir = [];
        return T.sleep(m.id, c.next * DAY + c.from);
    }
    if (day < c.next) return T.sleep(m.id, c.next * DAY + c.from);      // woken early, there is nothing to report yet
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
    for (const g in H.buys) if (H.sells[g] !== undefined) H.buys[g] = Math.max(1, Math.min(H.buys[g], Math.floor(H.sells[g] * 4 / 5)));      // nobody carts a thing to Town to lose on it
    for (const [h, n] of Object.entries(S.notes ?? {})) { const p = T.edit('promises'), by = headOf(T, h); if (!p.list.some(x => x.kind === 'note' && x.by === by)) p.list.push({id: `p${p.next++}`, by, to: m.id, g: 'coin', n, due: day * DAY + c.to, kind: 'note'}); }
    T.log({k: 'cart', by: m.id, late: day > c.next ? 1 : 0}, 1);
    T.sleep(m.id, T.clock + 1);
}

function fieldTurn(view, ports) {
    const f = view.state('field.crop'), T = new Turn(inside(view), ports), day = Math.floor(view.clock / DAY), have = view.amount('field.crop', stock('grain'));
    if (!f.bad && T.draw('rats', day) % f.rats === 0) { f.bad = 5; const eaten = Math.floor(have / 2); T.add('field.crop', stock('grain'), -eaten, 'rats'); if (eaten) T.book('out', 'grain', eaten, 'rats'); T.log({k: 'poor', by: null, deed: T.deed({k: 'poor', by: null, pl: 'field'})}, 6); }
    else if (f.bad) f.bad--;
    // Where in its year the field stands is the world's own, so one life is met in the full weeks and another as the old grain runs out.
    const turn = T.draw('year') % f.weeks.length, week = f.weeks[(Math.floor(day / 7) + turn) % f.weeks.length], before = f.weeks[(Math.floor(day / 7) + turn + f.weeks.length - 1) % f.weeks.length];
    if (week < 60 && (before >= 60 && f.gap !== Math.floor(day / 7) || f.gap === undefined)) { f.gap = Math.floor(day / 7); T.log({k: 'gap', by: null, deed: T.deed({k: 'gap', by: null, pl: 'field'})}, 6); }
    const spread = f.grow * (75 + T.draw('grown', day) % 51) * week / 10000, n = Math.min(f.most - T.qty('field.crop', stock('grain')), Math.floor(spread * f.poor / 100 / (f.bad ? 4 : 1)));
    if (n > 0) { T.add('field.crop', stock('grain'), n, 'grown'); T.book('in', 'grain', n, 'grown'); }
    T.sleep('field.crop', view.clock + DAY);
    return [{op: 'state', holder: 'field.crop', value: f}, ...T.ops()];
}

// ---- the pack ----

/** Ports are how other packs' crafts reach the people without either side importing the other:
 *  `pour(from, to, good, n, place)` returns the op that moves goods with their damp and rot (matter.js pourOp);
 *  `means` is a list of crafts a person may know and weigh beside everything else (see spellPort in plans.js);
 *  `land` is what the ground and the weather bring (land.js landPort): `ways` and `steps` beside WAYS and DO, `manners` for how a
 *  thing is asked and answered there, `going` for work the weather leaves undone, `shut` for days when nothing gets in or out. */
export function createPeoplePack({means = [], pour = null, land = null} = {}) {
    const ports = {...land, means, pour}, extra = means.flatMap(p => p.quantities ?? []).filter((q, i, a) => !['stock', 'want', 'vitality', 'condition'].includes(q.id) && a.findIndex(x => x.id === q.id) === i);
    const isPerson = h => h.tags.includes('v.person');
    const due = (view, id) => view.clock >= view.amount(id, 'wake');
    const rest = (view, id) => { const w = view.amount(id, 'wake'); return w >= NEVER ? Infinity : Math.max(1, w - view.clock); };
    return {
        id: P, revision: 0,
        quantities: [QUANTITIES.stock, QUANTITIES.want, QUANTITIES.vitality, QUANTITIES.condition, WAKE, ...extra],
        properties: [PROPERTIES.alive, PROPERTIES.flammable, PROPERTIES.perishable],
        reads: ['stock', 'want', 'vitality', 'condition', 'wake'], writes: ['stock', 'vitality', 'condition', 'wake', ...extra.map(q => q.id), ...(land ? ['land'] : [])],
        publishes: [...PEOPLE_KINDS], hears: ['land.turned', KINDS.seen, KINDS.spoiled, KINDS.caught_fire, KINDS.noise_made, KINDS.goods_moved, ...(pour ? ['matter.pour'] : [])],
        laws: [{
            id: 'field', appliesTo: h => h.tags.includes('v.field'), horizon: rest,
            decide: (view, id) => due(view, id) ? fieldTurn(view, ports) : [],
        }, {
            id: 'day', appliesTo: isPerson, horizon: rest,
            decide: (view, id) => {
                if (!due(view, id) || view.amount(id, 'wake') >= NEVER) return [];      // the player is never woken: only they decide what they do
                const T = new Turn(inside(view), ports), m = T.mind(id);
                if (m.plan?.held && view.clock >= m.plan.held) { T.mark(id); m.plan.door ? doorLapsed(T, m) : m.plan = null; }
                turn(T, id);
                return T.ops();
            },
        }],
        reactors: [{
            // The land did something: everybody there knows it, what it took is written off, and it is there to be told.
            id: 'land', on: ['land.turned'], appliesTo: h => h.id === 'v.annals',
            react: (view, id, {detail: d}) => {
                const T = new Turn(inside(view), ports);
                for (const r of d.take ?? []) { const n = T.use(r.h, r.g, Math.ceil(T.amt(r.h, r.g) * r.percent / 100), r.why); if (T.isHouse(r.h)) for (const x of n ? T.house(r.h).members : []) T.write(x).stir.push({key: r.g, was: null, now: null, from: 'eyes', root: x}); }
                if (d.id) for (const x of T.people()) if (!T.mindHouse(x).beyond) { learnDeed(T, T.write(x), {id: d.id, k: 'land', by: null, does: d.short, at: view.clock, pl: 'lane', from: 'eyes', root: x, sure: 96}); if (d.stir && !T.asleep(T.mind(x)) && !T.mind(x).busy && !T.mind(x).go) T.wake(x, view.clock + 1); }
                if (d.say) T.log({k: 'land', by: null, say: d.say, deed: d.id}, d.w ?? 6);
                return T.ops();
            },
        }, {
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
            // What a queued pour really moved. The owner's own count follows the truth, not the intention.
            id: 'tally', on: [KINDS.goods_moved], appliesTo: () => true,
            react: (view, id, {detail: d}) => {
                if (d?.use === id) return [{op: 'add', holder: id, quantity: d.q, amount: -Math.min(-d.n, view.amount(id, d.q)), source: d.why}];
                if (d?.from !== id || !Number.isInteger(d.left)) return [];
                const short = Math.min(d.n, view.amount(id, stock(d.good)) - d.left); if (short <= 0) return [];
                return [[d.from, d.quiet ? 0 : short], [d.to, -short]].flatMap(([h, by]) => { const H = by && h.startsWith('h.') ? view.state(h) : null; if (!H) return []; H.count[d.good] = (H.count[d.good] ?? 0) + by; return [{op: 'state', holder: h, value: H}]; });
            },
        }, {
            // A noise in the night, somebody's or a caught one let go: whoever sleeps there is awake for the next hour.
            id: 'startled', on: [KINDS.noise_made], appliesTo: isPerson,
            react: (view, id) => {
                const T = new Turn(inside(view), ports), m = T.mind(id); if (m.keeps === 'player' || !T.asleep(m)) return [];
                T.write(id).woke = view.clock + 60; return T.ops();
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
export function outsideTurn(x, ports = {}) {
    const world = worldOf(x), draws = x.draws ?? drawsOf(DEFAULT_DRAW_ROOT), links = worldLinks(world);
    return new Turn({lawFields: (id, kind) => world.laws.filter(f => [id, world.holders[id]?.place, 'world'].includes(f.scope) && f.kind === kind), clock: world.clock, state: id => structuredClone(world.holders[id]?.state[P] ?? null), has: (id, q) => q in (world.holders[id]?.quantities ?? {}), holder: id => world.holders[id] ?? null, properties: id => world.holders[id]?.properties ?? {}, present: p => Object.keys(world.holders).filter(id => world.holders[id].place === p).sort(), amount: (id, q) => world.holders[id].quantities[q] ?? 0,
        placeOf: id => world.holders[id]?.place ?? id, draw: parts => drawAt(draws, 'law', P, ...parts),
        reach: from => Object.fromEntries([...linkReach(links, from, {kinds: ['path']}).values()].map(r => [r.place, r.cost]))}, ports);
}
export const outsideOps = T => T.ops().map(op => op.op === 'state' ? {...op, pack: P} : op);
export {finish, drop, bump, make, act as proceed, TELL, P as PEOPLE_PACK, look};

// ---- readers ----

/** What a place calls its things: the scene's own nouns over what its places and houses are already named. */
const nounsOf = T => {
    const at = p => T.view.state(p)?.name, cart = T.houses().find(h => T.house(h).beyond);
    return Object.fromEntries(Object.entries({meet: at('lane'), field: at('field'), cart: cart && T.house(cart).name, ...T.record('scene').nouns}).filter(([, v]) => v));
};
/** `amount`, `mass` and the other helpers of word.js in the words of this world, for a panel. */
export const wordsOf = x => tongue(nounsOf(outsideTurn(x)));
function names(T) {
    const ro = T.record('roster'), dreams = () => T.record('dreams');
    const name = id => id === 'player' ? 'you' : ro[id]?.name ?? (T.isHouse(id) ? T.house(id).name : id), place = p => T.view.state(p)?.name ?? p, own = nounsOf(T), words = tongue(own);
    return {...words, deed: d => deedWords(name, d, {place, nouns: words.W}), N: name, name, P: (id, k) => T.isPerson(id) ? T.mind(id).they[k] : ['they', 'them', 'their'][k], house: h => T.house(h).player ? 'you' : T.house(h).name,
        houseOf: x => T.houseFor(x), homeName: h => T.house(h).beyond ? T.house(h).name : T.view.state(T.house(h).at)?.name ?? h, place,
        dream: id => dreams()[id].name, tool: id => T.record('scene').tools.find(t => t.id === id)?.name ?? id, over: (a, b) => tieOf(T.mind(a), b).why,
        grudgers: e => T.people().filter(y => y !== 'player' && y !== e.by && T.who(y).h !== T.who(e.by)?.h && !T.mindHouse(y).beyond && (r => r && r.l < 0 && typeof r.why === 'object' && r.why?.at === e.at && ['away', 'broke', 'stole', 'raided', 'undercut', 'slander'].includes(r.why.k))(T.mind(y).ties[e.by])),
        proper: line => T.people().some(p => p !== 'player' && line.startsWith(name(p)) && !/^[\p{L}]/u.test(line.slice(name(p).length))) || /^I\b/.test(line) || line.startsWith(words.W.out)};
}

/** Decisions that are the player's: who is at the door, what they want, and the ways to answer. */
export function waiting(x) {
    const T = outsideTurn(x), S = names(T);
    return T.record('door').list.map(w => ({...w, who: S.N(w.by), text: doorText(S, w), ways: ANSWERS[w.kind].map(([id, label]) => ({id, label: label(S, w)}))}));
}
const doorText = (S, w) => {
    const he = S.P(w.by, 0), many = he === 'they', others = w.with.length ? ` and ${list(w.with.map(S.N))}` : '', need = w.want && S.larder(w.want)?.replace(/^had/, many ? 'have' : 'has').replace(/^was/, many ? 'are' : 'is'), what = w.g ? S.amount(w.g, w.n) : '';
    const word = wordClause({...S, name: () => he}, w.by, w.word?.filter(r => r.key.startsWith('player'))), said = word ? ` ${cap(word)}.` : '';
    if (w.kind === 'raid') return `${cap(S.N(w.by))}${others} ${w.with.length ? 'are' : 'is'} standing in your yard in the dark. They have come for ${what}.${said}`;
    if (w.kind === 'steal') return `Someone is at your barn. It is ${S.N(w.by)}, and ${he} ${he === 'they' ? 'have' : 'has'} not seen you.${said}`;
    if (w.kind === 'hire') return `${cap(S.N(w.by))} is at the door. ${cap(he)} ${need ?? (many ? 'need work' : 'needs work')} and would work half a day for ${what}.${said}`;
    return `${cap(S.N(w.by))} is at the door. ${cap(he)} ${need ?? 'could use some help'} and ${he === 'they' ? 'ask' : 'asks'} for ${what}${w.kind === 'borrow' ? ', to be paid back in a week' : ''}.${said}`;
};
const share = w => w.g === 'bread' ? 1 + w.with.length : Math.min(w.n, 10 * (1 + w.with.length));
const ANSWERS = {
    hire: [['yes', (S, w) => `Take ${S.P(w.by, 1)} on for ${S.amount(w.g, w.n)}`], ['give', (S, w) => `Give ${S.P(w.by, 1)} ${S.amount(w.g, w.n)} and send ${S.P(w.by, 1)} home`], ['no', () => 'Say no']],
    borrow: [['yes', (S, w) => `Lend ${S.amount(w.g, w.n)}`], ['give', (S, w) => `Give ${S.amount(w.g, w.n)} and ask for nothing back`], ['no', () => 'Say no']],
    beg: [['give', (S, w) => `Give ${S.amount(w.g, w.n)}`], ['work', (S, w) => `Give it for half a day’s work`], ['no', () => 'Say no']],
    raid: [['feed', (S, w) => `Hand out ${S.amount(w.g, share(w))} and talk`], ['stand', () => 'Stand in the doorway'], ['let', (S, w) => `Let them take ${S.amount(w.g, w.n)}`]],
    steal: [['call', (S, w) => `Say ${poss(S.N(w.by))} name out loud`], ['feed', (S, w) => `Walk out with ${S.amount(w.g, share(w))} for ${S.P(w.by, 1)}`], ['let', () => 'Say nothing and let it go']],
};

/** When the clock has to stop for the player. `now`: calls standing at the door this minute, which must not be run past
 *  unanswered. `next`: the earliest minute somebody already on their way could be there; advance no further than that in one go. */
export function stopFor(x) {
    const T = outsideTurn(x), now = T.record('door').list.map(w => ({id: w.id, kind: w.kind, by: w.by, at: w.at, until: w.until, heard: !!w.heard, must: w.kind === 'raid' || w.kind === 'steal'}));
    let next = Infinity;
    for (const y of T.people()) {
        const p = T.mind(y).plan; if (!p || p.held || p.pledge || !(p.o?.x === 'player' || p.o?.h === 'player')) continue;
        const s = p.steps.slice(p.i).find(s => ['take', 'raid', 'latch'].includes(s.do) || (s.do === 'ask' && (s.who ?? p.o.x) === 'player')); if (s) next = Math.min(next, Math.max(T.clock + 1, s.t ?? T.clock + 1));
    }
    return {now, next};
}
/** The player has been shown these calls. From here on, leaving one alone is an answer. */
export function heardCall(x, ids = null) {
    const T = outsideTurn(x), door = T.edit('door'); for (const w of door.list) if (!ids || ids.includes(w.id)) w.heard = 1;
    return outsideOps(T);
}
/** Who is out with something in their arms, where they are and where they are taking it: what the player can meet on the road. */
export function onTheRoad(x) {
    const T = outsideTurn(x), S = names(T);
    return T.people().filter(y => y !== 'player' && T.load(y)).map(y => ({who: y, name: S.N(y), at: T.placeOf(y), to: T.mind(y).go?.end ?? T.mind(y).go?.to ?? null, until: T.mind(y).go?.at ?? null, goods: Object.fromEntries(CARRIED.map(g => [g, T.amt(`@${y}`, g)]).filter(([, n]) => n))}));
}

/** Whether there is a half day of reaping to be had: anybody walking past can see it. */
const standing = T => T.qty('field.crop', stock('grain')) >= 12;
/** Ops for one answer; apply them with applyEngineOps(engine, ops, 'player'). `arms` lets the host bring the player's real strength (0 to 20). */
export function answer(x, id, choice, {arms = null, pour = null} = {}) {
    const T = outsideTurn(x, {pour}), door = T.edit('door'), w = door.list.find(r => r.id === id);
    if (!w) throw new Error(`Nothing called ${id} is waiting.`);
    if (!ANSWERS[w.kind].some(([k]) => k === choice)) throw new Error(`${choice} is not one of the ways to answer that.`);
    door.list = door.list.filter(r => r !== w);
    const m = T.write(w.by), me = T.write('player'), all = [w.by, ...w.with], g = w.g;
    m.plan.held = null; m.plan.up = 0; w.heard = 1;
    const like = (who, l, t) => { const M = T.write(who), o = tieOf(M, 'player'); M.ties.player = {l: clamp(o.l + l, -10, 10), t: clamp(o.t + t, 0, 10), why: {k: l > 0 ? 'fed' : 'refused', to: who, at: T.clock, from: 'eyes', root: who}}; };
    const hand = (n, k) => { const got = T.move('player', `@${m.id}`, g, n, k === 'lent' ? 'lent' : 'given'); return {got, d: T.deed({k, by: 'player', to: w.by, g, n: got}, {knows: all})}; };
    let good = false, facts = {x: 'player', choice, kind: w.kind};
    if (choice === 'give' || choice === 'work' || choice === 'yes' && w.kind === 'hire') {
        if (choice !== 'give' && !standing(T)) choice = 'give', facts.choice = 'give';      // no work left to do for it: it is a gift, and both of them know it
        const {got, d} = hand(w.n, choice === 'give' ? 'fed' : 'gave'); good = got > 0; facts = {...facts, g, n: got, deed: d};
        if (choice !== 'give' && good) { const n = finishJob(T, m, REAP, 'player'); T.deed({k: 'helped', by: w.by, to: 'player', n}, {knows: ['player'], hidden: true}); facts.reaped = n; }
    } else if (choice === 'yes') {
        const {got, d} = hand(w.n, 'lent'), pr = T.edit('promises'), due = (Math.floor(T.clock / DAY) + 7) * DAY + 1200; good = got > 0;
        if (good) pr.list.push({id: `p${pr.next++}`, by: w.by, to: 'player', g, n: got, due, kind: 'loan'});
        facts = {...facts, g, n: got, due, deed: d};
    } else if (choice === 'no') {
        T.deed({k: 'refused', by: 'player', to: w.by}, {knows: [w.by]}); T.log({k: 'refuse', by: 'player', to: w.by, way: m.plan.way, kind: w.kind, o: m.plan.o, th: w.th, why: null, l: 0, days: 0}, 5);
    } else if (choice === 'feed') {
        let n = 0; for (const y of all) n += T.move('player', `@${y}`, g, Math.floor(share(w) / all.length), 'given');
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
            for (const y of all) got += T.move('player', `@${y}`, g, y === w.by ? n - each * w.with.length : each, w.kind === 'raid' ? 'raided' : 'stolen');
            bump(T, m, 'did:player', 0, {g, n: n - each * w.with.length}); good = got > 0;
            facts = {...facts, g, n: got, with: w.with, seen: ['player'], deed: T.deed({k: w.kind === 'raid' ? 'raided' : 'stole', by: w.by, to: 'player', g, n: got, with: w.with}, {knows: ['player']})};
        }
    }
    finish(T, m, good, facts, w.kind === 'raid' ? 10 : 7);
    for (const y of all) T.wake(y, T.clock + 1);
    T.publish(KINDS.answered, T.placeOf('player'), 'player', {id, choice});
    return outsideOps(T);
}

/** The player's own moves on the people. `do`: give, sell, hire, warn, tell, store, dissuade, take, raid, carry (lend a hand with a load on the road), waylay. Returns ops, like `answer`. */
export function playerDoes(x, a) {
    const T = outsideTurn(x, {pour: a.pour ?? null}), me = T.write('player'), H = a.to && T.isPerson(a.to) ? T.who(a.to).h : a.to;
    const near = a.to && T.isPerson(a.to) ? [a.to] : H ? T.house(H).members.filter(y => T.placeOf(y) === T.placeOf('player')) : [];
    switch (a.do) {
    case 'give': { const n = T.move('player', T.isPerson(a.to) ? hold(T, a.to) : H, a.g, a.n, 'given'); if (n && T.isPerson(a.to)) spotted(T, 'player', a.to, a.g, 'player'); if (n) { const d = T.deed({k: near.some(y => T.mindHouse(y).missed) ? 'fed' : 'gave', by: 'player', to: a.to, g: a.g, n}, {knows: near}); T.log({k: 'done', by: 'player', way: 'give', o: {x: a.to}, x: a.to, g: a.g, n, deed: d}, 5); } break; }
    case 'sell': { // whoever buys from the barn has seen into it
        const n = Math.min(a.n, T.amt('player', a.g), Math.floor(T.amt(H, 'coin') / a.c)); T.move('player', near.length ? hold(T, near[0]) : H, a.g, n, 'sold'); pay(T, H, 'player', n * a.c, 'sold');
        for (const y of near) learnStore(T, T.mind(y), `player:${a.g}`, {n: T.amt('player', a.g), at: T.clock, from: 'eyes', root: y, sure: 90}); break; }
    case 'store': T.deed({k: 'stored', by: 'player', g: a.g, n: a.n, held: T.amt('player', a.g)}, {knows: a.seenBy ?? []}); break;
    case 'hire': { if (!standing(T)) throw new Error('There is nothing standing in the field to reap.'); const n = T.move('player', a.g === 'coin' ? H : hold(T, a.to), a.g, a.n, 'wages'); if (n) { const got = finishJob(T, T.write(a.to), REAP, 'player'); T.log({k: 'done', by: a.to, way: 'hire', o: {x: 'player'}, x: 'player', g: a.g, n, reaped: got, deed: T.deed({k: 'helped', by: a.to, to: 'player'}, {knows: [a.to, 'player']})}, 4); } break; }
    case 'warn': case 'tell': {
        const d = a.deed && me.deeds.find(y => y.id === a.deed), row = a.about && me.b[a.about];
        if (d) { tell(T, me, T.write(a.to), {d}); if (a.do === 'warn') T.deed({k: 'warned', by: 'player', to: a.to}, {knows: [a.to]}); }
        else if (row) tell(T, me, T.write(a.to), {key: a.about, row});
        T.wake(a.to, T.clock + 1); break; }
    case 'dissuade': { const M = T.write(a.to); if (M.plan && !M.plan.pledge && 6 * tieOf(M, 'player').l + 4 * M.tr.honest > M.plan.score + 10) { drop(T, M, {k: 'talked', x: 'player'}); T.wake(a.to, T.clock + 1); } break; }
    case 'take': case 'raid': {
        const row = T.house(H), up = row.members.filter(y => T.placeOf(y) === row.at), awake = up.filter(y => !T.asleep(T.mind(y))), arms = (a.arms ?? me.tr.bold) + (a.with ?? []).reduce((n, y) => n + T.who(y).bold, 0);
        const against = up.reduce((n, y) => n + T.who(y).bold, 0), won = a.do === 'take' ? !awake.length : !up.length || T.draw('player raid', T.clock) % 100 < clamp(50 + 6 * (arms - against), 5, 95);
        const knows = a.do === 'raid' ? up : awake;
        if (won && !T.amt(H, a.g)) T.log({k: 'fail', by: 'player', way: a.do === 'raid' ? 'raid' : 'steal', o: {h: H, g: a.g, n: a.n}, no: 'bare', x: knows[0] ?? null, with: a.with ?? [], deed: T.deed({k: 'means', by: 'player', to: H, g: a.g, n: a.n}, {knows, hidden: a.do === 'take'})}, 7);
        else if (won) { const n = T.move(H, 'player', a.g, a.n, a.do === 'raid' ? 'raided' : 'stolen', a.do === 'take'); T.log({k: 'done', by: 'player', way: a.do === 'raid' ? 'raid' : 'steal', o: {h: H, g: a.g, n}, n, with: a.with ?? [], seen: knows, deed: T.deed({k: a.do === 'raid' ? 'raided' : 'stole', by: 'player', to: H, g: a.g, n, with: a.with ?? []}, {knows, hidden: a.do === 'take'})}, 9); }
        else { T.log({k: 'fail', by: 'player', way: a.do === 'raid' ? 'raid' : 'steal', o: {h: H, g: a.g, n: a.n}, no: a.do === 'raid' ? 'stood' : 'awake', x: knows[0], with: a.with ?? [], deed: T.deed({k: 'means', by: 'player', to: H, g: a.g, n: a.n}, {knows})}, 9); }
        for (const y of knows) T.wake(y, T.clock + 1); break; }
    case 'carry': { const M = T.write(a.to); if (T.load(a.to)) { M.eased = T.clock + 240; if (M.go) { M.go.at = Math.max(T.clock + 1, T.clock + Math.ceil((M.go.at - T.clock) / 2)); T.sleep(a.to, M.go.at); } T.log({k: 'eased', by: 'player', to: a.to, l: 0, over: null, deed: T.deed({k: 'helped', by: 'player', to: a.to}, {knows: [a.to]})}, 4); } break; }
    case 'waylay': {
        const M = T.write(a.to), won = T.draw('player road', T.clock) % 100 < clamp(50 + 6 * ((a.arms ?? me.tr.bold) - T.who(a.to).bold), 5, 95), n = won ? T.move(`@${a.to}`, 'player', a.g, a.n, 'taken on the road') : 0;
        T.log({k: won ? 'done' : 'fail', by: 'player', way: 'waylay', o: {x: a.to, g: a.g, n: a.n}, x: a.to, n, no: won ? null : 'stood', deed: T.deed(won ? {k: 'robbed', by: 'player', to: a.to, g: a.g, n} : {k: 'means', by: 'player', to: T.who(a.to).h, g: a.g, n: a.n}, {knows: [a.to]})}, 9);
        M.stir.push({key: 'self', was: null, now: null, from: 'eyes', root: a.to}); T.wake(a.to, T.clock + 1); break; }
    default: throw new Error(`The player cannot ${a.do}.`);
    }
    return outsideOps(T);
}

/** What the player can weigh for themself, priced by the same quote everyone uses, on what the player knows. */
export const quotesFor = (x, who = 'player', ports = {}) => { const T = outsideTurn(x, ports); return weigh(reader(T, who)); };

/** Things said lately within earshot of a place, each in its speaker's mouth. */
export function overheard(x, place, {since = 720} = {}) {
    const T = outsideTurn(x), S = names(T);
    return T.record('talk').list.filter(r => r.place === place && T.clock - r.at <= since).map(r => ({at: r.at, who: r.s, to: r.l, text: `${cap(S.N(r.s))}, to ${S.N(r.l)}: “${cap(spoken(T, S, r))}”`}));
}
// Each speaker has their own way of putting a thing (scene.js, voices): `{d}` is what happened, `{D}` the same to open a
// sentence, `{src}` whose word it is. Old saves carry the older kind of voice, a tail after a plain line; both work.
function spoken(T, S, r) {
    const N = id => id === r.l ? 'you' : id === 'player' ? 'the newcomer' : S.N(id), V = T.record('voices')?.[r.s] ?? {}, about = r.d?.id ?? r.key;
    const pick = xs => xs?.length ? xs[[...about + r.s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % xs.length] : null;
    let d, kind, src = '';
    if (r.d) {
        d = deedWords(N, r.d, {me: r.s, place: S.place, nouns: S.W}) + (r.d.at < r.at - DAY ? `, ${whenSaid(r.d.at, r.at)}` : '');
        if (r.d.from && !['eyes', r.s, r.d.by].includes(r.d.from)) src = N(r.d.from);
        const rule = DEEDS[r.d.k];
        kind = r.d.guess ? 'guess' : r.d.by === r.s ? 'self' : rule.ill || r.d.k === 'away' || r.d.k === 'mouldy' ? r.q >= 3 ? 'excuse' : 'ill' : r.d.k === 'hungry' ? 'hungry' : rule.by[0] > 0 ? 'kind' : 'news';
    } else {
        const [h, g] = r.key.split(':'); if (r.from !== 'eyes') src = N(r.from); kind = r.n ? 'heap' : 'bare';
        d = r.n ? `${T.house(h).player ? 'the newcomer has' : `${h === r.l ? 'you' : S.house(h)} ${T.house(h).members.length > 1 ? 'have' : 'has'}`} ${S.amount(g, r.n)} put by` : `there’s no ${S.mass(g)} at ${S.homeName(h)}`;
    }
    const line = pick(V[kind]) ?? pick(V.news); if (!line?.includes('{')) return `${d}.${line && r.d?.by !== r.s ? ` ${line}` : ''}`;
    const told = src ? src === 'you' ? '' : (pick(V.src) ?? ' {src} told me.').replace('{src}', cap(src)) : '';
    return line.replace('{d}', d).replace('{D}', cap(d)).replace(/{who}/g, r.d?.by ? N(r.d.by) : '') + told;
}

/** The want, the word and the means behind one event, in a sentence or two. */
export function why(x, eventId) {
    const T = outsideTurn(x), S = names(T), log = T.record('annals').list, e = log.find(r => r.id === eventId || r.deed === eventId);
    if (!e) return null;
    const p = e.k === 'plan' ? e : e.th ? log.findLast(r => r.k === 'plan' && r.th === e.th && r.at <= e.at && r.by === (e.k === 'refuse' || e.k === 'agree' ? e.to : e.by)) : null;
    if (!p || e.k === 'refuse') return eventLine(S, e, S.N(e.by));
    if (e.k === 'drop' || ['waylay', 'craft'].includes(e.way) && e !== p) { const end = eventLine(S, e, S.P(e.by, 0)); return [eventLine(S, p, S.N(p.by)), end].filter(Boolean).join(' '); }
    const said = eventLine(S, p, S.N(p.by)), but = p.but && Math.abs(p.but[1]) >= 5 ? BUT[p.but[0]]?.(S, p) : null, other = p.other && !['steal', 'raid', 'beg'].includes(p.way) && OTHER[p.other.way];
    return [said, other ? `${cap(S.P(p.by, 0))} thought about ${other(S, p.other)} first${p.other.no ? `, but ${ruledOut(p.other.no)}` : ''}.` : but ? `${cap(S.P(p.by, 0))} ${but}.` : ''].filter(Boolean).join(' ');
}
const BUT = {wrong: () => 'knew it was wrong', stand: () => 'did not like how it would look', owe: () => 'hated to owe anyone', fear: () => 'knew it could go badly', coin: () => 'felt it in the purse', tie: (S, p) => p.but[2] ? `did not like doing it to ${S.N(p.but[2])}` : null};
const OTHER = {buy: () => 'buying some', borrow: (S, o) => `borrowing from ${S.N(o.x)}`, beg: (S, o) => `asking ${S.N(o.x)} outright`, hire: (S, o) => `working for ${S.N(o.x)}`, pool: (S, o) => `${S.W.baking} with ${S.N(o.x)}`, steal: (S, o) => `${S.homeName(o.x)}, after dark`, raid: (S, o) => `taking it from ${S.house(o.x)}`, ration: () => 'eating less'};

/** Whether anyone outside it knows who did a hidden thing. A reader for the player can leave the rest untold. */
const outInTheOpen = (T, e) => T.people().some(y => y !== e.by && !(e.with ?? []).includes(y) && T.mind(y).deeds.some(d => d.id === e.deed && d.by));

/** The few things worth telling from a stretch, story by story. A story is everything one act set off, one quarrel, one
 *  friendship, or one hungry spell; whatever changed nothing is left out, and `events` lists what each one was made from.
 *  `knows: 'player'` leaves out what only a thief knows. */
export function chronicle(x, from = 0, to = Infinity, {most = 8, knows = 'all'} = {}) {
    const T = outsideTurn(x), S = names(T), log = T.record('annals').list.filter(e => e.at >= from && e.at < to && !(knows === 'player' && e.secret && !outInTheOpen(T, e)));
    const root = {}, find = k => root[k] === undefined || root[k] === k ? k : find(root[k]), join = (a, b) => { a = find(a); b = find(b); if (a !== b) root[a < b ? b : a] = a < b ? a : b; }, key = e => e.th ?? e.id;
    const pairs = {}, hungry = {}, lent = {}, owed = {};
    for (const e of log) {
        // What it rests on: a deed it names, a shelf somebody emptied, a grudge and the day that made it, a theft and the short count next morning.
        const said = [...(e.word ?? []).map(r => r.key), e.because?.key, e.o?.id].filter(Boolean), sore = [e.k === 'fail' || e.l < 0 ? e.over : null, ['undercut', 'slander', 'bar'].includes(e.way) ? e.sore ?? e.want?.over : null].find(o => o && typeof o === 'object');
        const bare = e.k === 'drop' && e.because.n !== null && e.because.n <= 1 ? e.because.key : e.k === 'fail' && e.no === 'bare' ? `${e.o.h}:${e.o.g}` : null;
        const cause = sore && log.findLast(c => c.deed && c.at === sore.at && key(c) !== key(e)) || log.findLast(c => c.at <= e.at && e.at - c.at < 4 * DAY && key(c) !== key(e) && (c.deed && said.includes(c.deed) || e.k === 'missing' && c.k === 'done' && c.way === 'steal' && c.o.h === T.houseFor(e.by) && c.o.g === e.g
            || bare && c.k === 'done' && c.way === 'sell' && !c.swap && `${T.houseFor(c.by)}:bread` === bare));
        if (cause) join(key(e), key(cause));
        // The same two people, for better or for worse.
        const other = e.x ?? e.o?.x ?? e.to, ill = ['undercut', 'bar', 'slander', 'waylay'].includes(e.way) || e.k === 'broke' || e.k === 'mouldy' || e.way === 'press' && e.k === 'fail', kind = ['present', 'give', 'tend'].includes(e.way) || e.k === 'eased';
        if (other && e.by && (ill || kind)) { const p = [e.by, other].sort().join('+') + (ill ? '-' : '+'); if (pairs[p]) join(key(e), pairs[p]); pairs[p] ??= key(e); }
        // One person's empty shelf is one trouble until it is filled.
        if (e.by && isBread(e)) { const h = hungry[e.by]; if (h && e.at - h.at < 4 * DAY) join(key(e), h.key); hungry[e.by] = e.relief ? null : {at: e.at, key: key(e)}; }
        // A debt that lapsed, and whatever was done about it.
        if (e.o?.id && (e.k === 'broke' || ['press', 'repay'].includes(e.way) && e.k !== 'plan')) { if (owed[e.o.id]) join(key(e), owed[e.o.id]); owed[e.o.id] ??= key(e); }
        // A loan and the day it was paid back.
        if (e.k === 'done' && e.way === 'borrow' && !e.free) lent[`${e.by} ${e.x}`] = key(e); else if (e.k === 'done' && e.way === 'repay' && lent[`${e.by} ${e.x}`]) join(key(e), lent[`${e.by} ${e.x}`]);
    }
    const groups = new Map(); for (const e of log) { const k = find(key(e)); groups.set(k, [...(groups.get(k) ?? []), e]); }
    const stories = [], spell = [];
    for (const es of groups.values()) {
        const loud = es.filter(e => !isBread(e) || ILL_WAYS.includes(e.way) || ['missing', 'mouldy'].includes(e.k)), asked = es.filter(isBread);
        if (!loud.length && asked.length) { if (asked.some(e => e.k === 'hungry' || e.relief || e.way === 'ration') || asked.filter(e => e.k === 'refuse').length > 1) spell.push(es); } else stories.push(es);
    }
    // Several larders low in the same days is one hungry spell, not several stories.
    spell.sort((a, b) => a[0].at - b[0].at); let run = null;
    for (const es of spell) { if (run && es[0].at - run.end < 3 * DAY) { run.es.push(...es); run.end = Math.max(run.end, es.at(-1).at); } else stories.push((run = {es: [...es], end: es.at(-1).at}).es); }
    S.used = {};
    // A story that goes quiet for days is taken up again where it went on, so that no day is told before an earlier one.
    const spells = es => es.reduce((runs, e) => { if (runs.length && e.at - runs.at(-1).at(-1).at < 4 * DAY) runs.at(-1).push(e); else runs.push([e]); return runs; }, []);
    return stories.flatMap(es => spells(es.sort((a, b) => a.at - b.at || Number(a.id.slice(1)) - Number(b.id.slice(1))))).map(es => ({es, v: weight(es)})).filter(r => r.v > 0)
        .sort((a, b) => b.v - a.v || a.es[0].at - b.es[0].at).slice(0, most).sort((a, b) => a.es[0].at - b.es[0].at)
        .map(r => tellStory(S, r.es)).filter(r => r.text).sort((a, b) => a.from - b.from);
}
const ILL_WAYS = ['steal', 'raid', 'waylay'], BREAD_WAYS = ['borrow', 'beg', 'hire', 'pool', 'buy', 'ration', 'bake', 'mill', ...ILL_WAYS];
const isBread = e => e.k === 'hungry' || e.k === 'sat' || BREAD_WAYS.includes(e.way) && !(e.o?.c && e.way === 'borrow') || e.k === 'done' && e.way === 'sell' && !!e.swap;
// What made a difference, and how much.
const CHANGED = e => e.k === 'done' && !e.part && !['guard', 'reprice', 'comfort'].includes(e.way) ? e.w >= 4 || e.relief ? 2 : 0 : e.k === 'refuse' && !isBread(e) && e.kind !== 'raid' ? 0 : ['refuse', 'backed', 'missing', 'broke', 'mouldy', 'hurt', 'stalled', 'poor', 'gap', 'late', 'eased', 'land'].includes(e.k) || e.say && e.k === 'fail' ? 2 : e.k === 'fail' && ['steal', 'raid', 'waylay', 'slander', 'mediate', 'press', 'dissuade', 'craft'].includes(e.way) ? 3 : e.k === 'drop' && ['raid', 'steal'].includes(e.way) ? 3 : e.k === 'hungry' ? 1 : e.k === 'done' && e.way === 'reprice' && e.w >= 4 ? 1 : 0;
function weight(es) {
    const told = es.filter(CHANGED); if (!told.length) return 0;
    if (told.every(e => e.way === 'repay' && !(e.g === 'coin' && e.n >= 150 || e.late) || e.k === 'eased')) return 0;
    const who = new Set(told.flatMap(e => [e.by, e.to, e.x].filter(Boolean)));
    return Math.max(...told.map(e => e.w)) * 2 + Math.min(8, told.length) + Math.min(5, who.size);
}
/** One story in order. Everybody's search for bread is told once: what they had, who had none, and how it came out. */
function tellStory(S, es) {
    const out = [], events = new Set(), beats = [], open = {}, tried = {}, owing = {};
    let last = null, called = null, from = null;
    for (const e of es) {
        // The same thing done again is one more clause, not another paragraph; a batch and who bought it are one act.
        const whom = r => r.x ?? r.o?.x ?? r.to, same = e.by && beats.find(b => b.e && b.e.by === e.by && whom(b.e) === whom(e) && (b.e.way ?? b.e.k) === (e.way ?? e.k) && ['undercut', 'eased', 'present', 'give'].includes(e.way ?? e.k));
        if (same) { if (e.way === 'undercut' ? e.k === 'plan' : e.k !== 'plan') { same.more = (same.more ?? 0) + 1; same.also = [...(same.also ?? []), e.id]; } else if (e.way === 'undercut' && !same.end) same.end = e; continue; }
        // Making up one's mind to take something, and how that went, are one act too.
        const meant = ['steal', 'waylay'].includes(e.way) && ['done', 'fail', 'drop'].includes(e.k) && beats.findLast(b => b.e?.k === 'plan' && b.e.way === e.way && b.e.by === e.by && !b.end);
        if (meant) { meant.end = e; delete open[e.by]; continue; }
        if (!isBread(e) || ILL_WAYS.includes(e.way) && e.way !== undefined) { if (CHANGED(e) || e.k === 'plan' && [...ILL_WAYS, 'undercut', 'slander'].includes(e.way) || e.k === 'agree' && e.kind === 'raid') { beats.push({at: e.at, e}); if (ILL_WAYS.includes(e.way) && e.by) delete open[e.by]; } continue; }
        const who = e.k === 'refuse' ? e.to : e.by; let b = open[who];
        if (!b || b.end && e.k === 'plan' && e.at - b.end > DAY) beats.push(b = open[who] = {at: e.at, who, es: [], again: !!b});
        b.es.push(e); if (e.relief) b.end = e.at;
    }
    let rows = beats.filter(b => b.e || b.es.some(CHANGED) && (!b.again || b.es.some(e => e.k === 'refuse' && ['broken', 'tie'].includes(e.why))));
    while (rows.length > 8) { const mid = rows.slice(1, -1), v = b => b.e ? Math.max(b.e.w, b.end?.w ?? 0) + (b.e.way === 'raid' && b.e.k !== 'refuse' ? 6 : 2) : Math.max(...b.es.map(e => CHANGED(e) ? e.w : 0)); rows.splice(rows.indexOf(mid.reduce((a, b) => v(b) < v(a) ? b : a)), 1); }
    const shared = rows.filter(b => !b.e).length > 2 && rows.length === rows.filter(b => !b.e).length;
    if (shared) { const cold = es.find(e => e.want)?.at ?? es[0].at; out.push(`From the ${ordinal(dayOf(cold))} day ${S.mass('bread')} was short all along ${S.W.lane}.`); last = dayOf(cold); from = cold; }
    for (const b of rows) {
        const by = b.e ? b.e.by : b.who, sub = by && called === by ? S.P(by, 0) : by ? S.N(by) : null; S.called = called;
        // A door already tried, with nothing to show for it, is a few words the second time.
        const vain = b.e?.way === 'steal' && b.end?.k === 'fail' && ['bolted', 'bare', 'awake'].includes(b.end.no) ? `${b.e.o.h} ${b.end.no}` : null, twice = vain && tried[vain];
        if (vain) tried[vain] = [...(tried[vain] ?? []), by];
        const unpaid = b.e?.k === 'broke' && b.e.kind === 'watch' && (owing[b.e.by] = (owing[b.e.by] ?? 0) + 1) > 1;
        const line = unpaid ? `${cap(S.N(b.e.by))} missed the next ${S.amount(b.e.g, b.e.n)} as well.` : twice ? `${cap(sub)} ${twice.includes(by) ? 'went back to' : 'tried'} ${S.homeName(b.e.o.h)}${twice.includes(by) ? '' : ' as well'}, ${inTurn(S, 'vain', ['with no more luck', 'and came home with nothing', 'and it was the same'])}.` : b.e ? eventLine(S, b.e, sub) : searchLine(S, b, sub); if (!line || out.at(-1)?.endsWith(line)) continue;
        const day = dayOf(b.at), mod = b.at % DAY; let when = '';
        if (last === null) when = `On the ${ordinal(day)} day `; else if (day - last === 1) when = mod < 300 ? 'That night ' : 'The next day '; else if (day > last && !shared) when = day - last > 6 ? `On the ${ordinal(day)} day ` : `${cap(num(day - last))} days later `;
        out.push(when ? when + (S.proper(line) ? line : line[0].toLowerCase() + line.slice(1)) : line);
        if (b.end?.k && twice) events.add(b.end.id); else if (b.end?.k) { const sold = eventLine(S, b.end, by ? S.P(by, 0) : null); if (sold) out.push(sold); events.add(b.end.id); }
        for (const id of b.also ?? []) events.add(id);
        if (b.more) out.push(`${cap(S.P(by, 0))} did the same again${b.more > 1 ? ', more than once' : ''}.`);
        for (const e of b.e ? [b.e] : b.es) events.add(e.id);
        from ??= b.at; last = Math.max(last ?? 0, dayOf(b.e ? b.at : b.es.at(-1).at)); if (by && !['refuse', 'agree', 'backed'].includes(b.e?.k)) called = by;
        const cold = (b.end?.k ? b.end : b.e)?.deed ? S.grudgers(b.end?.k ? b.end : b.e) : [];
        if (cold.length) out.push(`${cap(list(cold.map(S.N)))} ${cold.length > 1 ? 'have' : 'has'} held it against ${S.P(b.e.by, 1)} since.`);
    }
    return {from: from ?? es[0].at, to: es.at(-1).at, who: [...new Set(es.map(e => e.by).filter(Boolean))], events: [...events], text: out.join(' ').replace(/\b(They|they|You|you) was\b/g, '$1 were').replace(/\b(They|they) has\b/g, '$1 have')};
}
