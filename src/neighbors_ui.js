// The Village neighbors on screen: a "Village folk" Here chip in the Village and lines for "While you
// were away". It draws src/neighbors.js and owns no state.
import {neighborView, neighborWorld, startNeighbors, awayNews, lessonOffer, villageStep, villageWords, regardWords, HANDS_BUSY, latestDeed} from './neighbors.js';
import {CHAPTERS, WORK_PAUSES} from './neighbors_content.js';
import {ports, readPort, whenPortsReady} from './ui_ports.js';
import {registerDomain} from './domain_registry.js';
import {placeHerePanel} from './ui/here_kinds.js';
import {kitElement} from './ui/kit.js';
import {centerModes} from './center_modes.js';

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

let panel = null, status, note, parcel, list, last = '', noteDay = 0, noteWork = false, busy = false;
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
    noteDay = now.c.day; noteWork = !!read()?.state.work;
    last = '';
    render();
    // A finished choice is already the newest line under its person: say it once.
    if ([...cards.values()].some(c => c.history.textContent.includes(note.textContent) && note.textContent)) say(note, '');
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
    const off = busy || !!row.disabled;
    say(label, row.label); say(cost, row.cost || ''); say(why, busy ? HANDS_BUSY : off ? row.reason || '' : '');
    if (b.disabled !== off) b.disabled = off;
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
    say(at.headline, trouble ? `${trouble.title} · ${trouble.working ? 'you are on it' : trouble.leftWords}` : person.tomorrow ? 'has more for you tomorrow' : 'nothing pressing');
    at.node.dataset.pressing = String(!!trouble && !trouble.working);
    say(at.who, `${person.role[0].toUpperCase()}${person.role.slice(1)} · ${person.words}.`);
    show(at.doing, !!trouble); say(at.doing, trouble?.doing || '');
    show(at.clock, !!trouble && !trouble.working);
    say(at.clock, !trouble ? '' : trouble.left <= 1 ? 'Today is the last day. After that it goes on without you.' : `${trouble.left} days counting today. After that it goes on without you.`);
    show(at.working, !!trouble?.working);
    say(at.working, trouble?.working ? `You are helping: ${trouble.working.label.toLowerCase()}. ${trouble.working.words}. Stay in the Village. ${WORK_PAUSES}` : '');
    // The job under way is described above; its own buttons would only say it is taken.
    const rows = [...(trouble?.working ? [] : trouble?.options || []), ...(trouble?.working ? [{id: 'stop', label: 'Put the job down', disabled: false}] : []), ...(person.lesson ? [person.lesson] : [])];
    const keys = new Set(rows.map(r => r.id));
    for (const b of [...at.options.children]) if (!keys.has(b.dataset.neighborAction)) b.remove();
    for (const row of rows) button(at.options, row.id, row);
    const past = JSON.stringify(person.history);
    if (past !== at.signature) {
        at.signature = past;
        at.history.replaceChildren(...person.history.map(h => { const li = el('li', '', `${ago(h.ago)}: ${h.text}`); if (h.mine) li.dataset.mine = 'true'; return li; }));
    }
}

/** What Wend would give for this item, for the item's own page. */
const offerFor = id => { const now = read(); return now ? lessonOffer(now.state, now.c, id) : ''; };
const OFFERED = ['Rat pelt', 'Linen cloth'];
let offered = null;
// Item pages are drawn once and kept, so draw the bag again when what Wend wants has changed.
function refreshOffers() {
    const words = OFFERED.map(offerFor).join('|');
    if (offered !== null && offered !== words) readPort('refreshBag');
    offered = words;
}

export function render() {
    refreshOffers();
    if (!panel) return;
    // Crafting and travel rebuild the action list, which drops what was added to it.
    if (!panel.isConnected && document.getElementById('location_actions_div')) placeHerePanel(panel, 'act');
    const now = read();
    const here = !!now && now.c.location === 'Village';
    // Its chip reads the owner's own hidden flag (ui/here_kinds.js).
    show(panel, here);
    if (!here) return;
    if (now.c.day !== noteDay) say(note, '');
    const view = neighborView(now.state, now.c);
    // "Stay idle while the work gets done" is over once the work is.
    if (noteWork && !view.working) { say(note, ''); noteWork = false; }
    const more = view.people.find(p => p.tomorrow);
    // The people can be read about during work; what the buttons do has to wait for free hands.
    busy = now.c.idle === false;
    const signature = JSON.stringify([busy, view]);
    if (signature === last) return;
    last = signature;
    const words = view.working ? 'you are lending a hand' : view.parcel ? 'something is waiting for you'
        : view.needing ? `${view.needing} need${view.needing === 1 ? 's' : ''} a hand` : more ? `${more.name} ${more.id === 'pennicks' ? 'have' : 'has'} more for you tomorrow` : 'all quiet';
    say(status, words);
    show(parcel, !!view.parcel);
    if (view.parcel) button(parcel, view.parcel.id, view.parcel);
    else parcel.replaceChildren();
    for (const person of view.people) draw(person);
}

function mount() {
    if (panel || typeof document === 'undefined' || !document.getElementById('location_actions_div')) return;
    panel = el('details', 'expedition_panel'); panel.id = 'neighbors_panel';
    const summary = el('summary'), title = el('span', '', 'Village folk');
    // Its own words: the shared "3 of 6 ready" counter (ui_components.js) leaves this one alone.
    status = el('span'); status.dataset.groupStatus = ''; status.dataset.groupOwnStatus = '';
    summary.append(title, ' ', status);
    parcel = el('div', 'neighbors-options'); list = el('div');
    note = el('p', 'neighbors-note'); note.setAttribute('role', 'status'); note.tabIndex = -1;
    panel.append(summary, note, parcel, list);
    placeHerePanel(panel, 'act');
    render();
}

/** What goes on without the player tonight, while they are in the Village to do something about it. */
const needing = lastDay => {
    const now = read();
    if (!now || now.c.location !== 'Village') return [];
    return neighborView(now.state, now.c).people.filter(p => p.trouble && !p.trouble.working && p.trouble.left <= lastDay)
        .sort((a, b) => a.trouble.left - b.trouble.left).map(p => ({id: p.id, name: p.name, title: p.trouble.title, plural: p.id === 'pennicks'}));
};
export const neighborsDue = () => needing(1);
/** Everyone who could use a hand, the most pressing first. */
export const neighborsNeeding = () => needing(Infinity);

/** What helping one of the village folk has come to, by the name they go by: {regard, deeds}, or null for anyone else. */
export function neighborKnows(name) {
    const now = read(), person = now && neighborView(now.state, now.c).people.find(p => p.name === name);
    return person ? {regard: person.regard, deeds: person.history.filter(h => h.mine).map(h => h.text)} : null;
}

const PEOPLE = {oldCraftsman: 'wend', villageElder: 'hesk', villageGuard: 'harl', villageTrader: 'dunstan'};
/** The same for the People panel, by the person's own id: the name they go by, their word for you and what they saw you do; null before you have done anything for them. */
export function neighborFolk(id) {
    const now = Object.hasOwn(PEOPLE, id) ? read() : null, person = now && neighborView(now.state, now.c).people.find(p => p.id === PEOPLE[id]);
    const deeds = (person?.history || []).filter(h => h.mine).map(h => h.text);
    return deeds.length || person?.regard > 0 ? {name: person.name, words: regardWords(person.regard, person.plural), deeds} : null;
}

/** The job the player is lending a hand with, in words for the work line; '' when none. */
export function neighborWork() {
    const now = read();
    const working = now && neighborView(now.state, now.c).working;
    return working ? `${working.label} · ${working.words}` : '';
}

/** The way to Wend's lesson through his own work, for a player who has already lent a neighbour a hand; null otherwise. */
export function neighborRoute() {
    const now = read();
    if (!now || now.c.taught || !(now.state.work || now.state.acts.some(a => a.t !== 'favor'))) return null;
    const view = neighborView(now.state, now.c), wend = view.people.find(p => p.id === 'wend');
    if (view.working) return {who: view.people.find(p => p.trouble?.working).id, working: view.working.label, left: view.working.words};
    if (wend.trouble) return {job: wend.trouble.title, teaches: CHAPTERS[wend.trouble.id].help.some(o => o.teaches && !o.retired)};
    return wend.tomorrow ? {tomorrow: true} : null;
}

/** What the Village has next for a life that has lent a hand (neighbors.js), with the sentence that says it; null for any other. */
export function villageLead() {
    const now = read(), step = now && villageStep(now.state, now.c);
    return step ? {...step, words: villageWords(step, now.c)} : null;
}

/** Open the Village folk group on one person. */
export function openNeighbors(who) {
    mount();
    if (!panel) return;
    // Crafting or another centre view may be covering the Village actions.
    try { centerModes().showHere(); } catch { /* no centre frame in this layout */ }
    // The action list and its chips are rebuilt as the centre view closes, at no fixed moment:
    // wait for the chip itself (two seconds at most), then open it.
    const arrive = tries => {
        render();
        const chip = [...document.querySelectorAll('#here_chips .here-chip')].find(b => b.textContent.startsWith('Village folk'));
        if (!chip && tries > 0) { setTimeout(() => arrive(tries - 1), 100); return; }
        if (chip && panel.dataset.hereChipOpen !== 'true') chip.click();
        panel.open = true;
        const found = cards.get(who);
        if (found) { found.node.open = true; found.node.querySelector('summary')?.focus(); found.node.scrollIntoView?.({block: 'nearest'}); }
    };
    setTimeout(() => arrive(20), 50);
}

/** What the player's own last deed came to, for the head of Reports; null when there is nothing fresh. */
export const deedOutcome = () => { const now = read(); return now ? latestDeed(now.state, now.c.day) : null; };

/** News the player did not make, on the game clock the return digest reads. */
export function neighborDigestRows(seenAt, clock) {
    const now = read();
    if (!now || !Number.isFinite(clock)) return [];
    const sinceMidnight = now.c.calendarMinute % 1440;
    return awayNews(neighborWorld(now.state, now.c.day))
        .map(n => ({text: n.text, at: clock - sinceMidnight - (now.c.day - n.day) * 1440}))
        .filter(row => row.at > (seenAt ?? clock) && row.at <= clock);
}

registerDomain({id: 'neighbors_view', refresh: render, commands: {lessonOffer: offerFor}});
whenPortsReady(mount);
