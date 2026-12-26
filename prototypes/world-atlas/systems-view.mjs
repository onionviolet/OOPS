// One idea at a time (spending points, time loops, sharing credit for a kill) and how each book handles it.
import {element as el} from '/canvas.mjs';
import {desk} from '/atlas-views.mjs';
import {worldTitle} from '/library-views.mjs';

const link = (text, href) => {const a = el('a', text); a.href = href; return a;};
// How sure each case is. Read in the book needs no label; everything weaker says what it is.
const BASIS = {implied: 'Guess from the reading', secondary: 'From someone else’s summary, not the book', bg: 'General knowledge, not checked in the book', chapter: 'Chapter known, exact spot not'};
const plays = article => /reading.only/i.test(article.playStatus) ? null : article.playStatus;
const bookName = name => {const title = worldTitle(name); return title[0].toUpperCase() + title.slice(1);};

export async function systemsView({main, systemId}) {
    main.replaceChildren();
    const page = el('section', null, 'page'), loading = el('p', 'Opening the systems…');
    loading.setAttribute('role', 'status'); page.append(loading); main.append(page);
    let articles;
    try {
        const response = await fetch('/systems-data');
        if (!response.ok) throw Error('The systems could not be loaded.');
        ({articles} = await response.json());
    } catch (error) {
        if (!page.isConnected) return;
        const again = el('button', 'Try again'); again.type = 'button'; again.onclick = () => systemsView({main, systemId});
        page.replaceChildren(el('h1', 'Systems'), el('p', error.message, 'page-lead'), again); return;
    }
    if (!page.isConnected) return;
    page.remove();
    const query = location.hash.split('?')[1] || '', params = new URLSearchParams(query), world = params.get('world'), byId = new Map(articles.map(a => [a.id, a]));
    const rows = articles.map(a => ({id: a.id, name: a.label, article: a, search: () => [a.id, a.definition, ...a.cases.flatMap(c => [c.book, c.statement])],
        line: () => {const books = new Set(a.cases.map(c => c.book)).size; return [books ? books === 1 ? 'One book' : books + ' books' : 'No books compared yet', plays(a) ? plays(a) + ' in OOPS' : null].filter(Boolean).join(' · ');}}));
    const inGame = rows.filter(r => plays(r.article)), only = rows.filter(r => !plays(r.article)), here = world ? rows.filter(r => r.article.cases.some(c => c.world === world)) : [];
    const books = [...Map.groupBy(rows.flatMap(r => [...new Set(r.article.cases.map(c => c.book))].map(book => [book, r])), ([book]) => book)].sort((a, b) => b[1].length - a[1].length).slice(0, 12);
    const suffix = world ? '?world=' + encodeURIComponent(world) : '';
    desk({main, key: 'systems' + suffix, title: world ? 'Systems in ' + worldTitle(world) : 'Systems', noun: 'systems', placeholder: 'Find a system or a book', rows, focus: systemId || null,
        groups: [{title: 'Systems', items: [...(world ? [{id: 'world', label: worldTitle(world), count: here.length, rows: () => here}] : []), {id: 'all', label: 'All of them'}, {id: 'game', label: 'You can play it', count: inGame.length, rows: () => inGame}, {id: 'books', label: 'Only in books so far', count: only.length, rows: () => only}]},
            {title: 'By book', items: books.map(([book, found]) => ({id: 'book:' + book, label: bookName(book), count: found.length, rows: () => found.map(([, row]) => row)}))}],
        empty: 'No systems have been compared yet.', href: row => (row.id ? '#systems/' + row.id : '#systems') + suffix,
        open(row, parent) {
            const a = row.article, record = el('section', null, 'system-record');
            record.append(el('h2', a.label), el('p', a.definition, 'record-line'));
            const state = el('p', 'In OOPS · ', 'making-item-status');
            state.append(plays(a) ? plays(a) + '. ' : 'Not in the game yet. ', link(a.playReceipt ? 'See it played' : 'See what is recorded', a.evidence)); record.append(state);
            const compared = el('section'), list = el('ul', null, 'system-cases'); compared.append(el('h3', 'In each book'));
            for (const c of a.cases) {
                const li = el('li'); li.dataset.systemCell = c.id;
                if (params.get('cell') === c.id) {li.tabIndex = -1; li.dataset.selected = 'true';}
                const note = el('small'), basis = c.qualification ?? BASIS[c.confidence];
                if (c.confidence === 'implied') note.append(el('span', 'Guess', 'guess')); else if (basis) note.append(el('span', basis, 'guess'));
                note.append(link('Open the source', c.cite), el('span', ' · ' + c.source, 'full-source'));
                li.append(el('strong', bookName(c.book)), ' ', c.statement, note); list.append(li);
            }
            compared.append(a.cases.length ? list : el('p', 'No books compared yet.')); record.append(compared);
            if (a.variations.length) {const section = el('section'), ul = el('ul'); section.append(el('h3', 'Edge cases')); for (const v of a.variations) ul.append(el('li', v)); section.append(ul); record.append(section);}
            const related = a.related.map(id => byId.get(id)).filter(Boolean);
            if (related.length) {const section = el('section'), p = el('p'); related.forEach((r, i) => p.append(i ? ', ' : '', link(r.label, '#systems/' + r.id + suffix))); section.append(el('h3', 'Close to'), p); record.append(section);}
            const behind = el('details'); behind.append(el('summary', 'Record'), el('p', [a.id, a.playReceipt ? 'Played: ' + a.playReceipt.life + ', ' + a.playReceipt.action : null, a.playGap].filter(Boolean).join(' · ')));
            record.append(behind); parent.append(record);
            parent.querySelector('[data-selected]')?.scrollIntoView({block: 'center'});
        }});
}
