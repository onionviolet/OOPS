// Chapter timeline layout for the reader dossier (pure: no DOM, testable in node). The book runs left to right by chapter; lanes hold threads
// (bars from opening to last step), fights, clues and payoffs, abilities at first sighting, and world layers by scale. Edges join a payoff to
// its linked set-up and a fight to the ability that decided it. Nodes new since the previous dossier snapshot carry `fresh`.
// Rendered with the shared boxCanvas (canvas.mjs), so pan, zoom, fit, key and inspector match the rest of the Atlas.

export const LANES = Object.freeze([
    {id: 'threads', label: 'Plot threads'}, {id: 'fights', label: 'Fights'}, {id: 'clues', label: 'Clues and payoffs'},
    {id: 'abilities', label: 'Abilities (first seen)'}, {id: 'layers', label: 'World layers'},
]);
const STACK = 4, BUCKET = 10;
// Story rows are sentences; a box shows two short lines and the inspector shows the whole row.
const CLIP = 26;
export const clip = text => { const t = String(text).replace(/\s+/g, ' ').trim(); return t.length <= CLIP ? t : t.slice(0, t.lastIndexOf(' ', CLIP - 1) > 18 ? t.lastIndexOf(' ', CLIP - 1) : CLIP - 1) + '…'; };
const PX = 30, W = 132, H = 40, GAP = 8, LANE_GAP = 46, LEFT = 150, MAX_ABILITIES = 60, MAX_LAYERS = 160, MAX_CLUES = 160;

/** Chapter number of a locator (`zh b2 第75章 p4`, `en b1 c12 p3`); null when absent. */
export function chapterOf(loc) {
    const m = /第(\d+)章/.exec(loc || '') || /\bc(\d+)\b/.exec(loc || '') || /\bpdf(\d+)\b/.exec(loc || '');
    return m ? Number(m[1]) : null;
}

/** {nodes, edges, captions, chapters}: positions in canvas units. `fresh` is a Set of node ids new since the last snapshot. */
export function timelineGraph(d, {fresh = new Set()} = {}) {
    const items = {
        threads: (d.threads || []).map(t => ({id: 't:' + t.id, label: t.what, from: chapterOf(t.opened), to: chapterOf(t.closed || t.last),
            subtitle: t.closed ? 'closed' : 'open', ref: {kind: 'threads', key: t.id}})),
        fights: (d.fights || []).map((f, i) => ({id: 'f:' + (f.id || i), label: f.decider || f.id, from: chapterOf(f.locator),
            subtitle: f.setupAcrossBook, ref: {kind: 'fights', key: f.id}, group: f.setupAcrossBook === 'not-shown' ? 'fight-unset' : 'fight'})),
        clues: [...(d.clues || []).slice(0, MAX_CLUES).map((c, i) => ({id: 'c:' + i, label: c.what, from: chapterOf(c.locator), subtitle: c.kind, ref: {kind: 'clues', key: i}, loc: c.locator, what: c.what})),
            ...(d.ledger || []).map((l, i) => ({id: 'p:' + i, label: l.payoff, from: chapterOf(l.payoffAt), subtitle: 'payoff', ref: {kind: 'ledger', key: i}, group: 'payoff'}))],
        abilities: [...(d.abilities || [])].sort((a, b) => b.mentions - a.mentions).slice(0, MAX_ABILITIES)
            .map(a => ({id: 'a:' + a.id, label: a.name, from: chapterOf(a.firstSeen), subtitle: `${a.mentions} sightings`, ref: {kind: 'abilities', key: a.id}, ids: a.ids || [a.id]})),
        layers: (d.layers || []).slice(0, MAX_LAYERS).map((l, i) => ({id: 'l:' + i, label: l.what, from: chapterOf(l.locator), subtitle: l.scale || l.gloss, ref: {kind: 'layers', key: i}})),
    };
    const all = Object.values(items).flat().flatMap(n => [n.from, n.to]).filter(Number.isFinite);
    const first = all.length ? Math.min(...all) : 1, last = all.length ? Math.max(...all) : 1;
    const xOf = ch => LEFT + (ch - first) * PX;
    const nodes = [], captions = [];
    // Shared canvas captions are centred on x (canvas.css), so shift a lane title right by half its width to start at the lane edge.
    const laneTitle = (label, y) => ({label, x: LEFT - W / 2 + 6 + label.length * 4.6, y});
    let y = 70;
    for (const lane of LANES) {
        const dated = items[lane.id].filter(n => Number.isFinite(n.from));
        if (!dated.length) {
            // An empty lane is one caption line, not a band of blank space.
            captions.push(laneTitle(`${lane.label}: none yet${['threads', 'fights', 'clues'].includes(lane.id) ? ' (needs the schema 1.7 story pass)' : ''}`, y));
            y += 28;
            continue;
        }
        y += 20; // room for this lane's title above its first row
        // At most STACK items per ten-chapter span; the rest fold into one "+N more" box listing them, so early chapters do not tower.
        const buckets = new Map();
        for (const n of dated) { const b = Math.floor(n.from / BUCKET); buckets.set(b, [...(buckets.get(b) || []), n]); }
        const placed = [...buckets.values()].flatMap(group => group.length <= STACK ? group : [...group.slice(0, STACK - 1),
            {id: `more:${lane.id}:${group[0].from}`, label: `+${group.length - STACK + 1} more`, from: group[STACK - 1].from, subtitle: `ch ${group[STACK - 1].from} to ${Math.max(...group.map(g => g.from))}`,
                ref: {kind: 'more', key: lane.id, names: group.slice(STACK - 1).map(g => g.label)}, group: 'more'}]).sort((a, b) => a.from - b.from);
        const rows = [];
        for (const n of placed) {
            const left = xOf(n.from), w = n.to && n.to > n.from ? Math.max(W, (n.to - n.from) * PX) : W;
            let row = rows.findIndex(end => end + GAP <= left);
            if (row < 0) { rows.push(0); row = rows.length - 1; }
            rows[row] = left + w;
            nodes.push({id: n.id, label: clip(n.label || '(unnamed)'), subtitle: (fresh.has(n.id) ? 'new · ' : '') + (n.subtitle || ''), x: left + w / 2, y: y + row * (H + GAP) + H / 2,
                w, h: H, group: fresh.has(n.id) ? 'fresh' : n.group || lane.id, lane: lane.id, ref: n.ref});
        }
        captions.push(laneTitle(`${lane.label} (${dated.length})`, y - 16));
        y += Math.max(1, rows.length) * (H + GAP) + LANE_GAP;
    }
    // Chapter ruler every ten chapters along the top.
    for (let ch = Math.ceil(first / 10) * 10; ch <= last; ch += 10) captions.push({label: `ch ${ch}`, x: xOf(ch), y: 14});
    const ids = new Set(nodes.map(n => n.id)), edges = [];
    (d.ledger || []).forEach((l, i) => {
        const setup = items.clues.find(c => c.loc === l.setupAt && c.what === l.setup);
        if (setup && ids.has(setup.id) && ids.has('p:' + i)) edges.push({from: setup.id, to: 'p:' + i, kind: 'related'});
    });
    (d.fights || []).forEach((f, i) => {
        for (const r of f.refs || []) {
            const a = items.abilities.find(x => x.ids.includes(r.id));
            if (a && ids.has(a.id)) edges.push({from: a.id, to: 'f:' + (f.id || i), kind: 'route'});
        }
    });
    return {nodes, edges, captions, chapters: [first, last]};
}
