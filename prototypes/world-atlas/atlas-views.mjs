// Source-game pages (YAIR upstream, Proto23, Arkivia), book scenes (O2), mechanic-first readiness (O3)
// and the progress overview (O1). All read the batch snapshot through /data; nothing here writes.
import {boxCanvas, element as el} from '/canvas.mjs';
import {libraryWorlds, progressRow, PROGRESS_GROUP, batchLine, worldTitle} from '/library-views.mjs';
import {SOURCE_GAMES} from '/world-entry-inventory.mjs';
import {sourceMapPlaceStatus} from '/play-status.mjs';
import {chapterLabel as readLocator, withLead} from '/reading-order.mjs';
export {readLocator};

const MAX = 72; // the canvas reads well up to about this many boxes
const people = {key: 'people', icon: 'person', label: 'People here'};
const shop = {key: 'shop', icon: 'storefront', label: 'Trader or shop'};
const act = {key: 'act', icon: 'directions_run', label: 'Activities'};
const foe = {key: 'foe', icon: 'pets', label: 'Enemies'};
const gather = {key: 'gather', icon: 'grass', label: 'Gathering'};
const craft = {key: 'craft', icon: 'construction', label: 'Crafting'};
const inside = {key: 'inside', icon: 'unfold_more', label: 'Has places inside'};
const SOURCE_MARKS = [people, shop, act, foe, gather, craft, inside];
const STATE_LABEL = {absorbed: 'Matching OOPS definition', source: 'Only in the source game', added: 'OOPS definition', region: 'Region'};

function grid(items, cols, dx = 210, dy = 96) {
    return items.map((it, i) => ({...it, x: (i % cols) * dx, y: Math.floor(i / cols) * dy}));
}
// Order boxes by a walk over their links, so neighbours sit near each other.
function walkOrder(ids, links) {
    const seen = new Set(), out = [];
    for (const start of ids) {
        if (seen.has(start)) continue;
        const queue = [start];
        seen.add(start);
        for (const id of queue) {
            out.push(id);
            for (const n of links.get(id) || []) if (ids.includes(n) && !seen.has(n)) {seen.add(n); queue.push(n);}
        }
    }
    return out;
}

export function sourceGamePage({main, controls, finder, list, button, closeCanvas, data, game, focus}) {
    main.replaceChildren();
    const src = data.sources?.[game], meta = SOURCE_GAMES[game];
    const bar = controls();
    if (!src) {bar.append(el('p', `No ${meta.label} extract in this checkout. Run node prototypes/world-atlas/build.mjs after the source is fetched.`)); return;}
    const places = [...src.places, ...(src.added || []).map(a => ({...a, state: 'added', routes: [], people: [], shops: [], activities: [], enemies: [], gather: [], craft: []}))];
    const group = (id, label) => ({id, label, state: 'region', routes: [], people: [], shops: [], activities: [], enemies: [], gather: [], craft: []});
    for (const r of src.regions || []) if (r?.id && !places.some(p => p.id === r.id)) places.push(group(r.id, r.label || r.id));
    // Sub-screens with no place of their own (difficulty pickers, dialogue pages) go in one box instead of the top level.
    const internal = places.filter(p => p.kind === 'internal' && !p.parent);
    if (internal.length) {places.push(group('group:internal', 'Internal screens')); for (const p of internal) p.parent = 'group:internal';}
    const byId = new Map(places.map(p => [p.id, p]));
    const kids = Map.groupBy(places.filter(p => p.parent && byId.has(p.parent)), p => p.parent);
    const top = id => {let p = byId.get(id), guard = 0; while (p?.parent && byId.has(p.parent) && p.parent !== focus && guard++ < 20) p = byId.get(p.parent); return p?.id;};
    const shown = (focus ? kids.get(focus) || [] : places.filter(p => !p.parent || !byId.has(p.parent)));
    const counts = Object.groupBy(src.places, p => p.state);
    bar.append(el('small', `${src.places.length} places in the source · ${counts.absorbed?.length || 0} matching OOPS definitions · ${counts.source?.length || 0} only in the source` +
        (src.added?.length ? ` · ${src.added.length} added by OOPS on the Village walk` : '') + (src.gameOnly?.length ? ` · ${src.gameOnly.length} OOPS reference places with no source match` : '')));
    bar.append(el('small', 'Borders: green, matching OOPS definition · dashed blue, only in the source · violet, OOPS definition · gold, a region or group'));
    const open = id => sourceGamePage({main, controls, finder, list, button, closeCanvas, data, game, focus: id});
    if (focus) bar.append(button('Up one level', () => open(byId.get(focus)?.parent)));
    finder(bar, places, p => open(p.parent && byId.has(p.parent) ? p.parent : undefined));
    const ids = shown.map(p => p.id), set = new Set(ids);
    const links = new Map();
    const edgeKeys = new Set(), edges = [];
    for (const p of places) for (const r of p.routes || []) {
        const a = set.has(p.id) ? p.id : top(p.id), b = set.has(r.to) ? r.to : top(r.to);
        if (!a || !b || a === b || !set.has(a) || !set.has(b)) continue;
        (links.get(a) || links.set(a, []).get(a)).push(b);
        (links.get(b) || links.set(b, []).get(b)).push(a);
        const k = a + '>' + b;
        if (edgeKeys.has(k)) continue;
        edgeKeys.add(k);
        const back = edgeKeys.has(b + '>' + a);
        if (back) {const e = edges.find(x => x.from === b && x.to === a); if (e) e.both = true; continue;}
        edges.push({from: a, to: b});
    }
    const order = walkOrder(ids, links).slice(0, MAX);
    const nodes = grid(order.map(id => {
        const p = byId.get(id);
        const marks = [p.people?.length && people, p.shops?.length && shop, p.activities?.length && act, p.enemies?.length && foe, p.gather?.length && gather, p.craft?.length && craft, kids.has(id) && inside].filter(Boolean);
        return {id, label: p.label + (kids.has(id) ? ' · ' + kids.get(id).length : ''), w: 180, h: 54, group: p.state || 'source', marks};
    }), Math.ceil(Math.sqrt(order.length * 1.6)));
    const keep = new Set(order);
    const board = boxCanvas({parent: main, title: (focus ? byId.get(focus)?.label + ' · ' : '') + meta.label, nodes, kind: 'source',
        edges: edges.filter(e => keep.has(e.from) && keep.has(e.to)), marks: [...SOURCE_MARKS, {key: 'selected', label: 'Selected'}],
        captions: ids.length > MAX ? [{label: `${ids.length - MAX} more · search to reach them`, x: 0, y: -40}] : [], close: closeCanvas,
        select(id, side) {
            const p = byId.get(id);
            side.append(el('small', [p.kind, STATE_LABEL[p.state]].filter(Boolean).join(' · ')), el('h2', p.label));
            if(p.state!=='region'){
                const evidence=sourceMapPlaceStatus(p.state);
                side.append(el('p',evidence.playStatus+(evidence.playGap?' · '+evidence.playGap:'')));
            }
            const facts = [`Source id: ${p.id}`, p.gameId ? `OOPS location: ${p.gameId}` : null, p.sourceLine ? `Source line: ${p.sourceLine}` : null,
                p.unlocked === false ? 'Locked at the start' : null].filter(Boolean);
            side.append(list(facts));
            if (kids.has(id)) side.append(button(`Open inside · ${kids.get(id).length} places`, () => open(id)));
            for (const [label, values] of [['People', p.people], ['Traders and shops', p.shops], ['Activities', p.activities], ['Enemies', p.enemies], ['Gathering', p.gather], ['Crafting', p.craft]]) {
                if (!values?.length) continue;
                const d = el('details'); d.open = values.length <= 8;
                d.append(el('summary', label + ' · ' + values.length), list(values.slice(0, 40)));
                side.append(d);
            }
            const out = (p.routes || []).filter(r => byId.has(r.to));
            if (out.length) {
                const d = el('details'); d.open = true;
                d.append(el('summary', 'Ways out · ' + out.length));
                for (const r of out.slice(0, 30)) {
                    const t = byId.get(r.to);
                    d.append(button(t.label + (r.minutes ? ' · ' + r.minutes + ' min' : r.distance ? ' · distance ' + r.distance : r.label ? ' · ' + r.label : ''), () => {
                        const parent = t.parent && byId.has(t.parent) ? t.parent : undefined;
                        if (parent === focus) board.select(t.id, true); else open(parent);
                    }));
                }
                side.append(d);
            }
        }});
    if (src.notes?.length) {
        const d = el('details', null, 'atlas-notes'); d.append(el('summary', 'Extractor notes · ' + src.notes.length), list(src.notes.slice(0, 20)));
        main.append(d);
    }
    if (src.gameOnly?.length) {
        const d = el('details', null, 'atlas-notes'); d.append(el('summary', 'OOPS places with no source match · ' + src.gameOnly.length), list(src.gameOnly.map(g => g.label + ' · ' + g.id)));
        main.append(d);
    }
}

// O2: the scenes the game's own cast notes place in the world: story moments, dated visits, schedules, things at home.
const SCENE_KIND = {beat: 'Story moments', anchor: 'Dated visits', schedule: 'Daily schedule', household: 'Things to do at home'};
const castRow = (s, who) => {
    const own = s.kind === 'household' ? sentence((s.id || '').split('.').filter(w => !/^(?:household|cast-[0-9a-f]+|lotm|mol|cast)$/.test(w)).join(' ').replace(/[-_]/g, ' ')) : null;
    const li = el('li'), at = readLocator(s.locator);
    li.append(own || [who?.get(s.actor), s.day != null ? 'day ' + s.day : null].filter(Boolean).join(', ').replace(/^d/, 'D') || SCENE_KIND[s.kind], el('small', [own && s.day != null ? 'Day ' + s.day : null, s.locator].filter(Boolean).join(' · ') || at || ''));
    return li;
};
export function sceneList(p, list, who) {
    const wrap = el('div', null, 'cast-scenes');
    for (const [kind, rows] of Map.groupBy(p.scenes, s => s.kind)) {
        const section = el('section'), ul = el('ul'); section.append(el('h3', SCENE_KIND[kind] || kind), ul);
        let shown = 0; const add = n => {for (const s of rows.slice(shown, shown + n)) ul.append(castRow(s, who)); shown = Math.min(rows.length, shown + n); softenSources(ul);};
        add(6);
        if (shown < rows.length) {
            const more = el('button', null, 'inline-more'), label = () => {more.textContent = `${Math.min(20, rows.length - shown)} more of ${rows.length}`;}; more.type = 'button'; label();
            more.onclick = () => {add(20); if (shown >= rows.length) more.remove(); else label();}; section.append(more);
        }
        wrap.append(section);
    }
    return wrap;
}
export function scenesView({main, data, worldId, focus, limit, limitNote}) {
    main.replaceChildren();
    const cast = data.books?.[worldId];
    if (!cast) {const page = el('section', null, 'page'); page.append(el('h1', 'Scenes'), el('p', 'The game has no cast notes for this world yet.', 'page-lead')); main.append(page); return;}
    const names = new Map(cast.places.map(p => [p.id, p])), who = new Map(cast.people.map(p => [p.id, p.name]));
    const rows = cast.places.filter(p => p.scenes?.length).sort((a, b) => b.scenes.length - a.scenes.length).map(p => ({id: p.id, name: p.name, place: p, search: () => p.scenes.map(s => who.get(s.actor)),
        line: () => p.scenes.length === 1 ? 'One scene' : p.scenes.length + ' scenes'}));
    const base = `#world/${worldId}/scenes`;
    desk({main, limit, key: worldId + '/cast-scenes', title: 'Scenes in the game', noun: 'places with scenes', placeholder: 'Find a place or person', rows, focus,
        groups: [{title: 'Places', items: [{id: 'most', label: 'Most scenes first'}, {id: 'az', label: 'A to Z', rows: () => rows.slice().sort((a, b) => a.name.localeCompare(b.name))}]},
            {title: 'With', items: Object.entries(SCENE_KIND).map(([kind, label]) => {const found = rows.filter(r => r.place.scenes.some(s => s.kind === kind)); return {id: kind, label, count: found.length, rows: () => found};}).filter(g => g.count)}],
        extra: [{title: 'More here', items: [{label: 'Every scene in the books', href: `#world/${worldId}/reader-scenes`}, {label: 'Places', href: `#world/${worldId}/places`}, {label: 'People', href: `#world/${worldId}/people`}]}],
        note: ['These are the scenes the game has notes for, place by place.', limitNote].filter(Boolean).join(' '), empty: limitNote ? 'The game’s notes place no scene by then. Scenes with no volume are hidden too.' : undefined,
        href: row => row.id ? base + '/' + encodeURIComponent(row.id) : base,
        open(row, record) {
            const p = row.place, node = el('section'); node.append(el('h2', p.name));
            if (p.parent && names.has(p.parent)) node.append(el('p', 'Inside ' + names.get(p.parent).name, 'record-names'));
            node.append(...sceneList(p, null, who).children);
            const link = el('p'), a = el('a', 'Open this place'); a.href = `#world/${worldId}/places/${encodeURIComponent(p.id)}`; link.append(a); node.append(link); record.append(node);
        }});
}

// O3: start from a mechanic. Missing ones are the coverage ledgers' blocked slugs; running ones are named law owners.
export function mechanicsView({main, data, controls, finder, list, button, closeCanvas, mechanic}) {
    main.replaceChildren();
    const m = data.mechanics, bar = controls();
    if (!m) {bar.append(el('p', 'The list of game rules is missing from this copy of the Atlas.')); return;}
    const rows = m.mechanics, byId = new Map(rows.map(r => [r.id, r]));
    const law = rows.filter(r => r.kind === 'law'), missing = rows.filter(r => r.kind !== 'law');
    const open = id => mechanicsView({main, data, controls, finder, list, button, closeCanvas, mechanic: id});
    const names = m.worldNames || {};
    const progressFor = id => (data.progress?.mechanics || []).find(p => p.laws?.includes(id));
    if (mechanic && byId.has(mechanic)) {
        bar.append(button('All mechanics', () => open()));
        const r = byId.get(mechanic);
        const worlds = r.worlds.slice(0, MAX - 1);
        const hub = {id: 'mech', label: r.id, w: 220, h: 60, x: 0, y: -130, group: r.kind === 'law' ? 'law' : 'missing-mech', marks: []};
        const nodes = [hub, ...grid(worlds.map(w => ({id: 'w:' + w.id, label: `${names[w.id] || w.id} · ${w.runs + w.expressed + w.blocked}`, w: 190, h: 50,
            group: w.runs ? 'law' : w.expressed ? 'partial' : 'missing-mech', marks: []})), 6).map(n => ({...n, x: n.x - 525}))];
        boxCanvas({parent: main, title: r.id, nodes, edges: worlds.map(w => ({from: 'mech', to: 'w:' + w.id})), kind: 'library', close: () => open(),
            marks: [{key: 'selected', label: 'Selected'}],
            select(id, side) {
                if (id === 'mech') {
                    side.append(el('small', r.kind === 'law' ? 'Running law owner' : 'Missing mechanism (blocked slug)'), el('h2', r.id),
                        list([`${r.total} ledger rows across ${r.worlds.length} worlds`, ...r.ledgers.slice(0, 6).map(([l, n]) => `${l} · ${n}`)]));
                    if (r.tests.length) side.append(el('h3', 'Tests'), list(r.tests));
                    const prog = progressFor(r.id);
                    if (prog) side.append(el('h3', 'Progress atlas (' + data.progress.snapshot + ')'), list(['built', 'proven', 'integrated', 'delivered'].map(k => `${k}: ${prog[k][0]}${prog[k][1] ? ' · ' + prog[k][1] : ''}`)));
                    if (r.kind !== 'law') side.append(el('p', 'Rows blocked on this mechanism wait for an engine owner; building it would unblock every world listed here.'));
                    return;
                }
                const w = r.worlds.find(x => 'w:' + x.id === id);
                side.append(el('small', 'World'), el('h2', names[w.id] || w.id),
                    list([`Runs: ${w.runs}`, `Expressed: ${w.expressed}`, `Blocked on this: ${w.blocked}`]));
            }});
        return;
    }
    bar.remove();
    const say = id => sentence(id.replace(/[_-]/g, ' ').replace(/^lotm\.|^hp\./, ''));
    const rowOf = r => ({id: r.id, name: say(r.id), mech: r, search: () => [r.id, ...r.worlds.map(w => names[w.id] || w.id)],
        line: () => r.kind === 'law' ? `Works, for ${r.total.toLocaleString()} entries` : `${r.total.toLocaleString()} entries wait for it, in ${r.worlds.length} ${r.worlds.length === 1 ? 'world' : 'worlds'}`});
    const waiting = missing.map(rowOf), working = law.map(rowOf);
    desk({main, key: 'mechanics', title: 'What the game can do', noun: 'abilities of the game', placeholder: 'Find one', rows: [...waiting, ...working], focus: null,
        groups: [{title: 'Rules of the game', items: [{id: 'missing', label: 'Missing, most wanted first', count: waiting.length, rows: () => waiting}, {id: 'law', label: 'Working', count: working.length, rows: () => working}]}],
        extra: [{title: 'More', items: [{label: 'Entry by entry', href: '#codex'}, {label: 'What blocks what', href: '#codex-map'}]}],
        href: () => '#progress/mechanics2',
        open(row, parent) {
            const r = row.mech, record = el('section'), prog = progressFor(r.id); record.append(el('h2', row.name));
            record.append(el('p', r.kind === 'law' ? 'The game can do this.' : 'The game cannot do this yet. Building it would free every entry below.', 'record-line'));
            const worlds = el('section'), ul = el('ul'); worlds.append(el('h3', r.kind === 'law' ? 'Used by' : 'Wanted by'));
            for (const w of r.worlds.slice(0, 12)) {const li = el('li', names[w.id] || w.id); li.append(el('small', [w.runs ? w.runs + ' working' : null, w.expressed ? w.expressed + ' written, not seen working' : null, w.blocked ? w.blocked + ' waiting' : null].filter(Boolean).join(' · '))); ul.append(li);}
            worlds.append(ul); if (r.worlds.length > 12) worlds.append(el('p', `and ${r.worlds.length - 12} more worlds`, 'record-names')); record.append(worlds);
            const draw = el('p'), link = button('Draw it with every world', () => open(r.id)); draw.append(link); record.append(draw);
            const behind = el('details'); behind.append(el('summary', 'Record'), el('p', r.id), list([...r.ledgers.slice(0, 12).map(([l, n]) => `${l} · ${n}`), ...r.tests.map(t => 'Checked by ' + t),
                ...(prog ? COLS.map(k => `${k}: ${prog[k][0]}${prog[k][1] ? ' · ' + prog[k][1] : ''}`) : [])])); record.append(behind);
            parent.append(record);
        }});
}

// O1 progress, two levels. Top: one box per lead world and mechanic, with built, proven, integrated and delivered
// as a compact readout. Open one: its sub-progress, from live projections (reading, batch, places, scenes, coverage
// laws) beside the progress atlas's own columns. Recorded columns carry their snapshot date; live parts are current.
const COLS = ['built', 'proven', 'integrated', 'delivered'];
const GLYPH = {yes: '●', partial: '◐', no: '○', unknown: '?', na: '–'};
const readout = r => COLS.map(c => c[0].toUpperCase() + GLYPH[r[c]?.[0] || 'unknown']).join(' ');
const weakest = r => {
    const states = COLS.map(c => r[c]?.[0] || 'unknown');
    return states.every(s => s === 'yes') ? 'reached' : states.includes('no') || states.includes('partial') ? 'partial' : 'unknown';
};
const stateOf = (yes, some) => yes ? 'reached' : some ? 'partial' : 'missing';

function worldParts(data, id) {
    const w = libraryWorlds(data).find(x => x.id === id);
    const cast = data.books?.[id];
    const batches = (data.batches || []).filter(b => w?.keys.includes(b.key));
    const sum = k => batches.reduce((a, b) => a + b[k], 0);
    const scenes = cast ? cast.places.reduce((a, p) => a + (p.scenes?.length || 0), 0) : 0;
    const walk = cast ? cast.places.filter(p => p.district).length : 0;
    const parts = [];
    if (w) parts.push(
        {id: 'held', group: 'Reading', label: `Books on the shelf · ${w.held} of ${w.keys.length}`, state: stateOf(w.held === w.keys.length, w.held), text: 'Source files on this computer'},
        {id: 'shards', group: 'Reading', label: `Ready to read · ${w.shards} parts`, state: stateOf(w.shards > 0, false), text: 'Parts cut up for the readers on this computer'},
        {id: 'passes', group: 'Reading', label: `Read all five ways · ${Math.round(w.coverage * 100)}%`, state: stateOf(w.reached.read, w.coverage > 0), text: `${w.complete} of ${w.keys.length} books finished`},
        {id: 'batch', group: 'Reading', label: `Large readings · ${sum('collected')} of ${sum('plans')} collected`, state: batches.length ? stateOf(sum('collected') === sum('plans'), sum('collected')) : 'unknown', text: batchLine(data, w.keys)});
    if (cast) parts.push(
        {id: 'places', group: 'In the game', label: `Places · ${cast.places.length}`, state: 'reached', text: 'From the game’s cast notes'},
        {id: 'walk', group: 'In the game', label: walk ? `Walkable · ${walk}` : 'Walked by its host', state: walk ? stateOf(walk === cast.places.length, walk) : 'reached', text: walk ? `${walk} of ${cast.places.length} places on a walk` : 'This world walks through its own host'},
        {id: 'scenes', group: 'In the game', label: `Book scenes · ${scenes}`, state: stateOf(scenes > 0, false), text: 'Story moments, visits, schedules and things at home'},
        {id: 'people', group: 'In the game', label: `People · ${cast.people.length}`, state: 'reached', text: 'From the game’s cast notes'});
    else if (w?.located) parts.push({id: 'located', group: 'In the game', label: `Registered · ${w.located}`, state: 'reached', text: 'Built locations'});
    return parts;
}
function mechanicParts(data, row) {
    const parts = (row.parts || []).map(p => ({id: 'part:' + p.id, group: 'Parts', label: p.label, state: PROGRESS_GROUP[p.built?.[0] || 'unknown'],
        text: COLS.map(c => `${c}: ${p[c]?.[0] || 'unknown'}${p[c]?.[1] ? ' · ' + p[c][1] : ''}`).join('\n')}));
    for (const id of row.laws || []) {
        const m = data.mechanics?.mechanics.find(x => x.id === id);
        if (!m) {parts.push({id: 'law:' + id, group: 'Running laws', label: id, state: 'unknown', text: 'Not found in the coverage ledgers'}); continue;}
        const runs = m.worlds.reduce((a, w) => a + w.runs, 0), expressed = m.worlds.reduce((a, w) => a + w.expressed, 0);
        parts.push({id: 'law:' + id, group: 'Running laws', label: `${id} · ${runs} run`, state: stateOf(runs > 0, expressed > 0),
            text: `${runs} rows run and ${expressed} are expressed, across ${m.worlds.length} worlds. Tests: ${m.tests.slice(0, 4).join(', ') || 'none'}`, mechanic: id});
    }
    return parts;
}

export function progressView({main, data, controls, finder, list, button, closeCanvas, focus}) {
    main.replaceChildren();
    const bar = controls(), p = data.progress;
    if (!p) {bar.append(el('p', 'No progress atlas data. Run /progress-atlas; it writes docs/reports/progress-atlas-<date>.json.')); return;}
    const rows = [...p.worlds.map(w => ({...w, kind: 'world', label: worldTitle(w.id) + (w.lead ? ' · ' + w.lead : '')})), ...p.mechanics.map(m => ({...m, kind: 'mechanic'}))];
    const open = id => progressView({main, data, controls, finder, list, button, closeCanvas, focus: id});
    const legend = `● yes  ◐ partial  ○ no  ? unknown (hatched, not failed) · B built, P proven, I integrated, D delivered`;
    if (!focus) {
        bar.remove();
        const WORD = {built: 'Built', proven: 'Tested by playing', integrated: 'Joined to the rest', delivered: 'In the game you open'}, STATE = {yes: 'Yes', partial: 'Partly', no: 'Not yet', unknown: 'Nobody checked', na: 'Does not apply'};
        const line = r => {const done = COLS.filter(c => r[c][0] === 'yes'), next = COLS.find(c => !['yes', 'na'].includes(r[c][0]));
            return done.length === COLS.length ? 'Finished' : 'Next: ' + {built: 'finish building it', proven: 'play it and check', integrated: 'join it to the rest', delivered: 'put it in the game you open'}[next];};
        const all = rows.map(r => ({id: r.id, name: r.label, row: r, line: () => line(r)})), when = new Date(p.snapshot + 'T12:00').toLocaleDateString(undefined, {month: 'long', day: 'numeric'});
        const of = kind => all.filter(r => r.row.kind === kind), waits = c => all.filter(r => COLS.find(k => !['yes', 'na'].includes(r.row[k][0])) === c);
        desk({main, key: 'progress', title: 'Where things stand', noun: 'parts of the game', placeholder: 'Find a part', rows: all, focus: null, href: () => '#progress/overview',
            groups: [{title: 'Parts', items: [{id: 'all', label: 'Everything'}, {id: 'world', label: 'Worlds', count: of('world').length, rows: () => of('world')}, {id: 'mechanic', label: 'Systems', count: of('mechanic').length, rows: () => of('mechanic')}]},
                {title: 'What is next', items: COLS.map(c => ({id: 'next:' + c, label: {built: 'Finish building', proven: 'Play and check', integrated: 'Join to the rest', delivered: 'Put in the game'}[c], count: waits(c).length, rows: () => waits(c)})).filter(g => g.count)}],
            note: `As written down on ${when}. Work since then is not counted.`,
            open(row, parent) {
                const r = row.row, record = el('section'); record.append(el('h2', r.label), el('p', line(r) + '.', 'record-line'));
                for (const c of COLS) {const section = el('section'), [state, text] = r[c]; section.append(el('h3', WORD[c]), el('p', STATE[state] || state)); section.lastChild.dataset.state = state;
                    if (text) section.append(el('p', sentence(text), 'record-names')); record.append(section);}
                const parts = r.kind === 'world' ? worldParts(data, r.id) : mechanicParts(data, r);
                if (parts.length) {const section = el('section'), ul = el('ul'); section.append(el('h3', 'Piece by piece')); for (const it of parts) {const li = el('li', it.label.replace(' · ', ': ')); li.append(el('small', String(it.text).split('\n')[0])); ul.append(li);} section.append(ul); record.append(section);}
                const more = el('p'); more.append(button('Draw it as boxes', () => open(r.id))); if (r.kind === 'world') {const a = el('a', 'Open this world'); a.href = '#world/' + r.id; more.append(' ', a);} record.append(more);
                const behind = el('details'); behind.append(el('summary', 'Record'), el('p', [`From the ${p.snapshot} report (${p.commit})`, r.owner ? 'Kept in ' + r.owner : null, r.findings?.length ? 'Open findings: ' + r.findings.join(', ') : null].filter(Boolean).join(' · '))); record.append(behind);
                parent.append(record);
            }});
        return;
    }
    const r = rows.find(x => x.id === focus);
    bar.append(button('All progress', () => open()), el('small', `${legend} · recorded columns: ${p.snapshot}; parts marked live are computed now`));
    const parts = r.kind === 'world' ? worldParts(data, r.id) : mechanicParts(data, r);
    const recorded = COLS.map(c => ({id: 'col:' + c, group: 'Recorded (' + p.snapshot + ')', label: `${c[0].toUpperCase() + c.slice(1)} ${GLYPH[r[c][0]]}`, state: PROGRESS_GROUP[r[c][0]], text: r[c][1] || r[c][0]}));
    const groups = Map.groupBy([...recorded, ...parts], x => x.group);
    const nodes = [{id: 'head', label: r.label, x: -320, y: 0, w: 260, h: 60, group: weakest(r), marks: []}], edges = [], captions = [];
    let y = -((groups.size - 1) * 120) / 2;
    for (const [g, items] of groups) {
        captions.push({label: g.startsWith('Recorded') ? g : g === 'Parts' ? `Parts (named under Built, ${p.snapshot})` : g + ' · live', x: 0, y: y - 40});
        items.forEach((it, i) => nodes.push({id: it.id, label: it.label, x: i * 200, y, w: 180, h: 50, group: it.state, marks: []}));
        edges.push({from: 'head', to: items[0].id});
        items.slice(1).forEach((it, i) => edges.push({from: items[i].id, to: it.id}));
        y += 120;
    }
    const byId = new Map([...recorded, ...parts].map(x => [x.id, x]));
    boxCanvas({parent: main, title: r.label + ' · sub-progress', nodes, edges, captions, kind: 'library', close: () => open(),
        marks: [{key: 'selected', label: 'Selected'}],
        select(id, side) {
            if (id === 'head') {
                side.append(el('small', r.kind === 'world' ? 'Lead world' : 'Mechanic'), el('h2', r.label), list(COLS.map(c => `${c}: ${r[c][0]}`)));
                if (r.owner) side.append(el('p', 'Owner: ' + r.owner));
                if (r.findings?.length) side.append(el('p', 'Findings: ' + r.findings.join(', ')));
                if (r.kind === 'world') side.append(button('Open the world', () => {location.hash = 'world/' + r.id;}));
                return;
            }
            const it = byId.get(id);
            side.append(el('small', it.group), el('h2', it.label));
            for (const line of String(it.text).split('\n')) side.append(el('p', line));
            if (it.mechanic) side.append(button('Open mechanic', () => mechanicsView({main, data, controls, finder, list, button, closeCanvas, mechanic: it.mechanic})));
            if (r.kind === 'world' && ['held', 'shards', 'passes', 'batch'].includes(id)) side.append(button('Open reading lane', () => {location.hash = `world/${r.id}/reading`;}));
            if (r.kind === 'world' && ['places', 'walk', 'people'].includes(id)) side.append(button('Open places', () => {location.hash = `world/${r.id}/places`;}));
            if (id === 'scenes') side.append(button('Open scenes', () => {location.hash = `world/${r.id}/scenes`;}));
        }});
}

// ---------------------------------------------------------------------------------------------
// The desk: one browsing page shared by people, places, creatures, scenes and the rest. A rail of
// groups, a branch list, one open record. It keeps your place in the list when you come back.
const deskMemory = new Map();
let showSources = false;
const DESK_PAGE = 40;
const plain = text => String(text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();

/** rows: {id, name, line, search, sentence, head}. line and search may be functions, so long worlds only pay for what they show. */
export function desk({main, key, title, noun = 'records', groups = [], extra = [], rows, focus, href, open, note, placeholder, empty, query, limit, away}) {
    const memory = deskMemory.get(key) || {group: groups[0]?.items[0]?.id, query: '', shown: DESK_PAGE};
    deskMemory.set(key, memory);
    if (query) memory.query = query;
    const all = groups.flatMap(g => g.items), byId = new Map(rows.map(r => [r.id, r]));
    if (!all.some(g => g.id === memory.group)) memory.group = all[0]?.id;
    const node = el('div', null, 'desk'), rail = el('aside', null, 'desk-rail'), list = el('section', null, 'desk-list'), record = el('article', null, 'desk-record');
    rail.setAttribute('aria-label', 'Browse by'); list.setAttribute('aria-label', title); record.setAttribute('aria-label', 'Open record');
    const heading = el('h1', title), status = el('p'), search = el('input');
    status.setAttribute('role', 'status');
    search.type = 'search'; search.placeholder = placeholder || 'Search ' + noun; search.setAttribute('aria-label', search.placeholder); search.value = memory.query;
    const bar = el('div', null, 'desk-bar'); bar.append(heading, search, ...(limit ? [limit] : []), status);
    const box = el('div', null, 'desk-rows-box'); list.append(bar, box);
    let current = byId.has(focus) ? focus : null;

    const fold = el('details'), foldTitle = el('summary'); fold.append(foldTitle); rail.append(fold);
    const wide = matchMedia('(min-width: 1000px)');
    const fitRail = () => {fold.open = wide.matches;}; fitRail();
    wide.addEventListener('change', () => {if (node.isConnected) fitRail();});
    const groupLinks = [];
    for (const group of [...groups, ...extra]) {
        const nav = el('nav'); nav.setAttribute('aria-label', group.title);
        for (const item of group.items) {
            const a = el('a'); a.append(el('span', item.label));
            if (item.count != null) a.append(el('small', item.count.toLocaleString()));
            a.href = item.href || href({id: ''});
            if (item.current) a.setAttribute('aria-current', 'page');
            if (!item.href) {
                groupLinks.push([a, item]);
                a.onclick = event => {event.preventDefault(); memory.group = item.id; memory.shown = DESK_PAGE; memory.query = search.value = ''; if (!wide.matches) fold.open = false; draw(); box.scrollTop = 0;};
            }
            nav.append(a);
        }
        if (group.folded) {
            const more = el('details'); more.className = 'desk-fold'; more.open = group.items.some(i => i.current);
            more.append(el('summary', group.title), nav); fold.append(more);
        } else fold.append(el('h2', group.title), nav);
    }
    if (note) fold.append(el('p', note));

    function chosen() {
        const query = plain(memory.query.trim());
        if (query) return rows.filter(r => plain([r.name, typeof r.search === 'function' ? r.search() : r.search].flat().filter(Boolean).join(' ')).includes(query));
        const group = all.find(g => g.id === memory.group);
        return group?.rows ? group.rows() : rows;
    }
    function draw() {
        const found = chosen(), group = all.find(g => g.id === memory.group), searching = !!memory.query.trim();
        // A record opened from a link is shown in the list even when it sits past the first page.
        const at = current ? found.findIndex(r => r.id === current) : -1;
        const lifted = at >= memory.shown ? [found[at]] : [];
        const visible = [...lifted, ...found.slice(0, memory.shown)];
        for (const [a, item] of groupLinks) {if (!searching && item.id === memory.group) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');}
        foldTitle.textContent = 'Browse: ' + (searching ? 'search results' : group?.label || title);
        heading.textContent = searching || !group || group === all[0] ? title : group.label;
        status.textContent = searching ? `${found.length.toLocaleString()} ${found.length === 1 ? 'match' : 'matches'} in all ${noun}` : `${found.length.toLocaleString()} ${noun}`;
        box.replaceChildren();
        if (!found.length) {
            box.append(el('p', searching ? `Nothing here is called “${memory.query.trim()}”. Try part of the name, or search the whole Atlas at the top.` : empty || 'Nothing is recorded here yet.', 'desk-none'));
            return;
        }
        let ul = null, head;
        for (const row of visible) {
            if (!ul || (row.head && row.head !== head && !lifted.includes(row))) {
                if (row.head) {const h = el('h2', row.head, 'desk-head'); h.style.paddingLeft = 'var(--calm-inset)'; box.append(h);}
                head = row.head; ul = el('ul', null, 'desk-rows'); box.append(ul);
            }
            const li = el('li'), a = el('a'), name = el('strong', row.sentence ? sentence(row.name) : row.name), line = typeof row.line === 'function' ? row.line() : row.line;
            if (row.sentence) name.className = 'is-sentence';
            a.href = href(row); a.dataset.id = row.id; a.append(name); if (line) a.append(el('small', sentence(line)));
            if (row.id === current) a.setAttribute('aria-current', 'true');
            a.onclick = event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
                event.preventDefault(); choose(row.id, event.detail === 0);
            };
            li.append(a); ul.append(li);
        }
        if (found.length > memory.shown) {
            const left = found.length - memory.shown, more = el('button', `Show ${Math.min(left, DESK_PAGE)} more of ${found.length.toLocaleString()}`, 'desk-more');
            more.type = 'button';
            more.onclick = () => {const last = memory.shown; memory.shown += DESK_PAGE; draw(); box.querySelectorAll('.desk-rows a')[last + lifted.length]?.focus();};
            const holder = el('div', null, 'desk-more-box'); holder.append(more); box.append(holder); holder.style.padding = '6px var(--calm-inset) 24px';
        }
    }
    // One Tab stop per row is a long walk, so Up and Down move through the list as well.
    box.addEventListener('keydown', event => {
        const links = [...box.querySelectorAll('.desk-rows a')], i = links.indexOf(document.activeElement);
        if (i < 0 || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        (event.key === 'Home' ? links[0] : event.key === 'End' ? links.at(-1) : links[i + (event.key === 'ArrowDown' ? 1 : -1)])?.focus();
    });
    search.addEventListener('keydown', event => {if (event.key === 'ArrowDown') {event.preventDefault(); box.querySelector('.desk-rows a')?.focus();}});
    search.addEventListener('input', () => {memory.query = search.value; memory.shown = DESK_PAGE; draw(); box.scrollTop = 0;});

    function show(id, move) {
        const row = byId.get(id); if (!row) return;
        current = id;
        for (const a of box.querySelectorAll('.desk-rows a')) {if (a.dataset.id === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');}
        record.replaceChildren();
        const back = el('button', '‹ All ' + noun, 'desk-back'); back.type = 'button';
        back.onclick = () => {delete node.dataset.open; history.replaceState(null, '', href({id: ''})); box.querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus();};
        record.append(back);
        open(row, record);
        settleRecord(record);
        record.scrollTop = 0;
        if (move) {const h = record.querySelector('h2'); if (h) {h.tabIndex = -1; h.focus({preventScroll: true});}}
    }
    function choose(id, keyboard) {
        history.pushState(null, '', href(byId.get(id)));
        node.dataset.open = '';
        show(id, keyboard || !wide.matches);
        if (!wide.matches) node.scrollIntoView();
    }
    record.addEventListener('keydown', event => {if (event.key === 'Escape') {event.preventDefault(); delete node.dataset.open; box.querySelector('.desk-rows a[aria-current]')?.focus();}});
    // A link to another row of this same list keeps the list where it is.
    record.addEventListener('click', event => {
        const a = event.target.closest('a[href^="#"]');
        if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
        const link = a.getAttribute('href'), id = decodeURIComponent(link.split('/').at(-1));
        if (!byId.has(id) || href({id}) !== link) return;
        event.preventDefault(); choose(id, true);
        box.querySelector('.desk-rows a[aria-current]')?.scrollIntoView({block: 'nearest'});
    });
    node.append(rail, list, record);
    main.append(node);
    if (!rows.length) {draw(); record.append(el('p', empty || 'Nothing is recorded here yet.', 'record-names')); return {show: choose};}
    draw();
    if (current) {node.dataset.open = ''; show(current);}
    else if (focus) {record.append(...(away || [el('h2', 'That page is not here'), el('p', 'This copy of the Atlas has no record under that link. Search the list, or pick from it.')])); node.dataset.open = ''; settleRecord(record);}
    else show(chosen()[0]?.id);
    return {show: choose};
}

const LOCATOR = /\b(?:zh|en) (?:b(\d+) )?(?:第(\d+)章|c(\d+)) p\d+(?:\s*-\s*p?\d+)?/;
const SHOWN = /^(?:[STIU] · )?(?:shown|stated|shown in (?:the )?source|told in (?:the )?source|told)$/i;
const GUESS = /^(?:inferred|inference|reader inference|authored proposal)$/i, UNSURE = /^(?:unresolved|unsettled|uncertain reading|evidence label unstated)$/i;
/** Turns a source caption into a chapter, and keeps the exact reference one switch away. A guess always says so. */
export function softenSources(root) {
    for (const small of root.querySelectorAll('small:not([data-soft])')) {
        if (small.children.length) continue;
        small.dataset.soft = '';
        if (/ \(I\)$/.test(small.textContent)) small.textContent = small.textContent.replace(/ \(I\)$/, ' (a guess)');
        const parts = small.textContent.replace(/ \(I\)(?= ·|$)/g, ' (a guess)').split(' · ');
        if (!parts.some(p => LOCATOR.test(p) || SHOWN.test(p) || GUESS.test(p) || UNSURE.test(p))) continue;
        const said = [], full = []; let guess = null, bare = true;
        for (const part of parts) {
            if (GUESS.test(part)) {guess = 'Guess'; full.push(part);}
            else if (UNSURE.test(part)) {if (!/unstated/i.test(part)) guess = 'Unsure'; full.push(part);}
            else if (SHOWN.test(part) || /^[STIU]$/.test(part)) full.push(part);
            else if (LOCATOR.test(part)) {full.push(part); const rest = part.replace(new RegExp(LOCATOR, 'g'), '').replace(/^also[\s,]*|[\s,()[\]]+$/g, '').trim(); if (/[a-z]{3}/i.test(rest)) {said.push(rest); bare = false;} const at = readLocator(part); if (!said.includes(at)) said.push(at);}
            else {said.push(part); bare = false;}
        }
        small.replaceChildren();
        if (guess) small.append(el('span', guess, 'guess'));
        small.append(sentence(said.join(' · ')), el('span', (said.length ? ' · ' : '') + full.join(' · '), 'full-source'));
        if (bare && !guess) small.classList.add('at');
    }
    // Some notes carry the reference inside the sentence.
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), inline = [];
    while (walk.nextNode()) if (LOCATOR.test(walk.currentNode.data) && !walk.currentNode.parentElement.closest('.full-source, .record-behind')) inline.push(walk.currentNode);
    for (const node of inline) {
        const exact = node.data.match(new RegExp(LOCATOR, 'g'));
        node.after(el('span', ' [' + exact.join(', ') + ']', 'full-source'));
        node.data = node.data.replace(new RegExp(LOCATOR, 'g'), m => readLocator(m));
    }
}
/** After a record is drawn: soften sources, gather the empty headings into one line, add the source switch. */
export function settleRecord(record) {
    const body = record.querySelector('section, .record') || record;
    const target = record.querySelector(':scope > .record') || (body !== record && body.querySelector('h2') ? body : record);
    target.classList.add('record');
    // What it means for the game comes near the top, wherever the record put it.
    const oops = target.querySelector(':scope > .making-item-status'), firstSection = target.querySelector(':scope > section');
    if (oops && firstSection && (firstSection.compareDocumentPosition(oops) & Node.DOCUMENT_POSITION_FOLLOWING)) (target.querySelector(':scope > .around') || firstSection).before(oops);
    const missing = [];
    for (const section of target.querySelectorAll(':scope > section')) {
        const kids = [...section.children];
        if (kids.length === 2 && kids[0].tagName === 'H3' && kids[1].tagName === 'P' && !kids[1].children.length && /^No |not (?:recorded|stated)|unstated here/i.test(kids[1].textContent)) {
            missing.push(kids[0].textContent.toLocaleLowerCase()); section.remove();
        }
    }
    if (missing.length) {
        const line = el('p', 'Nothing recorded yet about: ' + missing.join(', ') + '.', 'record-missing');
        const last = [...target.querySelectorAll(':scope > section')].at(-1);
        if (last) last.after(line); else target.append(line);
    }
    // Everything about how the record was made goes in one fold at the end.
    const behind = [...record.querySelectorAll(':scope > details, .record > details')].filter(d => !d.closest('.record-behind') && !d.classList.contains('reader-more') && !d.dataset.keep);
    if (behind.length) {
        const fold = el('details', null, 'record-behind'); fold.append(el('summary', 'Behind this page')); fold.append(...behind); target.append(fold);
    }
    softenSources(record);
    if (record.querySelector('.full-source')) {
        const label = el('label', null, 'record-switch'), input = el('input'); input.type = 'checkbox'; input.checked = showSources;
        const apply = () => record.classList.toggle('show-sources', showSources); apply();
        input.onchange = () => {showSources = input.checked; apply();};
        label.append(input, 'Exact sources'); target.prepend(label);
    } else record.classList.remove('show-sources');
    // Folds build their rows when opened, after this listener has run, so wait a turn before softening those too.
    if (!record.dataset.softens) {record.dataset.softens = ''; record.addEventListener('toggle', () => setTimeout(() => softenSources(record)), true);}
}

const TOKEN = /^[\w-]+(?:\.[\w-]+)+$/;
const sentence = text => {const t = String(text || '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : '';};
/** A scene's own words for its title: what changed, or else the first thing that happened. */
export function sceneTitle(scene) {
    const d = scene.detail || {};
    const pick = [...(d.outcomes || []).flatMap(o => [o.fact, o.value]), ...(d.actions || []).map(a => a.text), ...(d.choices || []).map(c => c.text)]
        .find(t => t && !TOKEN.test(t) && /\s/.test(t));
    return withLead(sentence(pick), scene.id) || 'Scene in ' + (readLocator(scene.locator) || scene.id);
}
export const sceneTime = scene => scene.time && !/^(?:unknown|unstated|not stated|[stiu])$/i.test(scene.time) ? scene.time : null;
