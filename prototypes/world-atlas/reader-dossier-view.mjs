// Library > Reader dossier: one book's reader rows joined into abilities, fights, clues and payoffs, threads and the scope ladder
// (reader-dossier.mjs). Every row links to the output file it came from and can be flagged back to the reading pipeline (reader-feedback.mjs).
import {element as el, boxCanvas} from '/canvas.mjs';
import {readingQuery} from './reading-order.mjs';
import {timelineGraph} from '/reader-dossier-timeline.mjs';

const SECTIONS = [
    ['abilities', 'Abilities'], ['fights', 'Fights'], ['ledger', 'Clues and payoffs'], ['reasoning', 'Lead reasoning'],
    ['threads', 'Plot threads'], ['layers', 'Scope ladder'],
];
const SHOW = 120;
const evidence = {T: 'Stated', S: 'Shown', U: 'Unsettled', I: 'Inferred'};
const DOSSIER_COLORS = [['threads', '#8fb3d9'], ['fight', '#d99a5b'], ['fight-unset', '#d06666'], ['clues', '#b79ad9'], ['payoff', '#7cc49a'],
    ['abilities', '#d9c96b'], ['layers', '#79b8b0'], ['more', '#6f7773'], ['fresh', '#f2f2f2']];
const outputHref = (key, src) => src && src.pass !== 'story' && !/v1[67](ab[lt])?$/.test(src.prefix) ? `#library/outputs/${key}/${src.prefix}/${src.pass}/${src.kind}` : null;
const list = items => (items || []).map(x => x.what).join('; ');
const CELL = 6;
const amountOf = c => [c.amount, c.unit].filter(x => x != null && x !== '').join(' ');
/** Every recorded value stays visible: amount, unit and where it was read. Values that differ under one cost are marked, not resolved. */
/** The first few lines of a cell, with the rest one click away and counted. */
function folded(lines) {
    const box = el('div');
    const add = (host, line) => host.append(line, el('br'));
    for (const line of lines.slice(0, CELL)) add(box, line);
    if (lines.length > CELL) {
        const more = el('details');
        more.append(el('summary', `${lines.length - CELL} more`));
        for (const line of lines.slice(CELL)) add(more, line);
        box.append(more);
    }
    return box;
}
const where = c => c.locator ? ` (${c.locator.replace(/^[a-z]{2} b\d+ /, '')})` : '';
function costsCell(a) {
    const costs = a.costs || [];
    const box = folded(costs.map(c => {
        const line = el('span', [c.what, amountOf(c)].filter(Boolean).join(': ') + where(c));
        line.title = [c.locator, c.file, c.at?.length > 1 ? `seen ${c.at.length} times` : ''].filter(Boolean).join(' · ');
        if (a.differs?.some(d => d.what.toLowerCase() === c.what.toLowerCase())) line.dataset.differs = 'true';
        return line;
    }));
    if (a.differs?.length) box.prepend(el('strong', a.differs.length === 1 ? 'Values differ' : `Values differ (${a.differs.length})`), el('br'));
    return box;
}
const whatCell = (items = []) => folded(items.map(l => el('span', l.what + where(l))));
const limitsCell = a => whatCell(a.limits);
/** Names merged into this entry, and separate entries whose names match once brackets are dropped (a hint, never a merge). */
function abilityCell(a) {
    const box = el('div');
    box.append(a.name);
    const others = (a.names || []).filter(n => n !== a.name);
    if (others.length) box.append(el('br'), el('small', 'Also recorded as: ' + others.slice(0, 4).join('; ') + (others.length > 4 ? ` +${others.length - 4}` : '')));
    if (a.maybeSame?.length) box.append(el('br'), el('small', 'Kept separate from: ' + a.maybeSame.slice(0, 4).map(m => m.name).join('; ') + (a.maybeSame.length > 4 ? ` +${a.maybeSame.length - 4} more` : '')));
    return box;
}

function locatorCell(key, locator, src) {
    const td = el('td');
    if (!locator) return td;
    const href = outputHref(key, src);
    if (href) { const a = el('a', locator); a.href = href; td.append(a); } else td.textContent = locator;
    return td;
}

function flagButton(key, item) {
    const td = el('td'), button = el('button', 'Flag');
    button.type = 'button';
    button.addEventListener('click', () => {
        if (td.querySelector('form')) return;
        td.append(flagForm(key, item));
        td.querySelector('textarea').focus();
    });
    td.append(button);
    return td;
}

/** The feedback form: a named author, a kind and a note, posted to the reader inbox. */
function flagForm(key, item) {
        const form = el('form', null, 'dossier-flag');
        form.style.cssText = 'display:grid;gap:4px;min-width:16rem;max-width:22rem';
        const who = el('input'), kind = el('select'), body = el('textarea'), send = el('button', 'Send'), note = el('span');
        for (const k of ['correction', 'missing', 'question', 'reread', 'praise']) kind.append(new Option(k, k));
        body.rows = 2; body.required = true; body.placeholder = 'What is wrong, missing or worth re-reading?';
        send.type = 'submit'; note.setAttribute('aria-live', 'polite');
        who.required = true; who.placeholder = 'Your name'; who.setAttribute('aria-label', 'Your name');
        who.value = localStorage.getItem('atlasFeedbackName') || '';
        body.style.width = '100%';
        form.append(who, kind, body, send, note);
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const response = await fetch('/reader-feedback', {method: 'POST', headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({kind: kind.value, key, body: body.value, ...item, author: {type: 'human', name: who.value.trim()}})});
            localStorage.setItem('atlasFeedbackName', who.value.trim());
            note.textContent = response.ok ? ' Saved to the reader inbox.' : ' ' + await response.text();
            if (response.ok) send.disabled = true;
        });
        return form;
}

function table(key, heads, rows, cells, itemOf) {
    const t = el('table', null, 'findings-matrix dossier-table'), head = el('tr'), body = el('tbody');
    for (const h of [...heads, 'Where', '']) { const th = el('th', h); th.scope = 'col'; head.append(th); }
    const thead = el('thead'); thead.append(head); t.append(thead, body);
    for (const row of rows.slice(0, SHOW)) {
        const tr = el('tr');
        for (const c of cells(row)) { if (c instanceof Node) { const td = el('td'); td.append(c); tr.append(td); } else tr.append(el('td', c == null ? '' : String(c))); }
        tr.append(locatorCell(key, row.locator || row.firstSeen || row.opened || row.payoffAt, row.src || row.sources?.[0]), flagButton(key, itemOf(row)));
        body.append(tr);
        if (row.results?.length) {
            const more = el('tr'), details = el('td'), toggle = el('button', 'Outcomes (' + row.results.length + ')');
            details.colSpan = tr.cells.length;
            more.hidden = true;
            toggle.type = 'button';
            toggle.setAttribute('aria-expanded', 'false');
            toggle.addEventListener('click', () => {
                more.hidden = !more.hidden;
                toggle.setAttribute('aria-expanded', String(!more.hidden));
            });
            for (const result of row.results) {
                const line = el('p'), href = outputHref(key, result.src);
                line.append(el('strong', [result.when, evidence[result.label] || result.label].filter(Boolean).join(' · ')), ' ', result.what, ' ');
                const source = el(href ? 'a' : 'span', result.locator || result.src?.file || '');
                if (href) source.href = href;
                line.append(source);
                if (!href && result.src?.file && result.locator) line.append(' · ', result.src.file);
                details.append(line);
            }
            tr.cells[0].append(el('br'), toggle);
            more.append(details);
            body.append(more);
        }
    }
    return t;
}

const RENDER = {
    abilities: (key, d, rows) => table(key, ['Ability', 'Kind', 'Rank', 'Costs', 'Limits', 'Counters', 'Telegraph', 'Seen'], rows,
        a => [abilityCell(a), a.worldKind || a.kind, whatCell(a.rank), costsCell(a), limitsCell(a), whatCell(a.counters), whatCell(a.telegraph), a.mentions],
        a => ({pass: 'rules', item: a.id, locator: a.firstSeen, prefix: a.sources?.[0]?.prefix})),
    fights: (key, d, rows) => table(key, ['Sides', 'Decider', 'Kind', 'Set up', 'Reasoning', 'Outcome'], rows,
        f => [f.sides.join(' vs '), f.decider, f.deciderKind, f.setupAcrossBook, f.reasoning, f.outcome],
        f => ({pass: 'story', item: f.id, locator: f.locator, prefix: f.src?.prefix})),
    ledger: (key, d, rows) => table(key, ['Payoff', 'Resolves', 'Set up by', 'Set up at'], rows,
        l => [l.payoff, l.resolves, l.setup || 'no linked clue', l.setupAt], l => ({pass: 'story', item: l.payoff.slice(0, 200), locator: l.payoffAt})),
    reasoning: (key, d, rows) => table(key, ['Step', 'Kind', 'By'], rows, c => [c.what, c.kind, c.by],
        c => ({pass: 'story', item: c.what.slice(0, 200), locator: c.locator, prefix: c.src?.prefix})),
    threads: (key, d, rows) => table(key, ['Thread', 'Who', 'Steps', 'Last', 'Closed'], rows, t => [t.what, t.who.join(', '), t.steps, t.last, t.closed || 'open'],
        t => ({pass: 'story', item: t.id, locator: t.opened})),
    layers: (key, d, rows) => table(key, ['Layer', 'Scale', 'Introduced by', 'What the reader learns', 'From'], rows,
        l => [l.what, l.scale, l.via, l.gloss, l.from], l => ({pass: l.from === 'story' ? 'story' : 'census', item: l.what.slice(0, 200), locator: l.locator, prefix: l.src?.prefix})),
};

const LIST_OF = {threads: 'threads', fights: 'fights', clues: 'clues', ledger: 'ledger', abilities: 'abilities', layers: 'layers'};
function detailRows(row) {
    const dl = el('dl');
    for (const [k, v] of Object.entries(row)) {
        if (v == null || k === 'src' || k === 'sources' || (Array.isArray(v) && !v.length)) continue;
        const one = x => typeof x !== 'object' || !x ? String(x) : x.what ? [x.what, amountOf(x)].filter(Boolean).join(': ') + where(x) : x.name || x.id || JSON.stringify(x);
        const text = Array.isArray(v) ? v.map(one).join('; ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
        dl.append(el('dt', k), el('dd', text));
    }
    return dl;
}

function freshIds(d) {
    const a = d.changes?.added, ids = new Set();
    if (!a) return ids;
    for (const id of a.abilities) ids.add('a:' + id);
    for (const id of a.threads) ids.add('t:' + id);
    for (const id of a.fights) ids.add('f:' + id);
    const newLayers = new Set(a.layers);
    d.layers.forEach((l, i) => { if (newLayers.has(l.what)) ids.add('l:' + i); });
    return ids;
}

function timeline(host, d) {
    const graph = timelineGraph(d, {fresh: freshIds(d)});
    if (!graph.nodes.length) { host.append(el('p', 'Nothing placed yet: rows need chapter locators.')); return; }
    const byId = new Map(graph.nodes.map(n => [n.id, n]));
    boxCanvas({parent: host, title: `${d.title || d.key}: chapters ${graph.chapters[0]} to ${graph.chapters[1]}`, nodes: graph.nodes, edges: graph.edges,
        captions: graph.captions, kind: 'reader-dossier', startScale: 0.8,
        marks: [{key: 'threads', label: 'Thread'}, {key: 'fight', label: 'Fight, set up'}, {key: 'fight-unset', label: 'Fight, never explained'},
            {key: 'clues', label: 'Clue or question'}, {key: 'payoff', label: 'Payoff'}, {key: 'abilities', label: 'Ability'}, {key: 'layers', label: 'World layer'},
            {key: 'more', label: 'Folded: more in this span'}, {key: 'fresh', label: 'New since last read'}],
        select(id, inspector) {
            const node = byId.get(id);
            if (node.ref.kind === 'more') { inspector.append(el('small', node.lane), el('h2', node.label), el('p', node.subtitle)); const ul = el('ul'); for (const name of node.ref.names) ul.append(el('li', name)); inspector.append(ul, el('p', 'Open the Rows tab for every row.')); return; }
            const list = d[LIST_OF[node.ref.kind]] || [];
            const row = typeof node.ref.key === 'number' ? list[node.ref.key] : list.find(x => x.id === node.ref.key);
            inspector.append(el('small', node.lane), el('h2', node.label));
            if (row) inspector.append(detailRows(row));
            const loc = row?.locator || row?.firstSeen || row?.opened || row?.payoffAt || null;
            inspector.append(el('h3', 'Flag this'), flagForm(d.key, {pass: ['abilities'].includes(node.ref.kind) ? 'rules' : node.lane === 'layers' && row?.from !== 'story' ? 'census' : 'story',
                item: String(node.ref.key).slice(0, 200), ...(loc ? {locator: loc} : {})}));
        },
    });
}

function changeLine(c) {
    if (!c || !c.since) return 'First dossier snapshot for this book; later reads will show what changed.';
    const parts = Object.entries(c.added).filter(([, v]) => v.length).map(([k, v]) => `+${v.length} ${k}`);
    const lens = Object.entries(c.lensDelta || {}).map(([k, v]) => `${k} ${v > 0 ? '+' : ''}${v}`);
    return `Since ${c.since.slice(0, 16).replace('T', ' ')} UTC: ${[...parts, ...(c.story ? [`+${c.story} story shards`] : []), ...(c.rules17 ? [`+${c.rules17} ability-block shards`] : [])].join(', ') || 'no new items'}${lens.length ? ` (${lens.join(', ')})` : ''}.`;
}

function lensLine(lenses) {
    const pct = v => v == null ? 'n/a' : v + '%';
    return [`${lenses.abilities} abilities (cost ${pct(lenses.abilitiesWithCostPct)}, limit ${pct(lenses.abilitiesWithLimitPct)}, counter ${pct(lenses.abilitiesWithCounterPct)})`,
        `${lenses.fights} fights (set up ${pct(lenses.fightsSetUpPct)}, visible reasoning ${pct(lenses.fightsWithReasoningPct)})`,
        `${lenses.payoffs} payoffs (linked ${pct(lenses.payoffsLinkedPct)})`, `${lenses.reasoningSteps} reasoning steps`,
        `${lenses.threads} threads (${lenses.threadsClosed} closed)`, `${lenses.layers} world layers (via a person or institution ${pct(lenses.layersViaPersonPct)})`].join(' · ');
}

export async function readerDossierView({main, bookKey, whole = false}) {
    if (!document.getElementById('dossier-style')) {
        const style = document.createElement('style');
        style.id = 'dossier-style';
        style.textContent = '.dossier-table td,.dossier-table th{max-width:18rem;white-space:normal;overflow-wrap:anywhere;vertical-align:top}'
            + '.dossier-table [data-differs]{text-decoration:underline dotted;text-underline-offset:3px}.dossier-table td small{opacity:.8}'
            + '.dossier-table th{overflow-wrap:normal;word-break:normal;hyphens:none}.dossier-table th,.dossier-table button{white-space:nowrap}.dossier-table td[colspan]{max-width:none;text-align:left}.dossier-table td[colspan] p{margin:.5rem 0;line-height:1.5}'
            + DOSSIER_COLORS.map(([g, c]) => `.box-canvas[data-canvas-kind=reader-dossier] .canvas-box[data-group=${g}]{border-left:5px solid ${c}}.canvas-swatch.${g}{background:${c}}`).join('');
        document.head.append(style);
    }
    const sheet = el('article', null, 'sheet reading-outputs');
    sheet.append(el('h2', 'Reader dossier'));
    const pick = el('form'), input = el('input'), go = el('button', 'Open');
    input.value = bookKey || ''; input.placeholder = 'Book key, e.g. lotm2'; input.setAttribute('aria-label', 'Book key'); go.type = 'submit';
    pick.append(input, go);
    pick.addEventListener('submit', event => { event.preventDefault(); if (input.value.trim()) location.hash = '#library/dossier/' + input.value.trim(); });
    sheet.append(pick);
    main.replaceChildren(sheet);
    if (!bookKey || bookKey === 'lotm1') {
        const link = el('a', 'Explore Volume 1 choices', 'archive-link');
        link.href = '#world/lotm/reader-scenes/volume1-choices';
        const note = el('p', 'Lord of Mysteries · The historical scene archive is separate from the manual Volume 1 readings. ');
        note.append(link);
        sheet.append(note);
    }
    if (!bookKey) { sheet.append(el('p', 'Open a book to see its abilities, fights, clues, threads and world layers, joined across every read shard.')); return; }
    const status = el('p', 'Joining reader rows…'); status.setAttribute('aria-live', 'polite'); sheet.append(status);
    const scope = whole ? '' : readingQuery();
    const response = await fetch('/reader-dossier/' + encodeURIComponent(bookKey) + (scope ? '?' + scope : ''), {cache: 'no-store'});
    if (!sheet.isConnected) return;
    if (!response.ok) { status.textContent = await response.text(); return; }
    const d = await response.json();
    if (d.limited) {
        status.textContent = 'This page joins notes from every chapter, including ones past your limit.';
        const reveal = el('button', 'Show the whole book on this page');
        reveal.type = 'button';
        reveal.onclick = () => readerDossierView({main, bookKey, whole:true});
        sheet.append(reveal);
        return;
    }
    const wave = el('nav'), edition = el('a', 'Compare five-layer readings'), usage = el('a', 'Where readings are used');
    edition.href = '/studio#canvas?book=' + encodeURIComponent(d.key);
    usage.href = '/studio#canvas?uses=1';
    wave.append(edition, usage);
    sheet.append(wave);
    // Legacy shard counts describe this dossier. A wave can exist for a book with no legacy rows.
    fetch('/canvas-readings?uses=1', {cache:'no-store'}).then(r=>r.json()).then(data=>{
        if (!wave.isConnected) return;
        for (const item of data.entries || []) {
            if (!item.matched || !item.sources.some(s=>s.book===d.key)) continue;
            const route=el('a','Game comparison · '+item.life.split('-').join(' '));
            route.href='/studio#canvas?compare='+encodeURIComponent(item.study);
            wave.append(route);
        }
    }).catch(()=>{ /* Keep the local reading link available if play evidence is offline. */ });
    status.textContent = `${d.title || d.key} · profile: ${d.profile.label} · ${d.coverage.shards} shards (census ${d.coverage.census}, rules ${d.coverage.rules}, ability block ${d.coverage.rules17}, story ${d.coverage.story}) · ${d.feedbackOpen} open flags`;
    if (!d.coverage.shards && d.key === 'lotm1') {
        status.textContent = 'No manual readings indexed for this dossier.';
        return;
    }
    const agent = el('a', 'Agent JSON (with feedback)'); agent.href = `/reader-dossier/${d.key}?format=agent`;
    sheet.append(el('p', lensLine(d.lenses)), el('p', changeLine(d.changes)), el('p', d.lenses.note, 'note'), agent);
    const tabs = el('nav'), timeHost = el('section'), rowsHost = el('section');
    tabs.setAttribute('aria-label', 'Dossier views');
    const show = which => { timeHost.hidden = which !== 'time'; rowsHost.hidden = which !== 'rows'; for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.v === which)); };
    for (const [v, label] of [['time', 'Timeline'], ['rows', 'Rows']]) { const b = el('button', label); b.type = 'button'; b.dataset.v = v; b.addEventListener('click', () => show(v)); tabs.append(b); }
    sheet.append(tabs, timeHost, rowsHost);
    timeline(timeHost, d);
    show('time');
    for (const [id, label] of SECTIONS) {
        const rows = d[id] || [];
        const box = el('details'); box.open = id === 'abilities' || (id === 'fights' && rows.length > 0);
        box.append(el('summary', `${label} (${rows.length}${rows.length > SHOW ? `, first ${SHOW} shown` : ''})`));
        if (!rows.length) box.append(el('p', id === 'layers' ? 'No layers recorded.' : 'Not read yet. This needs the schema 1.7 story pass or ability block.'));
        else if (id === 'abilities') {
            const search = el('input'), hits = el('span'), host = el('div');
            search.type = 'search';
            search.placeholder = 'Find ability or outcome';
            search.setAttribute('aria-label', search.placeholder);
            hits.setAttribute('role', 'status');
            const render = () => {
                const q = search.value.trim().toLowerCase();
                const found = q ? rows.filter(a => [a.name, ...(a.names || []), ...(a.results || []).map(r => r.what)]
                    .some(text => text?.toLowerCase().includes(q))) : rows;
                hits.textContent = ' Showing ' + Math.min(SHOW, found.length) + ' of ' + found.length;
                host.replaceChildren(RENDER[id](d.key, d, found));
            };
            search.addEventListener('input', render);
            box.firstChild.textContent = label + ' (' + rows.length + ')';
            box.append(search, hits, host);
            render();
        } else box.append(RENDER[id](d.key, d, rows));
        rowsHost.append(box);
    }
}
