// What a group can be about and what it can do, as data. WANTS says what people were already doing together that could
// be given a name. CUSTOMS says what each thing a group does means to one person, in the terms a mind weighs (`worth`):
// goods, wrong, stand, hurt, tired, owe, dream, and who it is done to. No row says what a group is: a watch that starts
// to collect coin has gained one custom, and whether its members will stand for that is up to them.
export const DAY = 1440;
export const FOOD = Object.freeze(['bread', 'flour', 'grain']);
export const SHORT = 22;                       // tenths of a day of food: below this a person is short

/** Tenths of a day a house can eat for. */
export const foodDays = (H, amt) => !H.mouths ? 999 : Math.floor((10 * amt('bread') + (H.oven ? Math.floor(10 * amt('flour') / H.loaf) + Math.floor(4 * amt('grain') / H.loaf) : 0)) / H.mouths);

// `span` days of shared acts are looked at together; `acts` of them among `heads` people is a habit worth a name.
export const WANTS = Object.freeze({
    food: {span: 15, acts: 4, heads: 3, first: 'pot'},
    safety: {span: 12, acts: 2, heads: 3, first: 'watch'},
    taking: {span: 10, acts: 1, heads: 2, first: 'take'},
    redress: {span: 14, acts: 3, heads: 3, first: 'shun'},
    luck: {span: 60, acts: 2, heads: 3, first: 'omen'},
});

// What they had mostly been doing decides what they go on to do: this is where two groups about bread part ways.
export const HABITS = Object.freeze({gave: 'pot', fed: 'pot', lent: 'tab', helped: 'turns', pooled: 'oven'});
/** Work counts as a habit of theirs only when it goes round: three people working for one is wages. */
export const goesRound = rows => { const h = rows.filter(r => r.k === 'helped'); return new Set(h.map(r => r.to)).size >= 2 && new Set(h.map(r => r.by)).size >= 2 && h.some(r => h.some(q => q.by === r.to)); };
export const mostly = rows => { const n = {}; rows.forEach((r, i) => { n[r.k] = (n[r.k] ?? 0) + 100 + i; }); return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1))[0]; };

const near0 = n => n < 0 ? Math.ceil(n) : Math.floor(n);
/** Each row adds what one custom means to person `p` of group `g`. `G` answers what they can see: `short(p)`, `amt`, `S`. */
export const CUSTOMS = Object.freeze({
    pot(G, g, p, fx, others) {
        const low = others.filter(x => G.short(x));
        if (G.short(p)) { fx.goods.bread = (fx.goods.bread ?? 0) + Math.max(1, Math.min(2, G.boxed(g, 'bread') + others.length - low.length)); if (!(g.stakes[p]?.put)) fx.owe += 5; } else {
            const what = G.spare(p); if (what) fx.goods[what[0]] = (fx.goods[what[0]] ?? 0) - what[1];
            for (const x of low.slice(0, 3)) fx.to[x] = (fx.to[x] ?? 0) + 8;
            fx.stand += low.length ? 4 : 0; if (!what) fx.dream += 4;              // no loaf to spare, and it may be them next week
        }
    },
    tab(G, g, p, fx, others, c) {
        const owe = c.owed?.[p] ?? 0, due = c.lent?.[p] ?? 0, low = others.filter(x => G.short(x));
        if (G.short(p)) { fx.goods.bread = (fx.goods.bread ?? 0) + (owe < 6 && others.some(x => G.days(x) >= 35) ? 2 : 0); fx.owe += 4 + owe; }
        else if (low.length && G.days(p) >= 35) { fx.goods.bread = (fx.goods.bread ?? 0) - 1; for (const x of low.slice(0, 2)) fx.to[x] = (fx.to[x] ?? 0) + 7; fx.dream += 3; }
        if (owe) fx.stand += 6; if (due) fx.dream += Math.min(9, 3 * due);           // nobody walks away from a page that says they are owed
    },
    dun(G, g, p, fx, others) { const t = g.customs.find(c => c.k === 'tab'); if (t?.owed?.[p]) { fx.tired += 6; fx.stand -= 4; } else if (t?.lent?.[p]) { fx.dream += 6; fx.stand -= 2; } },
    turns(G, g, p, fx, others, c) {
        const had = c.had?.some(h => G.home(h) === G.home(p)); fx.tired += 3; fx.dream += had ? 1 : 8; if (c.host && c.host !== p) fx.to[c.host] = (fx.to[c.host] ?? 0) + 6; fx.stand += had ? 4 : 0;      // a man who has had his day and goes home is noticed
    },
    oven(G, g, p, fx, others, c) {
        const H = G.S.houses[G.home(p)], hosts = c.host ? c.host === p : H.oven && !others.some(x => G.S.houses[G.home(x)].oven && G.days(x) > G.days(p));
        if (hosts) { fx.tired += 3; fx.goods.flour = (fx.goods.flour ?? 0) + H.loaf; for (const x of others.filter(x => G.days(x) < 45).slice(0, 3)) fx.to[x] = (fx.to[x] ?? 0) + 5; fx.pride += 5; }
        else if (G.days(p) < 45) { const raw = G.has(G.home(p), 'flour') >= H.loaf ? ['flour', H.loaf] : G.has(G.home(p), 'grain') >= 2 * H.loaf ? ['grain', 2 * H.loaf] : ['coin', 26]; fx.goods.bread = (fx.goods.bread ?? 0) + 2; fx.goods[raw[0]] = (fx.goods[raw[0]] ?? 0) - 2 * raw[1]; }
    },
    claim(G, g, p, fx, others, c) { if (c.for === p || G.home(c.for) === G.home(p)) fx.goods[c.good] = (fx.goods[c.good] ?? 0) + c.n; else fx.to[c.for] = (fx.to[c.for] ?? 0) + 9; fx.stand += 6; fx.hurt += 4; fx.tired += Math.max(0, (c.no ?? 0) - 1) * 2; },
    bargain(G, g, p, fx, others, c) { fx.goods.coin = (fx.goods.coin ?? 0) + 4 * (c.was - c.to_); fx.to[c.x] = (fx.to[c.x] ?? 0) - 6; fx.stand -= 1; fx.dream += Math.max(0, 5 - 2 * (c.no ?? 0)); fx.tired += c.no ?? 0; },
    supper(G, g, p, fx, others, c) {
        for (const x of others) fx.to[x] = (fx.to[x] ?? 0) + 3;
        fx.dream += Math.max(0, 5 - Math.floor((c.times ?? 0) / 3));      // the same four faces over the same loaf, week after week
    },
    watch(G, g, p, fx) {
        const fear = G.fears(), mine = fear.filter(f => f.h === G.home(p)).length;
        fx.tired += 2; fx.hurt += 4;
        fx.dream += mine ? 9 + 3 * Math.min(2, mine) : fear.length ? 3 : 0;
        for (const h of new Set(fear.map(f => f.h))) if (h && h !== G.home(p)) { const x = G.S.houses[h].members[0]; fx.to[x] = (fx.to[x] ?? 0) + 6; }
        fx.stand += fear.length ? 6 : 1;
    },
    levy(G, g, p, fx, others, c) {
        const pays = p => c.from_.includes(G.home(p)), sit = 1 + others.filter(x => !pays(x)).length;
        if (!pays(p)) fx.goods.coin = (fx.goods.coin ?? 0) + near0(c.n * (c.round ? c.paid.length : c.from_.length) / sit); fx.wrong += 2; fx.stand -= 1;
        for (const h of c.from_) { if (h === G.home(p)) { fx.goods.coin = (fx.goods.coin ?? 0) - c.n; continue; } const x = G.S.houses[h].members[0]; fx.to[x] = (fx.to[x] ?? 0) - 3; }
    },
    lean(G, g, p, fx, others, c) {
        fx.wrong += 34; fx.stand -= 8; fx.hurt += 4; fx.goods.coin = (fx.goods.coin ?? 0) + near0(c.n / (others.length + 1));
        for (const h of c.on) { if (h === G.home(p)) { fx.hurt += 30; continue; } const x = G.S.houses[h].members[0]; fx.to[x] = (fx.to[x] ?? 0) - 9; }
    },
    take(G, g, p, fx) { fx.goods.bread = (fx.goods.bread ?? 0) + 4; fx.wrong += 62; fx.stand -= 9; fx.hurt += 14; fx.mins += 120; },
    shun(G, g, p, fx, others, c) { fx.to[c.x] = (fx.to[c.x] ?? 0) - 14; fx.stand += 1; if (c.times > 6) fx.tired += c.times - 6; },
    omen(G, g, p, fx, others, c) {
        fx.dream += Math.max(-12, Math.min(12, (G.short(p) || p === c.sign?.by ? 4 : 1) * c.hits - 6 * c.miss)) - Math.floor(Math.max(0, G.now - c.last) / (9 * DAY)) * 3;
        if (G.troubled() && !G.short(p) && G.spare(p)) fx.goods.bread = (fx.goods.bread ?? 0) - 1;
    },
    teach(G, g, p, fx, others, c) { if (c.by === p) fx.pride += 5; else if (c.to === p) fx.dream += 5; },
    rule() {},
});

/** Everything the group's doings mean to one person, summed: what they are asked to weigh when they are asked to stay. */
export function stakeOf(G, g, p, customs = g.customs, more = []) {
    const fx = {goods: {}, to: {}, dream: 0, stand: 0, tired: 0, mins: G.home(p) && G.S.houses[G.home(p)].at === g.meet?.place ? 0 : 60, wrong: 0, hurt: 0, owe: 0, pride: 0};
    const others = Object.keys(g.stakes).concat(more).filter(x => x !== p && G.home(x) !== G.home(p));
    for (const c of customs) CUSTOMS[c.k](G, g, p, fx, others, c);
    if (g.lead && g.lead !== p && g.stakes[g.lead]) fx.to[g.lead] = (fx.to[g.lead] ?? 0) + 3;
    if (g.shame?.by === p) fx.stand -= 10;
    return fx;
}
