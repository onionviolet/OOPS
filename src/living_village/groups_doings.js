// What the other kinds of group do at a meeting. Each grew out of one habit and works by its own rule: people who lent keep
// a page, people who worked for each other take turns, people who shared an oven bring flour to it, people who were robbed by
// somebody they know go and ask for it back, and people who all watched one price go up ask for it down.
const uniq = xs => [...new Set(xs)], low = (a, b) => a < b ? -1 : 1;

// Already on the way there, or standing at a door that has not been answered.
const waits = (G, g, k) => G.S.jobs.some(j => j.g === g.id && j.what === k) || G.S.door.some(w => w.g === g.id && w.kind === k);

export const DOINGS = Object.freeze({
    /** The page: a loaf goes straight from one house to another and is written down. Nothing stands in a box. */
    tab(G, g, c, inn) {
        c.owed ??= {}; c.lent ??= {}; c.times++; const who = inn.filter(p => G.npc(p)), back = [], out = [];
        for (const p of who) if (c.owed[p] > 0 && G.days(p) >= 30) for (const y of Object.keys(c.lent).filter(y => c.lent[y] > 0 && y !== p && g.stakes[y])) {
            const n = G.move(`h.${G.home(p)}`, `h.${G.home(y)}`, 'bread', Math.min(c.owed[p], c.lent[y], Math.max(0, G.has(G.home(p), 'bread') - G.S.houses[G.home(p)].mouths)), 'off the page'); if (!n) continue;
            c.owed[p] -= n; c.lent[y] -= n; back.push([p, y, n]); G.deed(g, {k: 'repaid', by: p, to: y, g: 'bread', n}); break;
        }
        for (const p of who.filter(p => G.short(p)).sort((a, b) => G.days(a) - G.days(b) || low(a, b))) {
            const y = who.filter(y => y !== p && G.home(y) !== G.home(p) && G.days(y) >= 35 && G.has(G.home(y), 'bread') > G.S.houses[G.home(y)].mouths).sort((a, b) => G.days(b) - G.days(a) || low(a, b))[0]; if (!y || (c.owed[p] ?? 0) >= 6) continue;
            const n = G.move(`h.${G.home(y)}`, `h.${G.home(p)}`, 'bread', 2, 'on the page'); c.owed[p] = (c.owed[p] ?? 0) + n; c.lent[y] = (c.lent[y] ?? 0) + n; c.since_ ??= {}; c.since_[p] ??= G.now; out.push([y, p, n]); g.stakes[y].put += n; g.stakes[p].got += n;
            G.deed(g, {k: 'lent', by: y, to: p, g: 'bread', n});
        }
        for (const p of Object.keys(c.owed)) if (!c.owed[p]) { delete c.owed[p]; if (c.since_) delete c.since_[p]; }
        for (const y of Object.keys(c.lent)) if (!c.lent[y]) delete c.lent[y];
        if (out.length || back.length) G.log(g, 'page', !c.told ? 5 : back.length && !c.paid ? 4 : Object.values(c.owed).some(n => n >= 4) && !c.deep ? 4 : 2, {out, back, owed: {...c.owed}, first: c.told ? 0 : 1}); if (out.length || back.length) c.told = 1; if (back.length) c.paid = 1; else if (Object.values(c.owed).some(n => n >= 4)) c.deep = 1;
        c.idle = out.length || Object.keys(c.owed).length ? 0 : (c.idle ?? 0) + 1; c.dry = out.length || !who.some(p => G.short(p)) ? 0 : (c.dry ?? 0) + 1;
        if (c.idle >= 3) G.lapse(g, c, c.told ? 'clean' : 'blank'); else if (c.dry >= 4 && !Object.keys(c.owed).length) G.lapse(g, c, 'nolender');
    },
    /** What is owed on the page, worked off: a day in somebody's yard for every two loaves. */
    dun(G, g, c, inn) {
        const t = G.custom(g, 'tab'); if (!t) return G.lapse(g, c, 'clean', true);
        const p = inn.find(p => G.npc(p) && (t.owed?.[p] ?? 0) >= 2 && !G.S.jobs.some(j => j.by === p)), y = Object.keys(t.lent ?? {}).filter(y => y !== p && g.stakes[y]).sort((a, b) => t.lent[b] - t.lent[a] || low(a, b))[0]; if (!p || !y) return;
        G.duty(p, {way: 'toil', x: y, at: G.S.houses[G.home(y)].at, t: G.nextWork()}); c.sent = {p, y, at: G.now}; c.times++;
    },
    /** Your day, then mine: everybody goes to work at one place, and next time at another's. */
    turns(G, g, c, inn) {
        c.had ??= []; const who = inn.filter(p => G.npc(p)); c.times++;
        if (c.host) { const came = uniq(c.came ?? []); if (came.length) { G.log(g, 'day', c.told ? 2 : 6, {to: c.host, ps: came, first: c.told ? 0 : 1}); c.told = 1; c.none = 0; } else { c.none = (c.none ?? 0) + 1; if (c.none === 1) G.log(g, 'nobody came', 5, {to: c.host}); } }
        if (c.none >= 2) return G.lapse(g, c, 'nocame');
        const left = who.filter(p => !c.had.some(h => G.home(h) === G.home(p))); if (!left.length) { c.rounds = (c.rounds ?? 0) + 1; G.log(g, 'round', c.rounds === 1 ? 5 : c.rounds === 4 ? 3 : 2, {n: c.rounds, ps: who}); c.had = []; c.host = null; return; }
        const host = left.sort((a, b) => G.days(a) - G.days(b) || low(a, b))[0]; c.host = host; c.came = []; c.had.push(host); g.follow[c.by] = (g.follow[c.by] ?? 0) + 1;
        for (const p of who) if (G.home(p) !== G.home(host)) G.duty(p, {way: 'toil', x: host, at: G.S.houses[G.home(host)].at, t: G.nextWork()});
    },
    /** One fire: the makings, or the price of them, go in at the door and loaves come out. */
    oven(G, g, c, inn) {
        const who = inn.filter(p => G.npc(p)), hot = p => G.S.houses[G.home(p)].oven, can = p => G.has(G.home(p), 'bread') - G.S.houses[G.home(p)].mouths; c.times++;
        const host = g.stakes[c.host] && inn.includes(c.host) ? c.host : who.filter(hot).sort((a, b) => can(b) - can(a) || low(a, b))[0], took = []; if (!host) return ++c.cold >= 3 ? G.lapse(g, c, 'cold') : undefined;
        c.host = host; const H = `h.${G.home(host)}`;
        for (const p of who.filter(p => G.home(p) !== G.home(host) && G.days(p) < 45).sort((a, b) => G.days(a) - G.days(b) || low(a, b))) {
            const h = `h.${G.home(p)}`, L = G.S.houses[G.home(p)].loaf; let n = 0, with_ = null;
            for (const [g_, k] of [['flour', L], ['grain', 2 * L], ['coin', 26]]) while (n < 2 && can(host) > 0 && G.amt(h, g_) >= k + (g_ === 'coin' ? 20 : 0)) { G.move(h, H, g_, k, 'for the oven'); G.move(H, h, 'bread', 1, 'out of the oven'); n++; with_ ??= g_; }
            if (n) { took.push([p, n, with_]); g.stakes[p].got += n; g.follow[host] = (g.follow[host] ?? 0) + 1; }
        }
        c.cold = took.length || !who.some(p => p !== host && G.days(p) < 45) ? 0 : (c.cold ?? 0) + 1; c.idle = took.length ? 0 : (c.idle ?? 0) + 1;
        if (took.length) { G.log(g, 'baked', c.told ? 2 : 6, {by: host, took, first: c.told ? 0 : 1}); c.told = 1; if (!c.shop) { const s = G.people().find(p => !g.stakes[p] && G.S.houses[G.home(p)].sellsBread); if (s && c.times >= 3) { c.shop = s; G.call(g, s, 'oven'); G.sworn(s, {of: host, l: -2, t: 0, why: 'the loaves going out of the back door'}); } } }
        if (c.cold >= 3) G.lapse(g, c, 'cold'); else if (c.idle >= 4) G.lapse(g, c, 'fed');
    },
    /** They know who it was. They go and ask for it back, all of them at once, and the other one has to look at them. */
    claim(G, g, c, inn) {
        c.times++; if (c.got || c.bare || (c.no ?? 0) >= 3) { G.settled(g, c); return G.lapse(g, c, c.got ? 'back' : c.bare ? 'gone' : 'refused'); } if (waits(G, g, 'claim')) return;
        const by = inn.filter(p => G.npc(p) && p !== c.for).sort((a, b) => G.S.who[b].tr.bold - G.S.who[a].tr.bold || low(a, b))[0] ?? inn.find(p => G.npc(p)); if (!by) return; c.with = inn.filter(p => p !== by);
        G.visit(by, c.x, 'claim', {g: g.id});
    },
    /** One price, and all of them not paying it until it comes down. */
    bargain(G, g, c, inn) {
        if (c.got) return G.lapse(g, c, 'won');
        if (!c.times++) for (const p of inn) G.sworn(p, {of: c.x, l: -1, t: 0, why: 'the price'});
        if ((c.no ?? 0) >= 4) return G.lapse(g, c, 'lost'); if (waits(G, g, 'bargain')) return;
        const by = inn.filter(p => G.npc(p)).sort((a, b) => G.S.who[b].tr.thrift - G.S.who[a].tr.thrift || low(a, b))[0]; if (by) G.visit(by, c.x, 'bargain', {g: g.id});
    },
});

/** Standing at somebody's door to ask. What they stand to lose either way is put to them; the answer is theirs. */
export function askAt(G, g, j) {
    const c = G.custom(g, j.what); if (!c || c.got) return; const n = G.members(g).length, near = Object.fromEntries(G.members(g).filter(p => G.home(p) !== G.home(c.x)).map(p => [p, 3]));
    if (!G.npc(c.x)) return G.knock({kind: j.what, by: j.by, g: g.id, n: j.what === 'claim' ? c.n : c.to_, was: c.was ?? null, good: c.good, for: c.for ?? null});
    if (j.what === 'claim') G.ask(c.x, j.by, 'claim', {goods: {[c.good]: -c.n}, to: near, stand: 4}, {g: g.id}, {stand: -6 - 3 * n, hurt: 3 * n, to: {[c.for]: -3}});
    else G.ask(c.x, j.by, 'bargain', {goods: {coin: -4 * (c.was - c.to_)}, stand: 3, to: near}, {g: g.id}, {goods: {coin: -10 * n - 10 * (c.no ?? 0)}, stand: -n - 2 * (c.no ?? 0)});
}
export function answeredAt(G, g, q, r, yes) {
    const c = G.custom(g, q.what); if (!c) return;
    if (q.what === 'claim') {
        const n = yes ? G.move(`h.${G.home(c.x)}`, `h.${G.home(c.for)}`, c.good, c.n, 'given back') : 0;
        if (n) { c.got = n; G.deed(g, {k: 'amends', by: c.x, to: c.for, g: c.good, n}); G.log(g, 'given back', 8, {by: c.x, to: c.for, x: q.by, with: c.with ?? [], n, asked: c.n, good: c.good, why: r.pro}); } else { c.no = (c.no ?? 0) + 1; if (yes) c.bare = 1; G.log(g, 'not given', c.no === 1 ? 6 : c.no === 2 ? 3 : 2, {by: c.x, x: q.by, times: c.no, good: c.good, bare: yes ? 1 : 0, why: yes ? null : r.con}); }
    } else if (yes) { c.got = 1; G.sworn(c.x, {of: q.by, l: 0, t: 1, why: 'the price', price: {g: c.good, c: c.to_}}); G.log(g, 'came down', 8, {by: c.x, x: q.by, was: c.was, n: c.to_, good: c.good, times: (c.no ?? 0) + 1}); }
    else { c.no = (c.no ?? 0) + 1; G.log(g, 'held', c.no === 1 ? 6 : c.no === 2 ? 3 : 2, {by: c.x, x: q.by, n: c.was, good: c.good, times: c.no, why: r.con}); }
}
