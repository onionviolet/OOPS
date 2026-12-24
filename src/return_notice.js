// Coming back when optional files have moved: open the life with what is missing set aside,
// say so only when this life had something there, and say so again when it returns.
import {preparePackSave} from './content_packs.js';
import {describeAbsence, parkLoose, optionalId, MissingContentError} from './content_absence.js';
import {acceptedLoss, chosenParts, probing} from './unread_parts.js';
import {encodeSaveFile} from './save_files.js';
import {whenPortsReady} from './ui_ports.js';
import {kitElement} from './ui/kit.js';
import {paintVillageSky} from './ui/village_sky.js';

const HOME = 'oops.wake-in-village', SEEN = 'oops.return-card';
const store = (kind, key, value) => {
    if (kind === 'sessionStorage' && probing()) return null; // the import check must not spend the player's choice
    try {
        const s = globalThis[kind];
        if (value === undefined) return s.getItem(key);
        if (value === null) s.removeItem(key); else s.setItem(key, value);
    } catch { /* a private window forgets; nothing depends on it */ }
    return null;
};

/** The player's answer on the recovery screen: open the life in the Village and leave the rest waiting. */
export function wakeInVillage(reload = () => globalThis.location.reload()) { store('sessionStorage', HOME, '1'); reload(); }

// The card waits for the whole load: stories register what they add after the first pass.
let pending = null;

export function openPackSave(save, definitions, {probe = false} = {}) {
    const goHome = store('sessionStorage', HOME) === '1';
    pending = probe ? null : {before: describeAbsence(save, definitions), definitions, original: save};
    const next = preparePackSave(save, definitions, {goHome});
    // Whatever was under way happened somewhere else.
    if (goHome && next['current location'] === 'Village' && save['current location'] !== 'Village') { delete next.current_activity; next.is_sleeping = false; }
    return next;
}

/** Once the stories have registered their places and pieces: park the unreadable, take back the readable. */
export function arrive(save, {place, known, owner, templates, lookup, renames}) {
    const accepted = acceptedLoss(), named = chosenParts(), [mapped, component] = renames;
    const aliases = id => [id, mapped(id)?.item_id, component(id)].filter(Boolean);
    // Readable: a template for the item and for every part it is made of.
    const item = key => {
        const value = JSON.parse(key);
        if (value.components) return Object.values(value.components).every(part => aliases(part).some(name => templates[name]));
        if (aliases(value.id).some(name => templates[name])) return true;
        try { return !!lookup(key); } catch { return false; }
    };
    const lost = save['current location'] && !place(save['current location']) && (named.some(r => r.kind === 'place' && r.name === save['current location']) || optionalId(save['current location']));
    if (lost) {
        if (!accepted && store('sessionStorage', HOME) !== '1') throw new MissingContentError({title: 'an add-on place', place: save['current location'], canGoHome: true});
        ((save.content_packs ??= {schema: 1, packs: {}}).loose ??= {}).stood = save['current location'];
        save['current location'] = 'Village';
        delete save.current_activity; save.is_sleeping = false;
    }
    parkLoose(save, {place, item, known, owner, named, aliases});
    store('sessionStorage', HOME, null);
    if (!pending) return;
    const {before, definitions, original} = pending;
    const usual = returnCard(before, describeAbsence(save, definitions));
    // "Got it" here also answers the card the next open would have shown about the same parked things.
    const card = accepted ? {signature: `set-aside ${accepted} ${save['current time']?.day_count}`, remember: usual?.signature, title: 'Your progress is saving',
        rows: [{title: 'Set aside', text: accepted}], note: 'What could be kept is inside your save and returns if it can be read.'} : usual;
    pending = null;
    if (card) whenPortsReady(() => showReturnCard(card, {original, hour: save['current time']?.hour}));
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function waiting(row) {
    const parts = [];
    if (row.belongings) parts.push(count(row.belongings, 'belonging', 'belongings'));
    if (row.stood) parts.push('the spot where you stopped');
    else if (row.visited) parts.push('your visit');
    return parts.join(' and ') || 'what you left there';
}

// A save written before names were recorded can only say "an add-on": count those together instead of repeating it.
function byName(list) {
    const groups = new Map();
    for (const row of list) {
        const held = groups.get(row.title);
        if (!held) groups.set(row.title, {...row, sharing: 1});
        else { held.sharing++; held.belongings += row.belongings; held.visited ||= row.visited; held.stood ||= row.stood; }
    }
    return [...groups.values()].map(row => row.sharing > 1 ? {...row, title: `${row.sharing} ${row.title.replace(/^an? /, '')}s`} : row);
}

/** Pure: what the card says, or null when there is nothing this life would notice. */
export function returnCard(before, away) {
    const missing = away.filter(row => row.touched);
    const back = before.filter(row => row.touched && !away.some(other => other.id === row.id));
    if (!missing.length && !back.length) return null;
    const signature = JSON.stringify([missing.map(r => [r.id, r.belongings, r.stood]), back.map(r => r.id)]);
    const rows = list => byName(list).map(r => ({title: r.title, text: waiting(r)}));
    if (!missing.length) return {signature, title: 'Your things are back',
        rows: byName(back).map(r => ({title: r.title, text: r.stood ? 'the place you stopped is open again' : waiting(r)})), note: 'Everything is where you left it.'};
    const moved = missing.some(r => r.stood);
    return {signature, title: moved ? 'You woke in the Village' : 'Waiting for their files', rows: rows(missing),
        back: back.map(r => r.title),
        note: 'This copy is missing the files. Nothing was lost.'};
}

export function showReturnCard(card, {original, hour, doc = globalThis.document} = {}) {
    if (!doc?.body || doc.getElementById('return_card') || store('localStorage', SEEN) === card.signature) return null;
    const home = doc.getElementById('message_log_div');
    if (!home) return null;
    const root = kitElement('section', 'return-card', null, doc);
    root.id = 'return_card'; root.setAttribute('aria-labelledby', 'return_card_title');
    const sky = kitElement('canvas', 'village-sky return-card__sky', null, doc);
    sky.width = 192; sky.height = 76; sky.setAttribute('aria-hidden', 'true');
    const title = kitElement('strong', 'return-card__title', card.title, doc);
    title.id = 'return_card_title';
    const list = kitElement('ul', 'return-card__list', null, doc);
    for (const row of card.rows) {
        const li = kitElement('li', '', null, doc);
        li.append(kitElement('span', 'return-card__place', row.title, doc), kitElement('span', 'return-card__held', row.text, doc));
        list.append(li);
    }
    root.append(sky, title, list);
    if (card.back?.length) root.append(kitElement('p', '', `Back again: ${card.back.join(', ')}.`, doc));
    root.append(kitElement('p', 'return-card__note', card.note, doc));
    const actions = kitElement('div', 'return-card__actions', null, doc);
    const done = kitElement('button', '', 'Got it', doc), keep = kitElement('button', '', 'Keep a copy from before', doc);
    done.type = keep.type = 'button';
    done.addEventListener('click', () => {
        store('localStorage', SEEN, card.remember || card.signature);
        root.remove();
        // Land on the column itself: the next button spends banked time, and a second Enter must not.
        if (!home.hasAttribute('tabindex')) home.tabIndex = -1;
        home.focus?.({preventScroll: true});
    });
    keep.title = 'Download the save as it was before this load';
    keep.addEventListener('click', () => {
        const link = doc.createElement('a'), url = URL.createObjectURL(new Blob([encodeSaveFile(JSON.stringify(original))], {type: 'text/plain'}));
        link.href = url; link.download = 'save-before-loading.txt'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        keep.textContent = 'Copy downloaded';
    });
    actions.append(done, keep);
    root.append(actions);
    const since = doc.getElementById('return_digest');
    home.insertBefore(root, since?.parentElement === home ? since : doc.getElementById('message_box_div'));
    paintVillageSky(sky, {phase: hour == null ? 'Day' : hour >= 20 || hour < 5 ? 'Night' : hour < 8 ? 'Dawn' : hour >= 18 ? 'Dusk' : 'Day', weather: ''});
    return root;
}
