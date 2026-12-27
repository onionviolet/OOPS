// The people of the Village on screen: one "Village folk" Here chip, one card a person, and lines for "While you were
// away". A card holds what they are doing now and what can be done about it (living_village/view_panel.js), their old
// troubles (src/neighbors.js) and, for Corrie, what she asks at the well (absorb_c2/panel.js). It owns no state.
import {neighborView, neighborWorld, startNeighbors, awayNews, lessonOffer, villageStep, villageWords, regardWords, HANDS_BUSY} from './neighbors.js';
import {CHAPTERS, WORK_PAUSES} from './neighbors_content.js';
import {ports, readPort, whenPortsReady} from './ui_ports.js';
import {registerDomain} from './domain_registry.js';
import {placeHerePanel} from './ui/here_kinds.js';
import {kitElement} from './ui/kit.js';
import {centerModes} from './center_modes.js';
import {presenceOf} from './living_village/view.js';
import {callsHere, drawCalls, drawCard, drawHands, drawPlace, folkNow, pressWay, villageStamp} from './living_village/view_panel.js';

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

let panel = null, status, note, parcel, list, calls, around, yard, last = '', stamp = null, noteDay = 0, noteWork = false, noteClock = 0, busy = false, folk = null, greeted = false;
const cards = new Map();

// Who stands behind each card. The Pennicks are two people with one door.
const MEMBERS = {wend: ['wend'], hesk: ['hesk'], pennicks: ['red', 'gray'], harl: ['harl'], dunstan: ['dunstan'], corrie: ['corrie']};
const CORRIE = {id: 'corrie', name: 'Corrie', role: 'supply runner', words: 'drives the Town cart', trouble: null, lesson: null, history: []};

/** One of the living Village's own choices. */
function press(id) {
    const home = [...cards.values()].find(c => c.node.contains(document.activeElement))?.node.querySelector('summary') || note;
    try { say(note, pressWay(id)); } catch (error) { say(note, error.message); }
    const after = read(); noteDay = after?.c.day ?? noteDay; noteClock = after?.c.calendarMinute ?? 0;
    last = ''; stamp = null; render();
    // The pressed button may be gone; keep the keyboard on the same person, or on what came of it.
    const focus = document.activeElement;
    if (!focus || focus === document.body || focus.disabled) home.focus({preventScroll: true});
}

function act(id) {
    const now = read();
    if (!now) return;
    // The pressed button may turn unavailable or vanish; keep the keyboard beside the same person.
    const home = [...cards.values()].find(c => c.node.contains(document.activeElement))?.who || note;
    try {
        const result = ports().neighborAct(id, now.c);
        say(note, result?.messages?.join(' ') || '');
    } catch (error) { say(note, error.message); }
    noteDay = now.c.day; noteClock = now.c.calendarMinute ?? 0; noteWork = !!read()?.state.work;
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
    const name = el('strong', 'neighbors-person__name'), headline = el('span', 'neighbors-person__headline'), need = el('span', 'neighbors-person__need');
    // The headline is this group's own state, so the shared "1 entry" counter stays off it.
    headline.dataset.groupOwnStatus = '';
    summary.append(name, headline, need);
    const who = el('p', 'neighbors-person__who'), doing = el('p'), clock = el('p', 'neighbors-person__clock');
    const options = el('div', 'neighbors-options'), working = el('p', 'neighbors-person__working'), history = el('ul', 'neighbors-history'), living = el('div'), slot = el('div'), out = el('p', 'neighbors-person__who');
    node.dataset.neighbor = person.id;
    who.tabIndex = -1;
    node.append(summary, who, slot, doing, clock, working, out, options, living, history);
    node.addEventListener('toggle', () => { if (node.open) { stamp = null; render(); } });
    list.append(node);
    found = {node, name, headline, need, who, doing, clock, options, working, history, living, slot, out, signature: ''};
    cards.set(person.id, found);
    return found;
}

/** What the people behind a card are doing, in one line; null when nobody can say. */
function stateOf(id) {
    const rows = folk && MEMBERS[id].map(who => folk[who]); if (!rows) return null;
    const here = rows.filter(r => r.here), told = here.length ? here : [rows.find(r => r.seen) ?? rows[0]];
    return {here: here.length > 0, eager: here.some(r => r.eager), asleep: here.length > 0 && here.every(r => r.asleep), text: rows.length > 1 && here.length ? told.map(r => `${r.name} ${r.text}`).join('; ') : rows.length > 1 && told[0].seen ? told[0].text.replace('out; ', `out; ${told[0].name} `) : told[0].text};
}

function draw(person) {
    const at = card(person), trouble = person.trouble, state = stateOf(person.id), out = !!state && !state.here;
    say(at.name, `${person.name[0].toUpperCase()}${person.name.slice(1)}`);
    const old = trouble ? `${trouble.title} · ${trouble.working ? 'you are on it' : trouble.leftWords}` : person.tomorrow ? 'has more for you tomorrow' : state ? '' : 'nothing pressing';
    // Without a living Village to ask, the old trouble is the headline, as it always was.
    say(at.headline, state ? state.text : old); say(at.need, state ? [at.slot.childElementCount ? 'has something to ask you' : '', old, state.eager ? 'has something to tell you' : ''].filter(Boolean).join(' · ') : '');
    show(at.need, !!at.need.textContent);
    at.node.dataset.pressing = String(!!trouble && !trouble.working || at.slot.childElementCount > 0); at.node.dataset.out = String(out);
    show(at.out, out && !!trouble && !trouble.working);
    say(at.out, `${person.name[0].toUpperCase()}${person.name.slice(1)} ${person.id === 'pennicks' ? 'are' : 'is'} out. The work is still here to be done.`);
    say(at.who, `${person.role[0].toUpperCase()}${person.role.slice(1)} · ${person.words}.`);
    show(at.doing, !!trouble); say(at.doing, trouble?.doing || '');
    show(at.clock, !!trouble && !trouble.working);
    say(at.clock, !trouble ? '' : trouble.left <= 1 ? 'Today is the last day. After that it goes on without you.' : `${trouble.left} days counting today. After that it goes on without you.`);
    show(at.working, !!trouble?.working);
    say(at.working, trouble?.working ? `You are helping: ${trouble.working.label.toLowerCase()}. ${trouble.working.words}. Stay in the Village. ${WORK_PAUSES}` : '');
    // The job under way is described above; its own buttons would only say it is taken.
    const rows = [...(trouble?.working ? [] : trouble?.options || []), ...(trouble?.working ? [{id: 'stop', label: 'Put the job down', disabled: false}] : []), ...(person.lesson ? [out ? {...person.lesson, disabled: true, reason: 'Nobody is here to teach it just now.'} : person.lesson] : [])];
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
    if (!panel.isConnected && document.getElementById('location_actions_div')) placeHerePanel(panel, 'act', '', {first: true});
    const now = read();
    folk = now ? folkNow() : null;
    const village = !!now && now.c.location === 'Village', about = folk ? Object.values(folk).filter(r => r.here) : [], here = village || about.length > 0;
    // Its chip reads the owner's own hidden flag (ui/here_kinds.js).
    show(panel, here);
    if (!here) return;
    // What came of the last choice is news for an hour.
    if (now.c.day !== noteDay || now.c.calendarMinute - noteClock > 60 && !noteWork) say(note, '');
    const view = neighborView(now.state, now.c);
    // "Stay idle while the work gets done" is over once the work is.
    if (noteWork && !view.working) { say(note, ''); noteWork = false; }
    const more = view.people.find(p => p.tomorrow);
    // local_life.js refuses every press here during work, so the buttons say it first.
    busy = now.c.idle === false;
    // A newcomer's first morning opens on the people, once.
    if (folk?.hesk.greeting && village && !greeted) { panel.dataset.hereChipOpen = 'true'; panel.open = true; }
    greeted = !!folk?.hesk.greeting;
    const open = panel.open || panel.dataset.hereChipOpen === 'true', marks = villageStamp() ?? [];
    const next = [...marks, open, noteDay, ...[...cards.values()].flatMap(c => [c.node.open, c.slot.childElementCount])], still = !!stamp && stamp.length === next.length && next.every((x, i) => x === stamp[i]);
    const signature = JSON.stringify([busy, village, view]);
    if (signature === last && still) return;
    last = signature; stamp = next;
    const {fires, doors} = callsHere(), caller = doors.find(d => d.urgent !== false), eager = about.filter(r => r.eager);
    const words = fires.length ? 'something is on fire' : caller ? caller.kind === 'steal' ? 'somebody is at your barn' : `${caller.who} is at your door` : view.working ? 'you are lending a hand' : view.parcel ? 'something is waiting for you'
        : view.needing ? `${view.needing} need${view.needing === 1 ? 's' : ''} a hand` : more ? `${more.name} ${more.id === 'pennicks' ? 'have' : 'has'} more for you tomorrow`
        : eager.length ? `${eager[0].name} has something to say` : about.length ? `${about.length} about` : 'all quiet';
    say(status, words);
    panel.dataset.pressing = String(!!(fires.length || caller));
    show(parcel, village && !!view.parcel);
    if (view.parcel) button(parcel, view.parcel.id, view.parcel);
    else parcel.replaceChildren();
    const people = [...view.people, ...(folk?.corrie.here || cards.get('corrie')?.slot.childElementCount ? [CORRIE] : [])];
    // Away from the Village the card is only for whoever is standing there.
    const seen = village ? people : people.filter(p => stateOf(p.id)?.here).map(p => ({...p, trouble: null, tomorrow: false, lesson: null}));
    for (const person of seen) draw(person);
    // Who needs the player comes first, who is not about last.
    const rank = p => { const s = stateOf(p.id), at = cards.get(p.id); return (at.slot.childElementCount ? 0 : p.trouble?.working ? 1 : s && !s.here ? p.trouble ? 5 : 6 : p.trouble ? 2 : s?.eager ? 3 : s?.asleep ? 4.5 : 4); };
    const order = [...seen].sort((a, b) => rank(a) - rank(b)), nodes = order.map(p => cards.get(p.id).node), focus = document.activeElement;
    if (nodes.some((n, i) => list.children[i] !== n)) { list.append(...nodes); if (list.contains(focus)) focus.focus({preventScroll: true}); }
    for (const [id, c] of cards) show(c.node, seen.some(p => p.id === id));
    show(calls, open && !!folk); show(around, open && !!folk); show(yard, open && !!folk && village);
    if (!folk || !open) return;
    drawCalls(calls, press); drawPlace(around, press); if (village) drawHands(yard, press);
    for (const p of seen) drawCard(cards.get(p.id).living, MEMBERS[p.id], cards.get(p.id).node.open, press);
}

/** Where Corrie's question goes while Village folk can show it (absorb_c2/panel.js puts it there); null before then. */
export function corrieSlot() {
    if (!panel?.isConnected) return null;
    return card(CORRIE).slot;
}

function mount() {
    if (panel || typeof document === 'undefined' || !document.getElementById('location_actions_div')) return;
    panel = el('details', 'expedition_panel'); panel.id = 'neighbors_panel';
    const summary = el('summary'), title = el('span', '', 'Village folk');
    // Its own words: the shared "3 of 6 ready" counter (ui_components.js) leaves this one alone.
    status = el('span'); status.dataset.groupStatus = ''; status.dataset.groupOwnStatus = '';
    summary.append(title, ' ', status);
    parcel = el('div', 'neighbors-options'); list = el('div'); calls = el('div'); around = el('div'); yard = el('div');
    panel.addEventListener('toggle', () => { stamp = null; render(); });
    note = el('p', 'neighbors-note'); note.setAttribute('role', 'status'); note.tabIndex = -1;
    panel.append(summary, note, calls, parcel, list, around, yard);
    placeHerePanel(panel, 'act', '', {first: true});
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

const PEOPLE = {oldCraftsman: 'wend', villageElder: 'hesk', villageGuard: 'harl', villageTrader: 'dunstan', villageMillers: 'pennicks'};
/** The same for the People panel, by the person's own id: the name they go by, their word for you and what they saw you do; null before you have done anything for them. */
export function neighborFolk(id) {
    const now = Object.hasOwn(PEOPLE, id) ? read() : null, person = now && neighborView(now.state, now.c).people.find(p => p.id === PEOPLE[id]);
    const deeds = (person?.history || []).filter(h => h.mine).map(h => h.text);
    return deeds.length || person?.regard > 0 ? {name: person.name, words: regardWords(person.regard, person.plural), deeds} : null;
}

/** The People list's rows for a place: the same people, doing what they are doing, with whoever has no words of their own there
 *  named too. Pressing a name opens their card. `gone` is why somebody cannot be talked to. */
export function folkRows(authored, visitors, {comes = () => false} = {}) {
    const rows = folkNow(); if (!rows) return [...authored, ...visitors];
    const named = authored.map(p => {
        const at = presenceOf(p.id); if (!at) return p;
        const willCome = !at.here && comes(p.id);
        return {...p, doing: willCome ? `${at.text}; comes over if you ask` : at.text, away: !at.here && !willCome, gone: at.here || willCome ? '' : at.reason, open: () => openNeighbors(PEOPLE[p.id])};
    });
    const listed = new Set([...authored.flatMap(p => MEMBERS[PEOPLE[p.id]] ?? []), ...(visitors.some(p => p.name === 'Corrie') ? ['corrie'] : [])]);
    const others = Object.values(rows).filter(r => r.here && !listed.has(r.id)).map(r => {
        const id = Object.keys(MEMBERS).find(id => MEMBERS[id].includes(r.id)), run = () => openNeighbors(id, () => cards.get(id)?.node.querySelector(`[data-village-act="ask:${r.id}"]`));
        return {id: `folk_${r.id}`, name: r.name, role: '', met: true, traits: [], relationship: null, doing: r.text, open: () => openNeighbors(id), verbs: [{id: 'talk', label: `Talk with ${r.name}`, short: 'Talk', run, disabled: r.asleep, reason: r.asleep ? `${r.name} is asleep.` : ''}]};
    });
    const asking = visitors.map(p => p.name === 'Corrie' ? {...p, doing: 'waiting at the well, with something to ask', open: () => openNeighbors('corrie')} : p);
    return [...asking, ...named.filter(p => !p.away), ...others, ...named.filter(p => p.away)];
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

/** What Corrie said back, on the line where every other choice here is answered. */
export function visitorSaid(text) {
    const now = read(); say(note, text); noteDay = now?.c.day ?? noteDay; noteClock = now?.c.calendarMinute ?? 0;
    note.focus({preventScroll: true});
}

/** Open the Village folk group on one person, with the keyboard on them or on what `reply` finds. */
export function openNeighbors(who, reply = null) {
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
        if (found) { found.node.open = true; stamp = null; render(); (reply?.() ?? found.node.querySelector('summary'))?.focus(); found.node.scrollIntoView?.({block: 'nearest'}); }
    };
    setTimeout(() => arrive(20), 50);
}

/** News the player did not make, on the game clock the return digest reads. */
export function neighborDigestRows(seenAt, clock) {
    const now = read();
    if (!now || !Number.isFinite(clock)) return [];
    const sinceMidnight = now.c.calendarMinute % 1440;
    return awayNews(neighborWorld(now.state, now.c.day))
        .map(n => ({text: n.text, at: clock - sinceMidnight - (now.c.day - n.day) * 1440}))
        .filter(row => row.at > (seenAt ?? clock) && row.at <= clock);
}

registerDomain({id: 'neighbors_view', deps: ['living_village'], refresh: render, commands: {lessonOffer: offerFor}});
whenPortsReady(mount);
