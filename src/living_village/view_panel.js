// The living Village inside "Village folk" (neighbors_ui.js): who is at the door, what each person can be asked or offered,
// what is being said, the barn, and what came of things. It draws view.js and owns no state of the Village.
import {kitElement} from '../ui/kit.js';
import {drawYard, pressYard, yardShows} from './panel_hands.js';
import {onCall, rouse, villageNow, villagePorts} from './host.js';
import {callText, callsHere, cardWays, folkNow, held, placeNow, villageAct} from './view.js';

const el = (tag, cls = '', text = null) => kitElement(tag, cls, text);
const folds = new Map();

function button(row, off, press) {
    const b = el('button', 'village-way'); b.type = 'button'; b.dataset.villageAct = row.id;
    b.append(el('span', 'village-way__label', row.label)); if (row.cost) b.append(el('small', 'village-way__cost', row.cost));
    b.disabled = !!(off || row.reason); if (row.reason && !off) b.append(el('small', 'village-way__why', row.reason));
    b.addEventListener('click', () => press(row.id));
    return b;
}
const ways = (rows, off, press, cls = '') => { const box = el('div', `village-ways ${cls}`.trim()); box.append(...rows.map(r => button(r, off, press))); return box; };
/** A named fold that remembers whether it was open, however often the panel is drawn again. */
function fold(key, title, aside, ...inside) {
    const d = el('details', 'village-fold'), s = el('summary'); d.dataset.villageGroup = key;
    // The aside is this fold's own state, so the shared "2 of 3 ready" counter stays off it.
    const own = el('span', 'village-fold__aside', aside); own.dataset.groupOwnStatus = '';
    s.append(el('strong', 'village-fold__name', title), own);
    d.open = folds.get(key) ?? false; d.addEventListener('toggle', () => folds.set(key, d.open));
    d.append(s, ...inside); return d;
}
function told(title, rows, press) {
    const box = el('section', 'village-told'); if (title) box.append(el('h4', '', title));
    for (const row of rows) { box.append(el('p', '', row.text)); if (row.why) box.append(fold(`why ${row.id}`, 'Why?', '', el('p', '', row.why))); }
    if (press) { const b = el('button', 'village-way', 'I have read this'); b.type = 'button'; b.dataset.villageAct = 'read'; b.addEventListener('click', () => press('read')); box.append(b); }
    return box;
}

/** Fill `box` only when what it shows has changed, and leave the keyboard where it was. */
function fill(box, shows, make) {
    const signature = JSON.stringify(shows); if (box.villageShows === signature) return;
    box.villageShows = signature;
    const from = box.contains(document.activeElement) ? document.activeElement : null, act = from?.dataset.villageAct, pick = from?.dataset.villagePick, group = from?.closest('[data-village-group]')?.dataset.villageGroup;
    box.replaceChildren(...make());
    if (!from) return;
    const again = pick && box.querySelector(`[data-village-pick="${pick}"]`) || act && [...box.querySelectorAll('[data-village-act]')].find(b => b.dataset.villageAct === act && !b.disabled) || group && [...box.querySelectorAll('[data-village-group]')].find(d => d.dataset.villageGroup === group)?.querySelector('summary');
    again?.focus({preventScroll: true});
}

/** The people as the panel, the People list and the talk buttons all see them; null without a living Village. */
export {folkNow, callsHere};
/** What will not wait: fires, whoever is at the door, and what happened while the player was gone. */
export function drawCalls(box, press) {
    const {fires, doors} = callsHere(), place = placeNow(), off = place?.blocked ?? '', away = place?.away ?? [];
    fill(box, [fires, doors, off && (fires.length || doors.length) ? off : '', away], () => [
        ...(off && (fires.length || doors.length) ? [el('p', 'village-quiet', off)] : []),
        ...fires.map(f => { const s = el('section', 'village-door'); s.append(el('p', '', f.text), ways(f.ways, off, press)); return s; }),
        ...doors.map(d => { const s = el('section', 'village-door'); s.dataset.villageGroup = `door ${d.id}`; s.append(el('p', '', d.text), ways(d.ways, off, press)); return s; }),
        ...(away.length ? [told('While you were away', away, press)] : [])]);
}
/** One card's living part: what can be done with whoever is here, and last what lies in their larder. */
export function drawCard(box, members, open, press) {
    if (!open) return fill(box, null, () => []);
    const off = placeNow()?.blocked ?? '', {lines, ways: rows, dark} = cardWays(members);
    fill(box, [off, lines, rows, dark], () => [...lines.map(t => el('p', 'village-quiet', t)), ...(rows.length && off ? [el('p', 'village-quiet', off)] : []), ...(rows.length ? [ways(rows, off, press)] : []), ...(dark.length ? [ways(dark, off, press, 'village-ways--dark')] : [])]);
}
/** What is said around, the barn, and what the last days came to. */
export function drawPlace(box, press) {
    const v = placeNow();
    fill(box, v && [v.blocked, v.groups, v.heard, v.barn, v.owed, v.lately], () => !v ? [] : [
        ...v.groups.map(g => fold(`group ${g.key}`, g.title, g.aside, el('p', '', g.text), ways(g.ways, v.blocked, press))),
        ...(v.heard.length ? [(s => { s.append(el('h4', '', 'Overheard'), ...v.heard.map(t => el('p', '', t))); return s; })(el('section', 'village-told'))] : []),
        ...(v.lately.length ? [fold('lately', 'Lately', 'what came of things', told('', v.lately))] : []),
        ...(v.barn ? [fold('barn', 'Your barn', v.barn.text, ...(v.barn.known ? [el('p', '', v.barn.known)] : []), ...v.owed.map(t => el('p', '', t)),
            v.barn.ways.length ? ways(v.barn.ways, v.blocked, press) : el('p', 'village-quiet', 'Bread, flour and grain you carry can be put by here.'))] : [])]);
}
/** The yard and what the player's hands can do there. */
export function drawHands(box, press) {
    const shows = yardShows();
    fill(box, shows, () => shows ? [fold('yard', 'Your yard', 'trough, washing, stove, pot', ...drawYard({button, fold, press, redraw: () => drawHands(box, press)}))] : []);
}
/** Carry out one choice; the line that says what came of it. */
export const pressWay = id => /^(hands|pot):/.test(id) ? pressYard(id) : villageAct(id);
/** Changes when anything drawn here could have. Cheap enough to ask every minute. */
export function villageStamp() {
    const ports = villagePorts(), v = villageNow();
    return v && ports ? [v, ports.location(), ports.world(), ports.idle?.(), ports.actor().money, ...['bread', 'flour', 'grain'].map(held), Math.floor(ports.root().clock / 30)] : null;
}

onCall(calls => {
    const here = villagePorts().location() === 'Village', lines = calls.filter(c => here || c.fire).map(callText).filter(Boolean);
    for (const line of lines) villagePorts().logMessage?.(line, 'notification');
    if (lines.length) rouse();
});
