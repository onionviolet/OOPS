// The rules of each world and rulebook: pick a set, read a rule, see where it comes from.
// What a book says and what we made of it are never mixed: an interpretation always says so.
import {element as el} from '/canvas.mjs';
import {desk} from '/atlas-views.mjs';
import {worldTitle} from '/library-views.mjs';
import {limitWorld, readTo} from '/reading-order.mjs';

// Rules carry no chapter, so a limit can't sort them. Someone who set one is asked before any are shown, once per visit.
const asked = new Set();

const setName = w => {
    const own = w.id.replace(/^book\./, ''), title = worldTitle(own);
    const label = title !== own ? title : w.label.replace(/ \+ related recorded books$/, '');
    return label[0].toUpperCase() + label.slice(1);
};
const ask = async query => {
    const response = await fetch('/world-rules?' + new URLSearchParams(query));
    if (!response.ok) throw Error('The rules could not be loaded.');
    return response.json();
};
async function wholeSet(world) {
    const size = 100, first = await ask({world, limit: size}), rest = [];
    for (let offset = size; offset < first.total; offset += size) rest.push(ask({world, limit: size, offset}));
    return {...first, records: [first, ...await Promise.all(rest)].flatMap(page => page.records)};
}
const section = (title, ...content) => {const node = el('section'); node.append(el('h3', title), ...content); return node;};
const list = rows => {const ul = el('ul'); for (const row of rows) ul.append(el('li', row)); return ul;};
const link = (text, href) => {const a = el('a', text); a.href = href; return a;};
const words = value => Array.isArray(value) ? value.join('; ') : typeof value === 'object' ? JSON.stringify(value) : String(value);

function ruleRecord(parent, r) {
    const record = el('section', null, 'rule-record'), guess = r.sourceKind === 'interpretation';
    record.append(el('h2', r.statement), el('p', guess ? 'Our reading of the source, not its own words.' : 'What the source says, in our words.', guess ? 'rule-kind is-guess' : 'rule-kind'));
    const built = r.implementation.state;
    record.append(el('p', 'In OOPS · ' + (!built ? 'Nobody has recorded whether this is in the game.' : /^runs/.test(built) ? 'The game follows this rule.' : /^expressed/.test(built) ? 'Written into the game, not seen running.' : built.startsWith('blocked') ? 'Not in the game yet. Something it needs is missing.' : 'Listed for the game, not built.'), 'making-item-status'));
    const spoken = r.sources.speaker, books = r.sources.books;
    if (books.length) record.append(section('From', list(books)));
    if (spoken) record.append(section('Who says so', el('p', spoken[0].toUpperCase() + spoken.slice(1))));
    const told = Object.entries(r.particulars).filter(([, v]) => v && (!Array.isArray(v) || v.length));
    if (told.length) record.append(section('Details', list(told.map(([key, value]) => key.replaceAll('_', ' ') + ': ' + words(value)))));
    if (r.sources.note) record.append(section('Note', el('p', r.sources.note)));
    const behind = el('details'), thought = Object.entries(r.interpretation).filter(([, v]) => v && (!Array.isArray(v) || v.length));
    behind.append(el('summary', 'Exact record'), el('p', [r.id, r.name !== r.statement ? r.name : null].filter(Boolean).join(' · ')));
    if (r.sources.locators.length) behind.append(section('Exact places in the source', list(r.sources.locators)));
    if (thought.length) behind.append(section('How the game would use it', list(thought.map(([key, value]) => key.replaceAll('_', ' ') + ': ' + words(value)))));
    behind.append(section('In the game’s records', list([built || 'No state recorded', r.implementation.test ? 'Checked by ' + r.implementation.test : 'No check recorded', r.implementation.note].filter(Boolean))));
    if (r.sources.licence.length) behind.append(el('p', 'Licence: ' + r.sources.licence.join('; ')));
    for (const file of [r.sources, r.sources.detail].filter(Boolean)) behind.append(el('p', `${file.file}#${file.pointer} · SHA-256 ${file.sha256}`));
    const full = link('Open the full record', '/world-rule-evidence?record=' + encodeURIComponent(r.key)); full.target = '_blank'; full.rel = 'noopener';
    behind.append(full); record.append(behind); parent.append(record);
}

export async function worldRulesView({main, worldId = '', focus = ''}) {
    main.replaceChildren();
    const page = el('section', null, 'page'), status = el('p', 'Opening the rules…'); status.setAttribute('role', 'status'); page.append(status); main.append(page);
    let data;
    try {data = worldId ? await wholeSet(worldId) : await ask({limit: 1});}
    catch (error) {
        if (!page.isConnected) return;
        const again = el('button', 'Try again'); again.type = 'button'; again.onclick = () => worldRulesView({main, worldId, focus});
        page.replaceChildren(el('h1', 'World rules'), el('p', error.message, 'page-lead'), again); return;
    }
    if (!page.isConnected) return;
    if (worldId && readTo(limitWorld(worldId)) && !asked.has(worldId)) {
        const here = data.worlds.find(w => w.id === worldId), show = el('button', 'Show the rules'); show.type = 'button';
        show.onclick = () => {asked.add(worldId); worldRulesView({main, worldId, focus});};
        page.replaceChildren(el('h1', here ? setName(here) : 'World rules'), el('p', 'You’ve set how far you have read in this world. Rules aren’t written down with a chapter, so some of these may be ahead of you.', 'page-lead'), show); return;
    }
    page.remove();
    const inWorld = location.hash.startsWith('#world/'), base = inWorld ? location.hash.split('/').slice(0, 3).join('/') : '#library/rules/' + encodeURIComponent(worldId);
    const sets = data.worlds.map(w => ({...w, name: setName(w)})).sort((a, b) => a.name.localeCompare(b.name));
    if (!worldId) {
        desk({main, key: 'rule-sets', title: 'World rules', noun: 'sets of rules', placeholder: 'Find a book or game',
            rows: sets.map(w => ({id: w.id, name: w.name, line: w.count === 1 ? 'One rule' : w.count.toLocaleString() + ' rules', set: w})),
            groups: [{title: 'Rules', items: [{id: 'all', label: 'By name'}, {id: 'big', label: 'Longest first', rows: () => sets.slice().sort((a, b) => b.count - a.count).map(w => ({id: w.id, name: w.name, line: w.count.toLocaleString() + ' rules', set: w}))}]}],
            extra: [{title: 'More', items: [{label: 'Search every rule', href: '#find?type=rules'}, {label: 'Compare across worlds', href: '#systems'}]}],
            href: row => row.id ? '#library/rules/' + encodeURIComponent(row.id) + '/' : '#library/rules',
            open(row, record) {
                const node = el('section'), go = el('p'); node.append(el('h2', row.name), el('p', 'Loading a few of its rules…', 'record-names')); record.append(node);
                go.append(link(`Read all ${row.set.count.toLocaleString()} rules`, '#library/rules/' + encodeURIComponent(row.id)));
                ask({world: row.id, limit: 6}).then(found => {node.lastChild.replaceWith(section('A few of them', list(found.records.map(r => r.statement))), go);}, () => {node.lastChild.replaceWith(go);});
            }});
        return;
    }
    const here = sets.find(w => w.id === worldId), rows = data.records.map(r => ({id: r.key, name: r.statement, sentence: true, rule: r, line: r.sourceKind === 'interpretation' ? 'Our reading' : r.sources.books[0] || 'From the source', search: () => [r.id, r.name, ...r.sources.books, r.interpretation.mechanism]}));
    const said = rows.filter(r => r.rule.sourceKind !== 'interpretation'), read = rows.filter(r => r.rule.sourceKind === 'interpretation');
    const running = rows.filter(r => /^(?:runs|expressed)/.test(r.rule.implementation.state || ''));
    const part = (id, label, found) => found.length && found.length < rows.length ? [{id, label, count: found.length, rows: () => found}] : [];
    desk({main, key: 'rules/' + worldId, title: here ? here.name : 'World rules', noun: 'rules', placeholder: 'Find a rule', rows, focus: focus || null,
        empty: 'No rules have been written down for this world yet.',
        groups: [{title: 'Rules', items: [{id: 'all', label: 'All of them'}, ...part('said', 'What the source says', said), ...part('read', 'Our reading of it', read), ...part('run', 'In the game', running)]}],
        extra: [{title: 'More', items: [{label: 'Compare across worlds', href: '#systems?world=' + encodeURIComponent(worldId)}, {label: 'Other sets of rules', href: '#library/rules'}]}],
        href: row => row.id ? base + '/' + encodeURIComponent(row.id) : base, open: (row, record) => ruleRecord(record, row.rule)});
}
