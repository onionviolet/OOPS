// Spells, part two: the hands. One planner reads things through `eyes` (a pack view, the whole world, or
// one person's blurred sight of it), carries stuff from end to end and hands back engine ops. Casting,
// quoting, a lasting spell's next go and an NPC weighing it up all run this same code.
//
// Books balance to the unit: for every stuff, what left the sources = what landed + crumbs smaller than
// one whole point. Crumbs only ever lose. Whole-number amounts and plain division, nothing else.
import {airWater, bodyHarm, chillHarm, heatLoad, isDown} from './matter.js';
import {GOODS} from './vocabulary.js';
import {atOf, ENDED, GAUGES, SPELLS, STIRRED, TUG, knotsOf, tidyRow} from './spells.js';

const HOUR = 60, DAY = 1440, LOTS = 1_000_000_000;
const GOODS_WEIGHED = [...GOODS.filter(g => g !== 'coin'), 'straw', 'hide', 'meat', 'oil', 'water', 'ash', 'compost'].map(g => `stock:${g}`);
const clone = x => x === undefined ? undefined : structuredClone(x);

/** Eyes over a whole world, with the same calls a pack's view has. */
export function eyesOf(world) {
    const h = id => typeof id === 'string' && Object.hasOwn(world.holders, id) ? world.holders[id] : null;
    return {clock: world.clock, holder: h, properties: id => h(id)?.properties ?? {}, has: (id, name) => !!h(id) && name in h(id).quantities,
        amount: (id, name) => h(id).quantities[name], state: id => h(id)?.state[SPELLS] ?? null,
        placeOf: id => { const x = h(id); return !x ? null : x.kind === 'place' ? x.id : x.place; },
        present: place => Object.keys(world.holders).filter(id => world.holders[id].place === place).sort(),
        lawFields: (id, kind) => { const x = h(id), scopes = [id, x?.kind === 'place' ? null : x?.place, 'world'].filter(Boolean); return scopes.flatMap(s => world.laws.filter(f => f.scope === s && f.kind === kind)); }};
}
// What looking, sniffing and a hand laid flat can tell: rough steps, and nothing under the skin.
const LOOKS = {humidity: [[14, 10], [25, 20], [50, 38], [75, 60], [101, 88]], film: [[10, 0], [40, 25], [101, 70]],
    temperature: [[1, -3], [14, 9], [26, 18], [45, 36], [70, 55], [140, 100], [100_000, 500]], 'residue:mould': [[8, 0], [30, 15], [70, 50], [101, 95]],
    'residue:salt': [[5, 0], [101, 20]], 'residue:smoke': [[5, 0], [101, 20]], condition: [[50, 35], [85, 70], [101, 100]], growth: [[20, 10], [45, 33], [70, 58], [100, 85], [101, 100]]};
/** The world as `who` could judge it by eye. Other people's bars do not show. */
export const glance = (eyes, who) => ({...eyes, amount: (id, name) => { const v = eyes.amount(id, name), rows = LOOKS[name]; return rows ? rows.find(([under]) => v < under)?.[1] ?? v : v; },
    lawFields: (id, kind) => eyes.lawFields(id, kind).filter(f => f.source === who)});

export class Hands {
    /** ctx: {by, bind: {it, other, focus, them}, skill (row number), willing: [ids], purse: {left}, standing} */
    constructor(eyes, laws, ctx) {
        Object.assign(this, {eyes, laws, ctx, clock: eyes.clock, sums: new Map(), warmed: new Map(), states: new Map(), made: [], gone: [], fields: [], out: [],
            notes: [], books: [], crumbs: {}, heard: [], undone: [], hand: new Map(), fallen: [], flinch: new Set(), loose: null, spent: 0, moved: 0, laid: 0, tugs: 0, felt: new Set()});
        this.place = eyes.placeOf(ctx.at ?? ctx.bind.it) ?? eyes.placeOf(ctx.by);
    }
    // ---- reading, with what this spell has already done laid over it ----
    /** Did anything end up different? What slid straight back does not count. */
    get did() { return this.laid > 0 || this.tugs > 0 || [...this.sums.values()].some(s => s.n) || [...this.states.values()].some(s => s.dirty); }
    get skill() { return this.laws.skill[Math.min(this.ctx.skill ?? 0, this.laws.skill.length - 1)]; }
    p(id) { return this.eyes.properties(id); }
    has(id, name) { return this.eyes.has(id, name) || this.sums.has(`${id}|${name}`); }
    q(id, name) { return (this.eyes.has(id, name) ? this.eyes.amount(id, name) : 0) + (this.sums.get(`${id}|${name}`)?.n ?? 0); }
    st(id) {
        if (!this.states.has(id)) {
            const raw = clone(this.eyes.state(id)), value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}; let dirty = false;
            if (value.standing !== undefined) { // a knot this build can't read, or one carried off from where it was tied, comes undone
                const rows = Array.isArray(value.standing) ? value.standing.map(r => tidyRow(r, this.laws)) : [], here = this.eyes.placeOf(id), good = rows.filter(r => r && (r.place ?? here) === here);
                if (good.length !== rows.length || !rows.length) { dirty = true; const raws = Array.isArray(value.standing) ? value.standing : [null]; raws.forEach((old, i) => { if (!good.includes(rows[i])) this.undone.push({id, row: rows[i] ?? {id: String(old?.id ?? 'k'), do: 'until', by: typeof old?.by === 'string' ? old.by : id, fields: (Array.isArray(old?.fields) ? old.fields : []).filter(f => typeof f?.id === 'string' && typeof f.scope === 'string')}, why: rows[i] ? 'carried off' : 'faded'}); }); }
                if (good.length) value.standing = good; else delete value.standing;
            }
            if (value.sounds !== undefined) { value.sounds = Array.isArray(value.sounds) ? value.sounds.filter(s => s && typeof s.what === 'string' && Number.isSafeInteger(s.at)) : []; if (!value.sounds.length) delete value.sounds; }
            this.states.set(id, {value, dirty});
        }
        return this.states.get(id).value;
    }
    down(id) { return this.isPerson(id) && this.eyes.has(id, 'vitality') && isDown(this.q(id, 'vitality'), this.p(id).hale); }
    says(id) { return id === this.ctx.by || (this.ctx.willing ?? []).includes(id); }
    write(id) { const v = this.st(id); this.states.get(id).dirty = true; return v; }
    isPlace(id) { return this.eyes.holder(id)?.kind === 'place'; }
    isPerson(id) { return this.eyes.holder(id)?.kind === 'body' && !this.p(id).rooted; }
    mass(id) { return Math.max(1, GOODS_WEIGHED.reduce((n, g) => n + (this.eyes.has(id, g) ? this.q(id, g) : 0), this.p(id).bulk ?? 0)); }
    room(id) { return this.p(id).open_air ? 100_000 : this.p(id).room ?? 400; }
    /** What heat has to move, by matter's own sum. */
    heavy(id) { return this.isPlace(id) ? this.room(id) : heatLoad(this.mass(id), this.q(id, 'humidity'), this.q(id, 'stock:water')); }
    level(stuff, id) {
        const p = this.p(id), share = this.laws.stuffs[stuff].share;
        if (stuff === 'heat') return this.q(id, 'temperature') + (this.warmed.get(id) ?? 0) * 10 / this.heavy(id);
        if (stuff === 'water') return this.isPlace(id) ? airWater(this.q(id, 'humidity')) : p.porous || p.alive ? this.q(id, 'humidity') : p.holds ? this.q(id, 'stock:water') * 100 / p.holds : this.q(id, 'film');
        if (stuff === 'hurt') return p.alive ? 100 - this.q(id, 'vitality') * 100 / (p.hale ?? 100) : 0;
        if (stuff === 'wear') return this.has(id, 'condition') ? 100 - this.q(id, 'condition') : 0;
        return share ? this.q(id, share) : 0;
    }
    /** Where one spot stands now, and how much one unit lifts it. A climb is priced on where it ends up, not where it starts. */
    slope(s) {
        const id = s.id, L = this.level(s.stuff, id);
        if (s.name === null || s.stuff === 'push' || s.stuff === 'sound') return [0, 0];
        if (s.stuff === 'heat') return [L, (s.name === 'heat:surface' ? 100 : 10) / this.heavy(id)];
        if (s.name === 'film') return [this.q(id, 'film'), 1 / s.per];
        if (s.name === 'stock:water') return [L, 1 / Math.max(1, this.p(id).holds ?? 1)];
        return s.stuff === 'hurt' ? [L, 100 / (this.p(id).hale ?? 100)] : [L, 1 / s.per];
    }
    /** Could this stuff ever come out of, or go into, that thing? Not whether there is any just now. */
    can(stuff, id, taking) {
        const p = this.p(id), has = n => this.eyes.has(id, n);
        if (taking && this.isPerson(id) && stuff !== 'sound' && !this.says(id)) return false;
        switch (stuff) {
        case 'heat': return has('heat:through');
        case 'water': return this.isPlace(id) || ['film', 'humidity', 'stock:water'].some(has);
        case 'hurt': return p.alive === true && has('vitality');
        case 'wear': return p.alive !== true && has('condition');
        case 'growth': return p.rooted === true && has('growth');
        case 'sound': return taking || this.isPlace(id) || this.isPerson(id) || !!p.holds;
        case 'push': return taking ? id === this.ctx.by : has('force');
        default: return !this.isPlace(id) && (p.alive === true || p.perishable === true || (taking ? has(this.laws.stuffs[stuff].share) : has('temperature')));
        }
    }
    /** What this does to a person there and then, in vitality, by matter's own sum; and whether it will make them ill. */
    harm(id) {
        if (!this.isPerson(id) || !this.eyes.has(id, 'vitality')) return {now: 0, cold: 0, ill: 0, kind: null};
        const n = name => this.sums.get(`${id}|${name}`)?.n ?? 0, heft = this.heavy(id);
        const burn = this.eyes.has(id, 'temperature') ? bodyHarm({temperature: this.q(id, 'temperature') + n('heat:through') * 10 / heft, film: this.q(id, 'film'), heft}, {skin: n('heat:surface')}) : 0, blow = bodyHarm({heft}, {force: n('force')}), hurt = Math.max(0, -n('vitality'));
        const cold = this.eyes.has(id, 'temperature') && n('heat:through') < 0 ? chillHarm(this.level('heat', id)) : 0;
        return {now: burn + blow + hurt, cold, ill: Math.max(0, n('residue:mould')), kind: burn >= blow && burn >= hurt ? 'burn' : blow >= hurt ? 'blow' : 'hurt', left: this.eyes.amount(id, 'vitality'), hale: this.p(id).hale ?? 100};
    }
    /** Does a cue's word fit the thing now? */
    fits(cue, bind) {
        const g = GAUGES[cue.is], ids = this.find(cue.of, bind, true);
        return ids.length > 0 && ids.every(id => {
            if (!this.solid(id)) return false;
            const n = g.skin ? Math.max(this.q(id, 'film'), this.q(id, 'humidity') >= 25 && this.p(id).porous ? 100 : 0) : this.level(g.stuff, id);
            return g.cue[0] === '<=' ? n <= g.cue[1] : n >= g.cue[1];
        });
    }
    solid(id) { return ['temperature', 'condition', 'vitality'].some(n => this.eyes.has(id, n)); }
    find(where, bind = this.ctx.bind, quiet = false) {
        const at = atOf(where), only = where?.only, here = this.place, near = id => id && this.eyes.placeOf(id) === here;
        const say = (law, more) => { if (!quiet) this.note(law, more); return []; };
        let ids;
        if (at === 'here') ids = [here];
        else if (at === 'box') { const box = this.p(bind.it).contained_by; ids = [box && near(box) ? box : here]; }
        else if (at === 'inside') ids = this.eyes.present(here).filter(id => this.p(id).contained_by === bind.it);
        else if (at === 'all') ids = this.eyes.present(here).filter(id => id !== this.ctx.by && this.solid(id));
        else { const id = at === 'me' ? this.ctx.by : bind[at]; if (!near(id)) return say('gone', {where: at}); ids = [id]; }
        const same = this.p(bind.it).material;
        if (only) ids = ids.filter(id => only === 'living' ? this.p(id).alive === true : only === 'lifeless' ? this.p(id).alive !== true : only === 'rest' ? id !== bind.it
            : only === 'alike' ? this.p(id).material === same : this.q(id, 'film') >= 20 || this.q(id, 'humidity') >= 45);
        return ids.length ? ids : say('nothing', {where: at});
    }
    blocked(id, verb, names) {
        return this.eyes.lawFields(id, 'block').find(f => f.params.threshold === undefined && !this.gone.includes(f.id) && (f.params.verb === '*' || f.params.verb === verb) &&
            names.some(n => f.params.object === '*' || f.params.object === n || f.params.object === n.split(':')[0])) ?? null;
    }
    note(law, more = {}) { if (!this.notes.some(n => n.law === law && n.id === more.id && n.stuff === more.stuff)) this.notes.push({law, ...more}); }
    pay(cents) { const n = Math.min(this.ctx.purse.left, Math.ceil(cents)); this.ctx.purse.left -= n; this.spent += n; return n; }
    add(id, name, n) {
        if (!n) return;
        const key = `${id}|${name}`, row = this.sums.get(key) ?? {id, name, n: 0};
        row.n += n; this.sums.set(key, row); this.felt.add(id);
        if (name.startsWith('heat:')) this.warmed.set(id, (this.warmed.get(id) ?? 0) + n / (name === 'heat:surface' ? 10 : 1));
    }

    // ---- the two ends ----
    /** Where a stuff sits in a thing. taking: how much can come out; else how much can go in. `per` units to a point. */
    spots(stuff, id, taking, how, stop) {
        const p = this.p(id), law = this.laws.stuffs[stuff], g = stop && GAUGES[stop].stop, spots = [], sign = taking ? -1 : 1, sort = stuff;
        const spot = (name, per, max, flip = 1, weight) => { if (max >= 1) spots.push({id, name, per, max: Math.min(LOTS, Math.floor(max)), sign: sign * flip, weight: weight ?? Math.max(1, max * per), stuff: sort}); };
        const person = this.isPerson(id), yes = this.says(id), bears = this.laws.bears[stuff];
        if (person && !yes && (taking ? stuff !== 'sound' : stuff === 'hurt' || stuff === 'rot')) { this.note('yes', {id, stuff}); return []; }
        if (person && !taking && stuff !== 'sound' && this.down(id)) { this.note('down', {id, stuff}); return []; }
        if (stuff === 'heat') {
            const name = how === 'skin' && !taking && this.eyes.has(id, 'heat:surface') ? 'heat:surface' : 'heat:through';
            if (!this.eyes.has(id, name)) return [];
            const t = this.level('heat', id), heavy = this.heavy(id);
            let most = taking ? (t - Math.max(g ?? law.floor, person ? bears.chill : law.floor - 100)) * heavy / 10 : g === undefined ? LOTS : (g - t) * heavy / (name === 'heat:surface' ? 100 : 10);
            if (person && !taking) { // warmth is welcome up to a point; past it, they flinch or you let go
                const bare = name === 'heat:surface', already = this.sums.get(`${id}|heat:surface`)?.n ?? 0, cap = !bare ? (bears.deep - t) * heavy / 10 : id === this.ctx.by ? bears.own - already : t < bears.deep ? (bears.other - t) * heavy / 100 - already : 0;
                if (cap < most) { most = cap; this.flinch.add(id); }
            }
            spot(name, 1, most, 1, heavy);
        } else if (stuff === 'water') {
            if (this.isPerson(id)) how = 'skin'; // nobody can be soaked or wrung like a sack
            if (this.isPlace(id)) {
                if (p.open_air) spot(null, 1, taking || g === undefined ? LOTS : 0); // the open air neither fills nor empties
                else if (how !== 'skin' && this.eyes.has(id, 'humidity')) spot('humidity', this.room(id), taking ? this.q(id, 'humidity') - (g ?? 0) : (g ?? 100) - this.q(id, 'humidity'));
                return spots;
            }
            const soaks = p.porous === true || p.alive === true, film = this.q(id, 'film'), wet = this.q(id, 'humidity');
            if (taking) {
                if (how !== 'skin' && g === undefined && this.eyes.has(id, 'stock:water') && this.q(id, 'stock:water') > 0) { spot('stock:water', 100, this.q(id, 'stock:water')); return this.open(stuff, id, spots); }
                if (this.eyes.has(id, 'film') && (!g || g < 60)) spot('film', 10, film);
                if (how !== 'skin' && soaks && this.eyes.has(id, 'humidity')) spot('humidity', this.mass(id), wet - (g ?? 0));
            } else if (how !== 'skin' && p.holds && this.eyes.has(id, 'stock:water')) {
                if (p.sealed) this.note('lid', {id, stuff}); else spot('stock:water', 100, p.holds - this.q(id, 'stock:water') - this.q(id, 'stock:oil'));
            } else if (how !== 'skin' && soaks && this.eyes.has(id, 'humidity')) spot('humidity', this.mass(id), (g ?? 100) - wet);
            else if (this.eyes.has(id, 'film')) spot('film', 10, (g ?? 100) - film);
        } else if (stuff === 'hurt') {
            if (!p.alive || !this.eyes.has(id, 'vitality')) return [];
            const v = this.q(id, 'vitality'), hale = p.hale ?? 100, keep = p.rooted ? 0 : Math.ceil(hale * bears.keep / 100), line = g === undefined ? null : Math.floor(hale * (100 - g) / 100);
            spot('vitality', 1, taking ? (line ?? hale) - v : v - Math.max(line ?? 0, keep), -1);
        } else if (stuff === 'wear') {
            if (p.alive || !this.eyes.has(id, 'condition')) return [];
            const c = this.q(id, 'condition'), line = g === undefined ? null : 100 - g;
            if (!taking && !this.hand.get('wear')?.of.has(p.material)) { this.note('alike', {id, stuff}); return []; }
            spot('condition', this.mass(id), taking ? (line ?? 100) - c : c - (line ?? 0), -1);
        } else if (stuff === 'sound') {
            const kept = this.st(id).sounds?.length ?? 0;
            if (taking) spot('sound', 1, kept + (this.loose?.id === id ? 1 : 0));
            else if (this.isPlace(id) || this.isPerson(id)) spot('sound', 1, LOTS);
            else if (p.holds) spot('sound', 1, this.laws.jar - kept);
        } else if (stuff === 'push') {
            if (taking) spot(null, 1, LOTS);
            else if (this.eyes.has(id, 'force')) { const most = person ? (yes ? bears.own : bears.other) - this.q(id, 'force') : LOTS; if (person) this.flinch.add(id); spot('force', 1, most); }
        } else if (law.share && !this.isPlace(id) && this.can(stuff, id, taking)) {
            if (stuff === 'growth' && !(p.rooted && this.eyes.has(id, 'growth')) || !this.eyes.has(id, 'temperature')) return [];
            const n = this.q(id, law.share);
            if (stuff === 'growth' && taking && (n >= 100 || this.q(id, `stock:${p.yields}`) >= 1)) { this.note('ripe', {id, stuff}); return []; } // what it grew is in the crop now
            let most = taking ? n - (g ?? 0) : (g ?? 100) - n;
            if (person && !taking && bears) { const cap = (yes ? bears.own : bears.other) - n; if (cap < most) { most = cap; this.flinch.add(id); } }
            spot(law.share, this.mass(id), most);
        }
        return this.open(stuff, id, spots);
    }
    open(stuff, id, spots) { // nothing gets past a bar, whoever put it up
        if (!spots.length) return spots;
        const adds = spots[0].sign > 0, bar = this.blocked(id, adds ? 'add' : 'remove', [...spots.map(s => s.name).filter(Boolean), ...(stuff === 'heat' ? ['temperature'] : [])]);
        if (bar) { this.note('barred', {id, stuff, mine: bar.source === this.ctx.by}); return []; }
        return spots;
    }
    /** Share `want` units over the spots by weight, in whole points. `price(spot, units)` is the whole cost in hundredths of a breath. */
    share(spots, want, price, done) {
        const total = spots.reduce((n, s) => n + s.weight, 0);
        let left = want;
        const points = spots.map(s => { const n = Math.min(s.max, Math.floor(Math.floor(want * s.weight / total) / s.per)); left -= n * s.per; return n; });
        spots.forEach((s, i) => { const n = Math.min(s.max - points[i], Math.floor(left / s.per)); points[i] += n; left -= n * s.per; });
        spots.forEach((s, i) => {
            let n = points[i]; if (!n) return;
            if (price(s, n * s.per) > this.ctx.purse.left) { let lo = 0, hi = n; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (price(s, mid * s.per) > this.ctx.purse.left) hi = mid; else lo = mid; } n = lo; this.note('breath', {stuff: s.stuff}); }
            if (n <= 0) return;
            this.pay(price(s, n * s.per)); done(s, n);
        });
    }
    land(s, points, sounds) {
        const units = points * s.per;
        this.books.push({stuff: s.stuff, id: s.id, name: s.name ?? (s.stuff === 'push' ? 'back' : 'open air'), units: s.sign === (['vitality', 'condition'].includes(s.name) ? -1 : 1) ? units : -units});
        if (s.name === 'sound') {
            if (sounds) this.isPlace(s.id) || this.isPerson(s.id) ? (this.heard.push(...sounds.map(x => ({...x, to: s.id})))) : (this.write(s.id).sounds = [...(this.st(s.id).sounds ?? []), ...sounds]);
            this.felt.add(s.id);
        } else if (s.name) this.add(s.id, s.name, s.sign * points); else this.felt.add(s.id);
    }
    used() { let n = 0; for (const [stuff, h] of this.hand) n += h.n / this.laws.stuffs[stuff].ease; return n; }

    take(step) {
        const stuff = step.what, law = this.laws.stuffs[stuff], ids = this.find(step.from);
        const spots = ids.flatMap(id => this.spots(stuff, id, true, step.how, step.stop)), all = spots.reduce((n, s) => n + s.max * s.per, 0);
        if (!all) { if (ids.length && !this.notes.some(n => ids.includes(n.id) && n.stuff === stuff)) this.note('none', {id: ids[0], stuff}); return; }
        const thin = law.thin && this.isPlace(ids[0]) ? law.thin : 1, room = Math.max(0, Math.floor((this.skill.hand - this.used()) * law.ease / thin));
        const ask = step.much === 'half' ? Math.ceil(all / 2) : step.much === 'little' ? Math.min(all, 2 * law.ease) : all, want = Math.min(room, ask);
        const least = Math.min(...spots.map(s => s.per)), taken = this.moved;
        const h = this.hand.get(stuff) ?? {n: 0, climb: 0, of: new Set(), back: [], sounds: []};
        const times = id => this.laws.cling.filter(c => c.stuff === stuff && c.material === this.p(id).material).reduce((n, c) => n * c.times, this.isPerson(id) && (stuff === 'heat' || stuff === 'water') ? this.laws.own : thin);
        const levels = new Map(ids.map(id => [id, this.level(stuff, id)]));
        this.share(spots, want, (s, units) => units * times(s.id) * this.skill.cost / law.ease, (s, points) => {
            if (times(s.id) > 1 && thin === 1) this.note(this.isPerson(s.id) ? 'own' : 'clings', {id: s.id, stuff});
            if (stuff === 'sound') {
                const kept = this.st(s.id).sounds ?? [], all = [...kept, ...(this.loose?.id === s.id ? [this.loose.sound] : [])];
                h.sounds.push(...all.slice(0, points)); if (kept.length) this.write(s.id).sounds = kept.slice(points);
            }
            this.land(s, points);
            const units = points * s.per; h.n += units; h.climb += units * levels.get(s.id); h.of.add(this.p(s.id).material); h.back.push({...s, points}); this.moved += units;
        });
        if (h.n) this.hand.set(stuff, h);
        if (this.moved === taken) { if (least > want) this.note(thin > 1 ? 'thinair' : least > room ? 'big' : 'crumb', {id: ids[0], stuff}); }
        else if (room < ask && ask < LOTS && ids.includes(this.ctx.bind.it)) this.note('full', {id: ids[0], stuff});
        if (h.n && this.p(ids[0]).material && spots.length) this.last = ids[0];
    }
    put(step) {
        const stuffs = step.what ? [step.what] : [...this.hand.keys()];
        if (!stuffs.some(s => this.hand.get(s)?.n)) return; // the take already said why
        const ids = this.find(step.into);
        for (const stuff of stuffs) {
            const h = this.hand.get(stuff), law = this.laws.stuffs[stuff]; if (!h?.n) continue;
            const lose = Math.floor(h.n * this.skill.spill / 100);
            const spots = ids.flatMap(id => this.spots(stuff, id, false, step.how, step.stop));
            if (!spots.length && ids.some(id => this.flinch.has(id))) { this.note('flinch', {id: ids.find(id => this.flinch.has(id)), stuff}); continue; }
            if (!spots.length) { if (ids.length && !this.notes.some(n => ids.includes(n.id) && n.stuff === stuff)) this.note('refused', {id: ids[0], stuff}); continue; }
            if (lose) { h.n -= lose; this.fallen.push({stuff, n: lose, h, spill: true, level: h.climb / (h.n + lose)}); }
            const from = h.climb / (h.n + lose), slope = new Map(spots.map(s => [s, this.slope(s)]));
            // It runs down by itself and a little way up. Past that, only a word for where to stop will push it.
            if (step.stop === undefined && law.reach) for (const s of spots) { const [at, lift] = slope.get(s); if (lift) { const most = Math.max(0, Math.floor((from + law.reach - at) / lift / s.per)); if (most < s.max) { s.max = most; s.rests = true; } } }
            const climb = (s, units) => { const [at, lift] = slope.get(s), end = at + lift * units; if (end <= from || !units) return 0; return (at >= from ? (at + end) / 2 - from : (end - from) * (end - from) / (2 * lift * units)) / law.steep; };
            this.share(spots, h.n, (s, units) => units * climb(s, units) * this.skill.cost / law.ease, (s, points) => {
                if (climb(s, points * s.per) >= 1) this.note('uphill', {id: s.id, stuff});
                const units = points * s.per; h.n -= units;
                this.land(s, points, stuff === 'sound' ? h.sounds.splice(0, points) : null);
            });
            if (h.n && stuff === 'water' && ids.length === 1 && this.isPlace(ids[0]) && spots[0].max && h.n < spots[0].per) { this.crumbs.water = (this.crumbs.water ?? 0) + h.n; h.n = 0; } // too little to dampen a room
            h.climb = from * h.n;
            if (h.n >= Math.max(law.ease / 2, ...spots.map(s => s.per)) && step.stop === undefined) this.note(ids.some(id => this.flinch.has(id)) ? 'flinch' : spots.some(s => s.rests) ? 'level' : 'brim', {id: ids[0], stuff});
        }
    }
    /** Whatever is still held when the words run out, and whatever slopped on the way. */
    finish() {
        for (const [stuff, h] of this.hand) if (h.n) this.fallen.push({stuff, n: h.n, h, level: h.climb / h.n});
        this.hand = new Map();
        const cling = this.ctx.willing; this.ctx.willing = [...(cling ?? []), this.ctx.by];
        for (const f of this.fallen) {
            const law = this.laws.stuffs[f.stuff]; let left = f.n;
            const drop = spots => { for (const s of spots) { const n = Math.min(s.max, Math.floor(left / s.per)); if (n > 0) { left -= n * s.per; this.land(s, n, f.stuff === 'sound' ? f.h.sounds.splice(0, n) : null); } } return spots; };
            const before = left, me = this.eyes.placeOf(this.ctx.by) === this.place && !this.down(this.ctx.by) && this.ctx.by;
            // Cool heat does not run into a warm hand. It goes back to the room.
            if (law.falls === 'me' && me && !(f.stuff === 'heat' && f.level < this.laws.bears.heat.deep)) { drop(this.spots(f.stuff, me, false, 'skin')); if (before - left >= law.ease / (f.spill ? 4 : 2)) this.note(f.spill ? 'spilled' : 'left', {stuff: f.stuff, id: me, n: before - left}); }
            if (law.falls === 'back') { for (const b of f.h.back) { const n = Math.min(b.points, Math.floor(left / b.per)); if (n > 0) { left -= n * b.per; b.points -= n; this.land({...b, sign: -b.sign}, n, f.stuff === 'sound' ? f.h.sounds.splice(0, n) : null); } } if (left < before) this.note('slid', {stuff: f.stuff, id: f.h.back[0]?.id}); }
            else if (left) { drop(this.spots(f.stuff, this.place, false)); }
            if (left) this.crumbs[f.stuff] = (this.crumbs[f.stuff] ?? 0) + left; // too little to land as anything; it is lost, never found
        }
        this.fallen = []; this.ctx.willing = cling;
    }

    // ---- what lasts ----
    minuteOf(cue) {
        if (cue?.hours) return this.clock + cue.hours * HOUR;
        if (cue?.days) return this.clock + cue.days * DAY;
        const at = {dusk: 1200, dawn: 360}[cue], now = this.clock % DAY;
        return at === undefined ? null : this.clock - now + at + (at <= now ? DAY : 0);
    }
    bar(step, till) {
        const law = this.laws.stuffs[step.what], names = law.bar ?? [], ids = [];
        for (const id of this.find(step.on)) {
            const size = Math.ceil((this.isPlace(id) ? this.room(id) : this.mass(id)) / this.laws.bar.size), each = 100 * size * this.skill.cost / 100;
            const want = till ? Math.ceil((till - this.clock) / HOUR / this.laws.bar.hours) : 1, turns = Math.min(want, Math.floor(this.ctx.purse.left / each));
            if (turns < want) this.note(turns ? 'thin' : 'breath', {id, stuff: step.what});
            if (!turns) continue;
            const until = Math.min(till ?? this.clock + ((this.ctx.skill ?? 0) + 1) * HOUR, this.clock + turns * this.laws.bar.hours * HOUR);
            const fields = names.map(object => ({id: `bar.${step.way}.${object.replace(':', '-')}.${id}.${this.clock}`, scope: id, kind: 'block', params: {verb: step.what === 'sound' ? '*' : step.way === 'in' ? 'add' : 'remove', object}, until, source: this.ctx.by}))
                .filter(f => !this.eyes.lawFields(id, 'block').some(x => x.id === f.id) && !this.fields.some(x => x.id === f.id));
            if (!fields.length) continue;
            this.pay(turns * each); this.fields.push(...fields); ids.push(...fields.map(f => ({id: f.id, scope: id}))); this.laid++; this.felt.add(id);
        }
        return ids;
    }
    /** A wait or a round with nothing in it that could ever move. */
    hopeless(steps) {
        const flat = l => l.flatMap(s => s.then ? flat(s.then) : [s]), all = flat(steps), takes = all.filter(s => s.do === 'take'); if (!takes.length) return null;
        const open = (w, stuff, taking) => atOf(w) === 'them' || this.find(w, this.ctx.bind, true).some(id => this.can(stuff, id, taking));
        const dead = takes.map(t => { const puts = all.filter(s => s.do === 'put' && (!s.what || s.what === t.what)); return !open(t.from, t.what, true) ? {stuff: t.what, where: t.from} : this.laws.stuffs[t.what].falls === 'back' && !puts.some(p => open(p.into, t.what, false)) ? {stuff: t.what, where: puts[0]?.into ?? t.from, into: true} : null; });
        return all.some(s => ['bar', 'tug', 'loosen'].includes(s.do)) || dead.some(d => !d) ? null : dead[0];
    }
    /** Tie one. Knots are counted by the first of them, so a wait inside a wait takes its place from the start. */
    lay(step) {
        const never = this.hopeless(step.then); if (never) return this.note('never', {id: this.find(never.where, this.ctx.bind, true)[0], stuff: never.stuff, into: !!never.into});
        const feed = Math.min(this.ctx.purse.left, (step.feed ?? this.laws.feed) * 100), base = this.ctx.bind.it && this.eyes.holder(this.ctx.bind.it) ? this.ctx.bind.it : this.place;
        if (feed < 100) return this.note('breath', {});
        const root = this.ctx.root, knots = knotsOf([step]);
        if (root ? (this.st(base).standing ?? []).filter(r => r.root === root.id && r.id !== root.id).length + knots > root.knots - 1 : (this.ctx.standing ?? 0) + knots > this.laws.standing) return this.note('many', {});
        const time = this.minuteOf(step.cue);
        if (step.do === 'until' && time && step.then.every(s => s.do === 'bar')) { // a bar needs no minding, so it takes only the breath it uses
            const purse = this.ctx.purse, keep = purse.left - feed; purse.left = feed;
            for (const s of step.then) this.bar(s, time);
            purse.left += keep; return;
        }
        const rowId = `k${this.clock}.${this.st(base).standing?.length ?? 0}.${this.laid}`;
        const row = {id: rowId, root: root?.id ?? rowId, knots: root ? root.knots : knots, place: this.place, do: step.do, by: this.ctx.by, cue: step.cue, ...(step.each ? {each: true} : {}),
            then: step.then, bind: {...this.ctx.bind}, willing: [...(this.ctx.willing ?? [])], skill: this.ctx.skill ?? 0, left: feed, laid: this.clock, armed: true, fields: []};
        for (const id of row.willing) if (id !== this.ctx.by && this.eyes.holder(id)) { const v = this.write(id), yes = {...v.yes}; yes[this.ctx.by] = Math.max(Number.isSafeInteger(yes[this.ctx.by]) ? yes[this.ctx.by] : 0, this.clock + DAY); v.yes = yes; } // a yes is good for a day
        this.pay(feed); this.laid++; if (!root) this.ctx.standing = (this.ctx.standing ?? 0) + knots;
        if (step.do === 'when') row.due = time;
        else {
            if (step.cue.is && this.fits(step.cue, row.bind)) { this.ctx.purse.left += feed; this.spent -= feed; this.laid--; if (!root) this.ctx.standing -= knots; return this.note('already', {is: step.cue.is}); }
            row.end = time; row.due = this.clock;
        }
        // A sound caught as it comes is a sound nobody else hears.
        const hush = list => list.flatMap(s => s.do === 'take' && s.what === 'sound' ? this.find(s.from, row.bind, true) : s.then ? [] : []);
        for (const id of new Set(hush(step.then))) { const f = {id: `hush.${id}.${row.id}`, scope: id, kind: 'block', params: {verb: 'add', object: 'noise'}, source: row.by, ...(row.end ? {until: row.end} : {})}; this.fields.push(f); row.fields.push({id: f.id, scope: id}); }
        this.write(base).standing = [...(this.st(base).standing ?? []), row]; this.felt.add(base);
        if (step.do === 'until') { this.go(row, {bars: true}); row.due = this.clock + this.laws.beat; if (row.left <= 0) this.close(base, row, 'spent'); }
    }
    /** Has this person said yes, and not taken it back? Asked again every time a tied spell goes off. */
    agreed(id, by) { return this.st(id).yes?.[by] > this.clock; }
    /** One go of a lasting spell, paid from the breath left in it. */
    go(row, {them, loose, bars = false} = {}) {
        const outer = {ctx: this.ctx, hand: this.hand, fallen: this.fallen, loose: this.loose, spent: this.spent}, purse = {left: row.left}, before = this.moved;
        this.ctx = {by: row.by, bind: {...row.bind, ...(them ? {them} : {})}, skill: row.skill, willing: row.willing.filter(id => this.agreed(id, row.by)), purse, root: {id: row.root ?? row.id, knots: row.knots ?? 1}, at: row.bind.it};
        this.hand = new Map(); this.fallen = []; this.loose = loose ?? null;
        for (const s of row.then) {
            if (s.do === 'bar') { if (row.do === 'when' || bars) row.fields.push(...this.bar(s, row.do === 'until' ? row.end ?? this.clock + 40 * HOUR : null)); } else this.step(s);
        }
        this.finish(); row.left = purse.left;
        Object.assign(this, outer);
        return this.moved > before;
    }
    close(id, row, why) {
        const v = this.write(id); v.standing = (v.standing ?? []).filter(x => x.id !== row.id); if (!v.standing.length) delete v.standing;
        const keep = row.do === 'when' && why === 'done'; // what a wait set going outlives the wait
        for (const f of row.fields) if (!keep || f.id.startsWith('hush.')) { if (this.fields.some(x => x.id === f.id)) this.fields = this.fields.filter(x => x.id !== f.id); else if (this.eyes.lawFields(f.scope, 'block').some(x => x.id === f.id)) this.gone.push(f.id); }
        this.out.push({op: 'publish', kind: ENDED, place: this.place, by: row.by, detail: {holder: id, why, id: row.id}});
    }
    fire(id, row, more = {}) {
        this.out.push({op: 'publish', kind: STIRRED, place: this.place, by: row.by, detail: {holder: id, id: row.id, ...(more.them ? {them: more.them} : {})}});
        if (!row.each) this.close(id, row, 'done');
        this.go(row, more);
        if (row.each && row.left < 100) this.close(id, row, 'spent');
    }
    /** Let go of the knots that came undone: what they were holding goes with them. */
    lapse(id) {
        const mine = this.undone.filter(u => u.id === id); this.undone = this.undone.filter(u => u.id !== id);
        for (const {row, why} of mine) this.close(id, row, why);
        return mine.length > 0;
    }
    /** Time has come to a holder with lasting spells on it. Returns true when anything changed. */
    tend(id) {
        const rows = this.st(id).standing ?? []; let any = this.lapse(id);
        for (const row of rows) {
            const c = row.cue;
            if (row.do === 'until') {
                if (row.end != null && this.clock >= row.end || row.end == null && c.is && this.fits(c, row.bind)) { this.close(id, row, 'done'); any = true; continue; }
                if (this.clock < row.due) continue;
                const moved = this.go(row); row.due = this.clock + this.laws.beat * (moved ? 1 : 3); this.write(id); any = true;
                if (row.left < 10) this.close(id, row, 'spent');
            } else if (row.due != null) {
                if (this.clock < row.due) continue;
                this.write(id); any = true; row.due = c.hours ? this.clock + c.hours * HOUR : c.days ? this.clock + c.days * DAY : this.clock + DAY; this.fire(id, row);
            } else if (c.is) {
                const now = this.fits(c, row.bind);
                if (now && row.armed) { this.write(id); any = true; row.armed = false; this.fire(id, row); }
                else if (!now && !row.armed) { this.write(id); any = true; row.armed = true; }
            }
        }
        return any;
    }
    /** Something happened in the place: {type: 'touched' | 'comes' | 'noise', holder, by, sound}. */
    stir(id, e) {
        const rows = this.st(id).standing ?? []; let any = this.lapse(id);
        for (const row of rows) {
            if (row.at === this.clock) continue; // once a minute is as fast as any spell answers
            const hears = e.sound && row.do === 'until' && row.then.some(s => s.do === 'take' && s.what === 'sound'), mine = e.holder === id || this.isPlace(id);
            if (row.do === 'when' && row.cue === e.type && (e.type === 'comes' ? e.by !== row.by : mine)) { this.write(id); any = true; row.at = this.clock; this.fire(id, row, {them: e.by, loose: e.sound && {id: e.holder, sound: e.sound}}); }
            else if (hears) { this.write(id); any = true; row.at = this.clock; this.go(row, {loose: {id: e.holder, sound: e.sound}}); }
        }
        return any;
    }
    loosen(step) {
        for (const id of this.find(step.on)) {
            let found = false;
            for (const row of this.st(id).standing ?? []) {
                found = true; const price = row.by === this.ctx.by ? 0 : Math.ceil(row.left * this.skill.cost / 100);
                if (price > this.ctx.purse.left) { this.pay(this.ctx.purse.left); this.note('knot', {id}); continue; }
                this.pay(price); this.close(id, row, 'loosened'); this.laid++;
            }
            for (const f of this.eyes.lawFields(id, 'block')) if (f.id.startsWith('bar.') && f.scope === id && !this.gone.includes(f.id)) {
                found = true; const price = f.source === this.ctx.by ? 0 : Math.ceil((f.until - this.clock) / HOUR / this.laws.bar.hours * 50 * this.skill.cost / 100);
                if (price > this.ctx.purse.left) { this.pay(this.ctx.purse.left); this.note('knot', {id}); continue; }
                this.pay(price); this.gone.push(f.id); this.laid++; this.felt.add(id);
            }
            if (!found) this.note('unknotted', {id});
        }
    }
    step(s) {
        if (s.do === 'take') this.take(s); else if (s.do === 'put') this.put(s); else if (s.do === 'bar') this.bar(s);
        else if (s.do === 'tug') { this.tugs++; this.out.push({op: 'publish', kind: TUG, place: this.place, by: this.ctx.by, detail: {to: this.ctx.by, holder: this.ctx.bind.it ?? null}}); }
        else if (s.do === 'loosen') this.loosen(s); else this.lay(s);
    }
    run(steps) { for (const s of steps) this.step(s); this.finish(); return this; }

    /** Everything that changed, as engine ops. Matter answers the `effect.*` rows in the same minute. */
    ops(pack = false) {
        const ops = [], tell = [];
        for (const {id, name, n} of this.sums.values()) if (n) {
            if (!this.eyes.has(id, name)) ops.push({op: 'carry', holder: id, quantity: name});
            ops.push({op: 'add', holder: id, quantity: name, amount: n, source: `spell:${this.ctx.by}`});
            tell.push({op: 'publish', kind: `effect.${n > 0 ? 'add' : 'remove'}`, place: this.eyes.placeOf(id), by: this.ctx.by, detail: {target: id, object: name, amount: n}});
        }
        for (const [id, s] of this.states) if (s.dirty) ops.push({op: 'state', holder: id, value: Object.keys(s.value).length ? s.value : null, ...(pack ? {} : {pack: SPELLS})});
        for (const id of this.gone) ops.push({op: 'law_remove', id});
        for (const field of this.fields) ops.push({op: 'law_add', field});
        return [...ops, ...tell, ...this.out];
    }
}
