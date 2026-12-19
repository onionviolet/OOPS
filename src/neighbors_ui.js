// The Village neighbors on screen: a Here chip in the Village and lines for "While you
// were away". It draws src/neighbors.js and owns no state.
import {neighborView, neighborWorld, startNeighbors} from './neighbors.js';
import {NEIGHBORS, CHAPTERS} from './neighbors_content.js';
import {ports, readPort, whenPortsReady} from './ui_ports.js';
import {registerDomain} from './domain_registry.js';
import {placeHerePanel} from './ui/here_kinds.js';
import {kitElement} from './ui/kit.js';

// The saved state once the life has one; before the first tick, the same start it will write.
function read() {
    const port = readPort('neighbors');
    const c = port?.context;
    if (!c || c.worldId !== 'base.frontier' || !(c.day > 0) || c.alive !== true) return null;
    return {c, state: port.state || startNeighbors(c.day)};
}

const el = (tag, cls = '', text = null) => kitElement(tag, cls, text);
const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };
const show = (node, on) => { if (node.hidden === on) node.hidden = !on; };
const ago = days => days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;

let panel = null, status, note, parcel, list, last = '', noteDay = 0;
const cards = new Map();

function act(id) {
    const now = read();
    if (!now) return;
    // The pressed button may turn unavailable or vanish; keep the keyboard beside the same person.
    const home = [...cards.values()].find(c => c.node.contains(document.activeElement))?.who || note;
    try {
        const result = ports().neighborAct(id, now.c);
        say(note, result?.messages?.join(' ') || '');
    } catch (error) { say(note, error.message); }
    noteDay = now.c.day;
    last = '';
    render();
    const focus = document.activeElement;
    if (!focus || focus === document.body || focus.disabled) home.focus({preventScroll: true});
}

function button(box, key, row) {
    let b = box.querySelector(`[data-neighbor-action="${key}"]`);
    if (!b) {
        b = el('button', 'neighbors-option');
        b.type = 'button'; b.dataset.neighborAction = key;
        b.append(el('span', 'neighbors-option__label'), el('small', 'neighbors-option__cost'), el('small', 'neighbors-option__why'));
        b.addEventListener('click', () => act(b.dataset.neighborAction));
        box.append(b);
    }
    const [label, cost, why] = b.children;
    say(label, row.label); say(cost, row.cost || ''); say(why, row.disabled ? row.reason || '' : '');
    if (b.disabled !== !!row.disabled) b.disabled = !!row.disabled;
    return b;
}

function card(person) {
    let found = cards.get(person.id);
    if (found) return found;
    const node = el('details', 'neighbors-person'), summary = el('summary');
    const name = el('strong'), headline = el('span', 'neighbors-person__headline');
    // The headline is this group's own state, so the shared "1 entry" counter stays off it.
    headline.dataset.groupOwnStatus = '';
    summary.append(name, headline);
    const who = el('p', 'neighbors-person__who'), doing = el('p'), clock = el('p', 'neighbors-person__clock');
    const options = el('div', 'neighbors-options'), working = el('p', 'neighbors-person__working'), history = el('ul', 'neighbors-history');
    node.dataset.neighbor = person.id;
    who.tabIndex = -1;
    node.append(summary, who, doing, clock, working, options, history);
    list.append(node);
    found = {node, name, headline, who, doing, clock, options, working, history, signature: ''};
    cards.set(person.id, found);
    return found;
}

function draw(person) {
    const at = card(person), trouble = person.trouble;
    say(at.name, `${person.name[0].toUpperCase()}${person.name.slice(1)}`);
    say(at.headline, trouble ? `${trouble.title} · ${trouble.working ? 'you are on it' : trouble.leftWords}` : 'nothing pressing');
    at.node.dataset.pressing = String(!!trouble && !trouble.working);
    say(at.who, `${person.role[0].toUpperCase()}${person.role.slice(1)} · ${person.words}.`);
    show(at.doing, !!trouble); say(at.doing, trouble?.doing || '');
    show(at.clock, !!trouble && !trouble.working);
    say(at.clock, !trouble ? '' : trouble.left <= 1 ? 'Today is the last day. After that it goes on without you.' : `${trouble.left} days counting today. After that it goes on without you.`);
    show(at.working, !!trouble?.working);
    say(at.working, trouble?.working ? `You are helping: ${trouble.working.label.toLowerCase()}. ${trouble.working.words}. Stay idle in the Village.` : '');
    const rows = [...(trouble?.options || []), ...(trouble?.working ? [{id: 'stop', label: 'Put the job down', disabled: false}] : []), ...(person.lesson ? [person.lesson] : [])];
    const keys = new Set(rows.map(r => r.id));
    for (const b of [...at.options.children]) if (!keys.has(b.dataset.neighborAction)) b.remove();
    for (const row of rows) button(at.options, row.id, row);
    const past = JSON.stringify(person.history);
    if (past !== at.signature) {
        at.signature = past;
        at.history.replaceChildren(...person.history.map(h => { const li = el('li', '', `${ago(h.ago)}: ${h.text}`); if (h.mine) li.dataset.mine = 'true'; return li; }));
    }
}

export function render() {
    if (!panel) return;
    const now = read();
    const here = !!now && now.c.location === 'Village';
    // Its chip reads the owner's own hidden flag (ui/here_kinds.js).
    show(panel, here);
    if (!here) return;
    if (now.c.day !== noteDay) say(note, '');
    const view = neighborView(now.state, now.c);
    const signature = JSON.stringify(view);
    if (signature === last) return;
    last = signature;
    const words = view.working ? 'you are lending a hand' : view.parcel ? 'something is waiting for you'
        : view.needing ? `${view.needing} need${view.needing === 1 ? 's' : ''} a hand` : 'all quiet';
    say(status, words);
    show(parcel, !!view.parcel);
    if (view.parcel) button(parcel, view.parcel.id, view.parcel);
    else parcel.replaceChildren();
    for (const person of view.people) draw(person);
}

function mount() {
    if (panel || typeof document === 'undefined' || !document.getElementById('location_actions_div')) return;
    panel = el('details', 'expedition_panel'); panel.id = 'neighbors_panel';
    const summary = el('summary'), title = el('span', '', 'Neighbours');
    // Its own words: the shared "3 of 6 ready" counter (ui_components.js) leaves this one alone.
    status = el('span'); status.dataset.groupStatus = ''; status.dataset.groupOwnStatus = '';
    summary.append(title, ' ', status);
    parcel = el('div', 'neighbors-options'); list = el('div');
    note = el('p', 'neighbors-note'); note.setAttribute('role', 'status'); note.tabIndex = -1;
    panel.append(summary, note, parcel, list);
    placeHerePanel(panel, 'act');
    render();
}

// The log already tells each story in full when you are there to hear it, so the
// digest names who and what moved on instead of printing the same sentence again.
function digestLine(news) {
    if (news.who === 'runner') return 'Word came back about the supply runner.';
    const name = NEIGHBORS.find(p => p.id === news.who).name, title = CHAPTERS[news.chapter].title;
    return `${name[0].toUpperCase()}${name.slice(1)}: ${title[0].toLowerCase()}${title.slice(1)} went on without you.`;
}

/** News the player did not make, on the game clock the return digest reads. */
export function neighborDigestRows(seenAt, clock) {
    const now = read();
    if (!now || !Number.isFinite(clock)) return [];
    const sinceMidnight = now.c.calendarMinute % 1440;
    return neighborWorld(now.state, now.c.day).news
        .filter(n => !n.mine)
        .map(n => ({text: digestLine(n), at: clock - sinceMidnight - (now.c.day - n.day) * 1440}))
        .filter(row => row.at > (seenAt ?? clock) && row.at <= clock);
}

registerDomain({id: 'neighbors_view', refresh: render});
whenPortsReady(mount);
