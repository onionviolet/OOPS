import {registerDomain} from './domain_registry.js';
import {readPort, whenPortsReady} from './ui_ports.js';
import {node, visibleRenderer} from './reference_kit.js';
import {expandWorkspaceModule} from './workspace_layout.js';
import {observerView} from './observer_view.js';
import {figureText} from './ui/figure.js';
import {mountFormSwitch} from './ui/figure_forms.js';
const boardForms = new Map(); // form chosen per board, kept across redraws (bk-forms)
const shelfOpen = new Map(), shelfExpanded = new Map(); // day-shelf open and expanded state, memory only, never saved
import {knowledgeView, knowsLine, caseLine, knowsByDay, knowsFilter, KNOWS_BASES} from './knowledge_view.js';
import {whoKnowsFor, whoKnowsLine, askRows} from './who_knows_view.js';
import {relationshipWebPeople} from './relationship_web_view.js';
import {registerChangeCounter} from './change_badges.js';

// LTU4: the Journal's Knows tab. It sits beside Quests and Anthology in the existing Journal tab
// bar, so the native tab switcher and active-button styling apply unchanged. The list is the text
// form and the default view; the board (RPX12) draws the same rows and carries the same text.
// Everything comes from knowledge_view.js through the seat observer; nothing here is saved.
// People keep their own panel (UR74): this tab links there instead of copying it.

// KNW26: day shelves as <details>. A shelf lists `shown` rows; "Show N more" reveals the rest in place.
function dayShelves(rows, clock, scope, makeLi, forceOpen = false) {
    const wrap = node('div');
    for (const shelf of knowsByDay(rows, {clock})) {
        const stateKey = `${scope}:${shelf.id}`;
        const details = node('details', null, {'data-shelf': shelf.id});
        details.open = forceOpen || (shelfOpen.has(stateKey) ? shelfOpen.get(stateKey) : shelf.open);
        details.addEventListener('toggle', () => { if (!forceOpen) shelfOpen.set(stateKey, details.open); });
        const ul = node('ul');
        const fill = () => {
            ul.replaceChildren();
            const count = shelfExpanded.get(stateKey) ? shelf.rows.length : shelf.shown;
            for (const row of shelf.rows.slice(0, count)) ul.append(makeLi(row));
            if (count < shelf.rows.length) {
                const more = node('button', `Show ${shelf.rows.length - count} more`, {type: 'button', 'data-shelf-more': shelf.id});
                more.onclick = () => { shelfExpanded.set(stateKey, true); fill(); };
                const li = node('li'); li.append(more); ul.append(li);
            }
        };
        fill();
        details.append(node('summary', `${shelf.label} (${shelf.rows.length})`), ul);
        wrap.append(details);
    }
    return wrap;
}

function mountKnowsTab() {
    const bar = document.getElementById('journal_control_div'), content = document.getElementById('journal_content_div');
    if (!bar || !content || document.getElementById('journal_show_knows')) return null;
    const tab = node('button', 'Knows', {id: 'journal_show_knows', type: 'button', class: 'journal_control_button', title: 'What you know, how you came to know it, and what is still open'});
    const box = node('section', null, {id: 'knows_box_div', class: 'knows-box', 'aria-label': 'What you know'});
    box.style.display = 'none';
    const views = node('div', null, {role: 'group', 'aria-label': 'Knows view', class: 'flex_wrap'});
    const casesButton = node('button', 'Cases', {type: 'button', class: 'journal_control_button active_selection_button', 'aria-pressed': 'true'});
    const listButton = node('button', 'List', {type: 'button', class: 'journal_control_button', 'aria-pressed': 'false'});
    const boardButton = node('button', 'Board', {type: 'button', class: 'journal_control_button', 'aria-pressed': 'false'});
    views.append(casesButton, listButton, boardButton);
    const status = node('p', '', {role: 'status', 'aria-live': 'polite', class: 'reference-empty'});
    // KNW26 find bar (O3): view state only, in memory, never saved. Filters the List and the loose shelf.
    const find = node('div', null, {class: 'flex_wrap', role: 'search', 'aria-label': 'Find in what you know'});
    const findLabel = node('label', 'Find a note ', {});
    const findInput = node('input', null, {type: 'search', 'aria-label': 'Find a note', 'data-knows-find': ''});
    findLabel.append(findInput);
    const chipBar = node('span', null, {role: 'group', 'aria-label': 'How you came to know it', class: 'flex_wrap'});
    const findCount = node('p', '', {role: 'status', 'aria-live': 'polite', class: 'reference-empty', 'data-knows-count': ''});
    let findText = '', findBasis = null, findTimer = 0;
    const chips = KNOWS_BASES.map(b => {
        const chip = node('button', b.label, {type: 'button', class: 'journal_control_button', 'aria-pressed': 'false', 'data-knows-basis': b.id});
        chip.onclick = () => { findBasis = findBasis === b.id ? null : b.id; for (const c of chips) { const on = c.dataset.knowsBasis === findBasis; c.setAttribute('aria-pressed', String(on)); c.classList.toggle('active_selection_button', on); } render(true); };
        return chip;
    });
    chipBar.append(...chips);
    findInput.oninput = () => { clearTimeout(findTimer); findTimer = setTimeout(() => { findText = findInput.value; render(true); }, 150); };
    find.append(findLabel, chipBar);
    const canAsk = node('section', null, {class: 'knows-ask', 'aria-label': 'Who you can ask'}), who = node('section', null, {class: 'knows-who', 'aria-label': 'Who else knows'}), cases = node('div', null, {class: 'knows-cases'}), list = node('div', null, {class: 'knows-list'}), board = node('div', null, {class: 'knows-board'});
    list.hidden = true; board.hidden = true;
    const people = node('button', 'Open People', {type: 'button', title: 'What you know about each person is kept in the People panel'});
    people.onclick = () => expandWorkspaceModule('known-people');
    box.append(node('h3', 'What you know'), node('p', 'What you know, how you came to know it, and what is still open.'), views, status, find, findCount, cases, canAsk, who, list, board, people);
    const notebook = document.getElementById('journal_show_notebook');
    bar.insertBefore(tab, notebook || null);
    content.append(box);

    let mode = 'cases';
    const setMode = next => {
        mode = next; cases.hidden = mode !== 'cases'; list.hidden = mode !== 'list'; board.hidden = mode !== 'board';
        for (const [button, id] of [[casesButton, 'cases'], [listButton, 'list'], [boardButton, 'board']]) { button.setAttribute('aria-pressed', String(mode === id)); button.classList.toggle('active_selection_button', mode === id); }
        render(true);
    };
    casesButton.onclick = () => setMode('cases'); listButton.onclick = () => setMode('list'); boardButton.onclick = () => setMode('board');
    tab.onclick = () => { for (const child of content.children) child.style.display = 'none'; box.style.display = 'block'; render(true); };

    const render = visibleRenderer(box, () => {
        const state = readPort('expansion');
        if (!state) return {mode, rows: [], groups: [], cases: [], glance: '', board: null, clock: undefined};
        const observer = observerView(state), base = knowledgeView(observer, {clock: state.clock});
        let whoRows = [], askList = [];
        try { whoRows = whoKnowsFor(observer, state, base.rows, relationshipWebPeople(state, observer.facts())); askList = askRows(observer, state, relationshipWebPeople(state, observer.facts())); } catch { whoRows = []; askList = []; }
        return {mode, ...base, whoRows, askList, clock: state.clock};
    }, view => {
        status.textContent = view.rows.length ? `${view.glance}. Open lines are questions you asked that have no answer yet.` : 'Nothing learned yet. Look around, ask, read or think, and it is kept here.';
        canAsk.replaceChildren(); canAsk.hidden = !view.askList?.length;
        if (view.askList?.length) {
            const ul = node('ul');
            for (const a of view.askList) {
                const li = node('li', `${a.name}: ${a.topic} `), ask = node('button', 'Ask', {type: 'button', title: a.reason, 'data-ask': a.personId});
                ask.disabled = !a.canAsk; ask.onclick = () => globalThis.start_dialogue?.(a.personId);
                li.append(ask); ul.append(li);
            }
            canAsk.append(node('h4', 'Who you can ask'), ul);
        }
        who.replaceChildren(); who.hidden = !view.whoRows?.length;
        for (const entry of view.whoRows || []) {
            const section = node('div', null, {class: 'knows-who-row', 'data-who-key': entry.key}), ul = node('ul');
            for (const w of entry.who) {
                const li = node('li', whoKnowsLine(entry, w) + ' '), ask = node('button', 'Ask', {type: 'button', title: w.askReason, 'data-ask': w.id});
                ask.disabled = !w.canAsk; ask.onclick = () => globalThis.start_dialogue?.(w.id);
                li.append(ask); ul.append(li);
            }
            section.append(node('h4', `Who else knows: ${entry.text}`), ul); who.append(section);
        }
        const filtering = !!(findText.trim() || findBasis), q = {text: findText, basis: findBasis};
        const looseRows = view.cases.find(c => c.id === 'loose')?.rows || [], listRows = view.rows.filter(r => !r.intent);
        const pool = view.mode === 'list' ? listRows : looseRows, hits = knowsFilter(pool, q);
        findCount.hidden = !filtering; findCount.textContent = filtering ? `${hits.length} of ${pool.length} notes match` : '';
        cases.replaceChildren();
        for (const c of view.cases) {
            const section = node('section', null, {class: 'knows-case', 'data-case': c.id});
            section.style.marginBlock = 'var(--ui-space-2)';
            const makeLi = row => { const li = node('li', caseLine(row)); li.dataset.certainty = row.certainty; return li; };
            const h = node('h4', `${c.label} · `);
            h.append(node('span', c.status, {class: 'knows-case-status'}));
            section.append(h, c.id === 'loose' ? dayShelves(knowsFilter(c.rows, q), view.clock, 'loose', makeLi, filtering) : (() => { const ul = node('ul'); for (const row of c.rows) ul.append(makeLi(row)); return ul; })());
            cases.append(section);
        }
        list.replaceChildren();
        const listLi = row => { const li = node('li', knowsLine(row)); li.dataset.certainty = row.certainty; return li; };
        const plain = knowsFilter(listRows, q);
        if (plain.length) list.append(dayShelves(plain, view.clock, 'list', listLi, filtering));
        const plans = view.groups.find(g => g.id === 'intent');
        if (plans?.rows.length) {
            const section = node('section', null, {'data-certainty': plans.id}), ul = node('ul');
            for (const row of plans.rows) ul.append(listLi(row));
            section.append(node('h4', `${plans.label} (${plans.rows.length})`), ul);
            list.append(section);
        }
        if (view.mode === 'board' && view.board) {
            mountFormSwitch(board, view.board, {idPrefix: 'knows-board', text: true, memory: boardForms, forms: ['web', 'table', 'sentences']});
            board.dataset.text = figureText(view.board);
        } else board.replaceChildren();
    });
    whenPortsReady(() => render(true));
    return {render, tab, box};
}

let home = null;
registerDomain({id: 'knowledge-home', deps: [], initialState: () => null, refresh: () => home?.render(false), panels: [() => { home = mountKnowsTab(); }]});

// GU8: a count on the Knows route of lines learned since the tab was last on screen.
registerChangeCounter('records:knows', {read: () => { const state = readPort('expansion'); return state ? Object.keys(observerView(state).knowledge()) : null; },
    showing: () => !!home?.box.checkVisibility?.()});
