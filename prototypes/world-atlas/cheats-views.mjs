// Cheats page and Changes page. Both read the same routes an agent reads: /cheats, /cheats/rows (at most 100 per page) and /changes.
// The list is the deduped catalogue (one row per CTC id). Its status is shown together with the catalogue's own words and the runtime
// evidence found in src/, as three separate fields, so "implemented" is never read off a doc alone. The Candidates tab is the same list
// with status=candidate: cheat ideas the absorption sweep found in docs that the catalogue does not list. Nothing here writes anything.
import {element as el} from '/canvas.mjs';

const PAGE = 50;
const n = v => Number(v).toLocaleString('en-US');
const get = async url => {const r = await fetch(url); if (!r.ok) throw Error(await r.text() || r.statusText); return r.json();};
const STATUSES = [['', 'All'], ['proposal', 'Proposal'], ['working-default', 'Working default'], ['implemented', 'Built with a source match']];
const sourceStatus = new Map(STATUSES);
const KIND_LABEL = {'catalogue-source': 'Catalogue source', 'library-family': 'Library family', 'cosmology-placement': 'Cosmology placement', 'world-variant': 'By world', 'scenario-lever': 'Scenario lever'};

// Same tokens as codex-views (already in canvas.css); nothing new.
const CSS = `
.cheats{--canvas-ink:#e3e5df;--canvas-muted:#b0b9b2;--canvas-border:#4b5350;color:var(--canvas-ink);margin-top:.65rem;display:grid;gap:.8rem}
.cheats small{color:var(--canvas-muted)}
.cheats-head{display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}
.cheats-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:.8rem;align-items:start}
@media(max-width:1000px){.cheats-body{grid-template-columns:minmax(0,1fr)}}
.cheats-col{border:1px solid var(--canvas-border);background:#141615;padding:.6rem;min-width:0;max-height:75vh;overflow:auto}
.cheats-col h3{margin:.1rem 0 .5rem;font-size:1rem}
.cheats-rows{list-style:none;margin:0;padding:0}.cheats-rows li{margin:0}
.cheats-rows button{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.5rem;width:100%;text-align:left;margin:.15rem 0;background:#202422;color:inherit;border:1px solid var(--canvas-border)}
.cheats-rows button[aria-pressed=true]{outline:2px solid #e2f1bd;outline-offset:1px}.cheats-rows span{overflow-wrap:anywhere}
.cheats-tools{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.5rem}.cheats-since input{flex:0 1 28rem;width:auto;max-width:100%}.cheats-commits details{display:inline;margin:0 0 0 .4rem}.cheats-commits details[open]{display:block}.cheats-tools input{flex:1 1 9rem;width:auto}
.cheats-pager{display:flex;gap:.5rem;align-items:center;margin-top:.5rem}
.cheats-detail dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:.3rem .8rem;margin:.4rem 0}.cheats-detail dd{margin:0;overflow-wrap:anywhere;color:var(--canvas-ink);font-weight:400}
.cheats-col.cheats-detail{max-height:none;overflow:visible}
.cheats-detail a{color:#e2f1bd;text-underline-offset:.15em}
.cheats-detail h3{margin:1.1rem 0 .35rem}.cheats-detail h4{margin:.7rem 0 .2rem}.cheats-detail dd p{margin:0 0 .2rem}.cheats-detail dd{min-width:0}
.cheats-detail dt{color:var(--canvas-muted)}.cheats-detail ul{margin:.2rem 0;padding-left:1.1rem}.cheats-detail code{overflow-wrap:anywhere}
.cheats-missing{color:var(--canvas-muted);font-style:italic}
.cheats table{border-collapse:collapse;width:100%}.cheats td,.cheats th{border:1px solid var(--canvas-border);padding:.25rem .5rem;text-align:left;vertical-align:top;overflow-wrap:anywhere}
.cheats td.num{text-align:right;font-variant-numeric:tabular-nums}`;
function style() {
    if (document.getElementById('cheats-style')) return;
    const s = el('style', CSS); s.id = 'cheats-style'; document.head.append(s);
}
const missing = (t = 'not recorded') => el('span', t, 'cheats-missing');
const dl = pairs => {
    const d = el('dl');
    for (const [k, v] of pairs) {d.append(el('dt', k)); const dd = el('dd'); if (v instanceof Node) dd.append(v); else if (v == null || v === '' || (Array.isArray(v) && !v.length)) dd.append(missing()); else dd.textContent = Array.isArray(v) ? v.join(', ') : v; d.append(dd);}
    return d;
};
const where = l => `${l.link ?? l.file}${l.line ? ':' + l.line : ''}`;

export function statusLine(s) {
    const b = s.counts.byStatus;
    return `${n(s.counts.cheats)} cheats · ${n(s.counts.variations)} variations · ${n(s.counts.withDefinition)} with a definition in src · ${n(b.implemented)} built with a source match · ${n(b['working-default'])} working default · ${n(b.proposal)} proposal · ${n(s.counts.candidates)} candidates`;
}

function showCatalogue(host, r) {
    host.replaceChildren(); host.dataset.key = r.key;
    const record = el('a', `${r.id} · ${r.name}`);
    record.href = '#library/cheats/' + r.id;
    host.append(record);
    const ev = r.runtime;
    const runtime = el('div');
    if (ev.definition) runtime.append(el('p', `Definition: ${ev.definition.id} in ${ev.definition.file}`));
    for (const c of ev.cards) runtime.append(el('p', `Named in ${c.file}: ${c.id}`));
    for (const c of ev.power) runtime.append(el('p', `Found in ${c.file}: ${c.id}`));
    if (ev.unverifiedIds.length) runtime.append(el('p', `Named by the catalogue, not found as a definition or card: ${ev.unverifiedIds.join(', ')}`));
    if (!runtime.childNodes.length) runtime.append(missing('no runtime id named or found'));
    host.append(dl([
        ['Play status', r.playStatus], ['Proof gap', r.playGap||null], ['Source classification', sourceStatus.get(r.status)], ['Catalogue says', r.docStatus], ['Runtime evidence', runtime],
    ]));
    host.append(el('h3', 'Rule references'));
    const rules = r.rules.cht.map(x => `${x.code}${x.text ? ': ' + x.text : ''} (${x.how})`).concat(r.rules.other);
    if (rules.length) {const ul = el('ul'); for (const x of rules) ul.append(el('li', x)); host.append(ul);} else host.append(missing());
    host.append(el('h3', `Variations · ${n(r.variations.length)}`));
    if (!r.variations.length) host.append(missing('none found'));
    for (const kind of Object.keys(KIND_LABEL)) {
        const list = r.variations.filter(v => v.kind === kind); if (!list.length) continue;
        host.append(el('h4', `${KIND_LABEL[kind]} · ${n(list.length)}`));
        const ul = el('ul');
        for (const v of list) {
            const li = el('li', `${v.name}${v.world ? ' (' + v.world + ')' : ''} `);
            li.append(el('code', where(v)), el('small', v.match === 'inferred' ? ` · inferred match ${v.score}` : v.match === 'code' ? ' · names this CTC' : v.anchorFound === false ? ' · anchor not found' : ''));
            ul.append(li);
        }
        host.append(ul);
    }
    host.append(el('h3', 'Where it is written down'), el('p', `${r.locator.file}:${r.locator.line}`));
}
function showCandidate(host, r) {
    host.replaceChildren(); host.dataset.key = r.key;
    host.append(el('strong', `${r.code ? r.code + ' · ' : ''}${r.name}`));
    host.append(dl([
        ['Play status', r.playStatus], ['Found by', r.detector === 'coded' ? 'a coded entry that says cheat' : 'a table with a Cheat column'],
        ['Where', where(r.locator)], ['Heading', r.locator.heading], ['Also in', r.alsoAt.length ? r.alsoAt.map(where).join('; ') : null], ['Docs carrying it', n(r.docsCount)],
        ['Worlds', r.worlds], ['Closest catalogue row', r.resembles ? `${r.resembles.id} ${r.resembles.name} (inferred, overlap ${r.resembles.score})` : null],
    ]));
    host.append(el('h3', 'Row text'), el('p', r.excerpt));
}

export async function cheatsView({main, tab = 'index', focus = null}) {
    style();
    main.replaceChildren();
    const root = el('section', null, 'cheats'); root.setAttribute('aria-label', 'Cheat log');
    root.append(el('h2', tab === 'candidates' ? 'Cheat candidates' : 'Runtime and variations'));
    main.append(root);
    const loading = el('p', 'Loading the cheat log…', 'cheats-missing'); root.append(loading);
    let sum;
    try {sum = await get('/cheats');} catch (e) {loading.replaceWith(el('p', 'The cheat log is not available: ' + e.message)); return;}
    loading.remove();
    const candidates = tab === 'candidates';
    const view = {status: candidates ? 'candidate' : '', world: '', q: focus || '', offset: 0, selected: null};
    const head = el('div', null, 'cheats-head');
    head.append(el('strong', candidates ? `${n(sum.counts.candidates)} cheat ideas from old notes, not in the catalogue yet` : `${n(sum.counts.cheats)} cheats, with every variation`));
    const sweep = sum.sweep;
    const stamp = el('small', `${statusLine(sum)} · Absorption sweep: ${n(sweep.docsScanned)} docs mention cheats, ${n(sweep.tables)} tables read, ${n(sweep.namedRows)} named rows, ${n(sweep.codedRows)} coded rows · input ${sum.builtFrom?.hash ?? 'unknown'}${sum.unlinkedDefinitions.length ? ' · definitions no row names: ' + sum.unlinkedDefinitions.join(', ') : ''}`);

    const listCol = el('div', null, 'cheats-col'), detailCol = el('div', null, 'cheats-col cheats-detail');
    const tools = el('div', null, 'cheats-tools'), search = el('input'), world = el('input'), count = el('small'), list = el('ul', null, 'cheats-rows'), pager = el('div', null, 'cheats-pager');
    search.type = 'search'; search.placeholder = 'Search name, id, text'; search.setAttribute('aria-label', 'Search cheats'); search.value = view.q;
    world.type = 'search'; world.placeholder = 'World'; world.setAttribute('aria-label', 'Filter by world'); world.setAttribute('list', 'cheats-worlds');
    const dlist = el('datalist'); dlist.id = 'cheats-worlds';
    for (const w of sum.worlds) {const o = el('option'); o.value = w.world; dlist.append(o);}
    tools.append(search, world, dlist);
    const statusBar = el('div', null, 'cheats-tools');
    if (!candidates) for (const [value, label] of STATUSES) {
        const b = el('button', label); b.type = 'button'; b.dataset.status = value; b.setAttribute('aria-pressed', String(value === view.status));
        b.onclick = () => {view.status = value; view.offset = 0; load();}; statusBar.append(b);
    }
    listCol.append(el('h3', candidates ? `Candidates · ${n(sum.counts.candidates)}` : `Cheats · ${n(sum.counts.cheats)}`), tools, statusBar, count, list, pager);
    const detailHost = el('div'); detailCol.append(el('h3', 'Detail'), detailHost);
    detailHost.append(el('p', candidates ? 'Choose a candidate to see where it was found.' : 'Choose a cheat to see every variation and its source.', 'cheats-missing'));

    let token = 0;
    async function load() {
        const mine = ++token;
        for (const b of statusBar.children) b.setAttribute('aria-pressed', String(b.dataset.status === view.status));
        const params = new URLSearchParams({offset: view.offset, limit: PAGE, status: view.status, q: view.q, world: view.world});
        let page;
        try {page = await get('/cheats/rows?' + params);} catch (e) {if (mine === token) count.textContent = 'Rows could not be read: ' + e.message; return;}
        if (mine !== token) return;
        list.replaceChildren();
        const end = page.offset + page.rows.length;
        count.textContent = page.total ? `${n(page.offset + 1)}-${n(end)} of ${n(page.total)} matching` : 'Nothing matches.';
        for (const r of page.rows) {
            const li = el('li'), b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(r.key === view.selected));
            b.append(el('span', r.kind === 'candidate' ? `${r.code ? r.code + ' ' : ''}${r.name}` : `${r.id} ${r.name}`),
                el('small', r.playStatus));
            const open = () => {view.selected = r.key; for (const x of list.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b)); (r.kind === 'candidate' ? showCandidate : showCatalogue)(detailHost, r);};
            b.onclick = open; li.append(b); list.append(li);
            if (focus && r.id === focus && view.selected !== r.key) open();
        }
        pager.replaceChildren();
        const prev = el('button', 'Previous'), next = el('button', 'Next'); prev.type = next.type = 'button';
        prev.disabled = page.offset === 0; next.disabled = end >= page.total;
        prev.onclick = () => {view.offset = Math.max(0, page.offset - PAGE); load();}; next.onclick = () => {view.offset = end; load();};
        pager.append(prev, next);
    }
    let timer; const later = () => {clearTimeout(timer); timer = setTimeout(() => {view.q = search.value; view.world = world.value; view.offset = 0; load();}, 200);};
    search.oninput = later; world.oninput = later;
    const about = el('details', null, 'codex-about'); about.append(el('summary', 'Behind this list'), stamp);
    root.append(head, el('div', null, 'cheats-body'));
    root.lastChild.append(listCol, detailCol);
    root.append(about);
    await load();
}

// ---- Changes ----
const COUNT_STATE = {runs: 'working', expressed: 'written, not seen working', catalogued: 'listed', blocked: 'needs a rule the game lacks', notAThing: 'not real entries'};
const countName = key => {const [, book, state] = /^codex\.(.+)\.(\w+)$/.exec(key) || []; const name = (book || key).replace(/[._]/g, ' '); return name[0].toUpperCase() + name.slice(1) + (state ? ': ' + (COUNT_STATE[state] || state) : '');};
const dayName = date => new Date(date + 'T12:00').toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'});
export async function changesView({main}) {
    style();
    main.replaceChildren();
    const root = el('section', null, 'page changes-page'); root.setAttribute('aria-label', 'Changes');
    main.append(root);
    const bar = el('form', null, 'changes-since'), label = el('label', 'Since '), input = el('input'), go = el('button', 'Show'), lead = el('p', null, 'page-note'), out = el('div');
    input.type = 'text'; input.placeholder = 'A date, like 2026-12-20'; label.append(input); go.type = 'submit'; bar.append(label, go);
    lead.setAttribute('role', 'status');
    root.append(el('h1', 'What changed'), lead, bar, out);
    async function load() {
        lead.textContent = 'Looking…'; out.replaceChildren();
        let d;
        try {d = await get('/changes' + (input.value.trim() ? '?since=' + encodeURIComponent(input.value.trim()) : ''));} catch (e) {lead.textContent = 'The changes could not be read. ' + e.message; return;}
        const from = /\d{4}-\d{2}-\d{2}/.exec(d.since.label)?.[0], groups = Object.fromEntries(d.groups.map(g => [g.id, g.label]));
        lead.textContent = `${d.commits.length === 1 ? 'One change' : n(d.commits.length) + ' changes'} to the Atlas, its ideas and its cheats since ${from ? dayName(from) : d.since.label}.`;
        if (d.note) out.append(el('p', d.note, 'page-note'));
        if (!d.commits.length) out.append(el('p', 'Nothing here has changed since then.'));
        const all = [...Map.groupBy(d.commits, c => c.date.slice(0, 10))], host = el('div'); out.append(host);
        let shown = 0;
        const add = count => {
            for (const [day, commits] of all.slice(shown, shown + count)) {
                const section = el('section', null, 'changes-day'), ul = el('ul'); section.append(el('h2', dayName(day)), ul);
                for (const c of commits) {
                    const li = el('li'), det = el('details'), files = el('ul'); det.append(el('summary', c.subject), el('p', `${c.hash.slice(0, 9)} · ${c.groups.map(g => groups[g]).join(', ')}`), files);
                    for (const f of c.files) files.append(el('li', f)); li.append(det); ul.append(li);
                }
                host.append(section);
            }
            shown += count;
        };
        add(4);
        if (all.length > shown) {const more = el('button', 'Show earlier days'); more.type = 'button'; more.onclick = () => {add(7); if (shown >= all.length) more.remove();}; out.append(more);}
        const counts = el('details', null, 'changes-counts'); counts.append(el('summary', `Counts that moved${d.deltas?.length ? ' (' + d.deltas.length + ')' : ''}`));
        if (d.deltas == null) counts.append(el('p', 'There is no earlier copy to compare with yet.'));
        else if (!d.deltas.length) counts.append(el('p', 'No count moved.'));
        else {
            const t = el('table'), h = el('tr'); for (const c of ['What', 'Before', 'Now', 'Change']) h.append(el('th', c)); const head = el('thead'), body = el('tbody'); head.append(h); t.append(head, body);
            for (const x of d.deltas.slice(0, 60)) {const tr = el('tr'); tr.append(el('td', countName(x.key)), el('td', x.from == null ? 'new' : n(x.from), 'num'), el('td', x.to == null ? 'gone' : n(x.to), 'num'), el('td', (x.change > 0 ? '+' : '') + n(x.change), 'num')); body.append(tr);}
            counts.append(t); if (d.deltas.length > 60) counts.append(el('p', `The largest 60 of ${d.deltas.length}.`));
        }
        const work = el('details'); work.append(el('summary', d.working.length ? `Not saved to the project yet (${n(d.working.length)})` : 'Everything here is saved to the project'));
        const wl = el('ul'); for (const w of d.working) wl.append(el('li', `${w.path} · ${w.groups.map(g => groups[g]).join(', ')}`)); work.append(wl);
        const source = el('details'); source.append(el('summary', 'Behind this page'), el('p', `Compared with ${d.since.label}. Project at ${d.head}${d.builtAt ? ', Atlas copy built ' + d.builtAt : ''}.`));
        out.append(counts, work, source);
    }
    bar.onsubmit = event => {event.preventDefault(); load();};
    await load();
}
