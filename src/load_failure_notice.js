// PS303: a saved life that fails to load takes the whole screen and says so. What is safe, what
// opening it another way would cost, and what to do next, with the game's own reason under Details.
// Saving stays paused (is_loading_error), so nothing overwrites the save. The fresh village the
// engine drew underneath is never shown: on its own it reads as a lost life.
import {kitElement} from './ui/kit.js';
import {encodeSaveFile} from './save_files.js';
import {paintVillageSky} from './ui/village_sky.js';
import {wakeInVillage} from './return_notice.js';
import {acceptedLoss, acceptLoss, heardParts, mustHold, inWords, UnreadPartsError} from './unread_parts.js';

const SAFE = 'Your save is kept exactly as it was, and saving is paused so nothing writes over it.';
// Only an error that is itself about content may blame the missing folder. A damaged or odd save never does.
const DAMAGED = /not a valid save|non-empty save|unexpected (token|end|non-whitespace)|not valid JSON|JSON input|JSON at position/i;
const ABOUT_CONTENT = /migration|beginning|pinned|Restore the exact|files are not installed/i;

/**
 * Pure: the screen's words for a failed load. `noFiles`: the optional folder is not there.
 * `usedFiles`: this save can be read and itself shows that it used add-on content.
 */
export function loadFailureText(error, {noFiles = false, usedFiles = false} = {}) {
    const details = String(error?.message || error || 'No reason was given.');
    const words = {safe: SAFE, retry: 'Try again', download: 'Keep a copy of this save', details, home: null, kind: 'unknown'};
    const say = (kind, title, reason, fix) => ({...words, kind, title, reason, fix});
    if (error?.name === 'MissingContentError') {
        const where = error.details.title;
        return {...say('standing', 'You left off somewhere that isn’t here',
            `You were inside ${where}, and this copy of the game is missing the files for it.`,
            'Or, to carry on exactly where you stopped, put the private_packs folder back beside the game, then try again.'),
            home: {label: 'Wake in the Village',
                keeps: 'Go on from the Village now. You keep your belongings, skills, work and neighbours. The place you stopped, and whatever you left there, waits until those files return.'}};
    }
    if (error?.name === 'UnreadPartsError') {
        const {kept, dropped} = error.parts, all = [...kept, ...dropped];
        return {...say('unread', 'Part of this life can’t be read',
            all.length ? `This copy of the game can’t read ${inWords(all)}.` : 'This copy of the game can’t read everything in your save.',
            'Keep a copy of your save, then set the unreadable part aside and play.'),
            retry: 'Try again after restoring files',
            safe: 'Nothing is being saved yet. Your save is exactly as it was.',
            aside: {label: 'Set it aside and play',
                words: ['2. Set it aside and play. Your next hour will save.',
                    !dropped.length && kept.length ? 'It stays inside your save and comes back if it can be read again.' : '',
                    dropped.length && kept.length ? `Stays inside your save and can come back: ${inWords(kept)}.` : '',
                    dropped.length ? `Not carried forward, so it stays only in your copy: ${inWords(dropped)}.` : '',
                    all.length ? '' : 'What it cannot read is not carried forward and stays only in your copy.'].filter(Boolean).join(' ')},
            parts: error.parts};
    }
    if (/cannot load completely/i.test(details)) return say('unknown', 'This life can’t open yet',
        'It mentions things this copy of the game does not have.', 'Open it in the copy of the game it was played in.');
    if (error?.name === 'SyntaxError' || DAMAGED.test(details)) return say('damaged', 'This save is damaged',
        'Its text is broken or cut off, so the game can’t read it.',
        'Keep a copy of the damaged text first. If you have an earlier export, you can open that instead.');
    if (/newer (game )?version/i.test(details)) return say('newer', 'This life can’t open yet',
        'It was saved by a newer version of the game than this one.', 'Update or rebuild the game, then try again.');
    if (ABOUT_CONTENT.test(details)) return say('content', 'This life can’t open yet',
        noFiles ? 'It needs story files that are not here: this copy of the game has no private_packs folder.'
            : 'It was built on story files that are missing here, or have changed since.',
        'Put back the private_packs folder you played it with, then try again.');
    if (noFiles && usedFiles) return say('unknown', 'This life can’t open yet',
        'Something in the save could not be read. It has used add-on content, and this copy has no private_packs folder.',
        'Put the folder back and try again. If it still will not open, keep a copy before changing anything.');
    return say('unknown', 'This life can’t open yet', 'Something in the save could not be read.',
        'Try again. If it still will not open, keep a copy before changing anything.');
}

/** Pure: what the stored text itself proves about add-on content. Unreadable text proves nothing. */
export function usedAddOns(text) {
    try {
        const plain = text.startsWith('YAIR-UTF8-1:') ? new TextDecoder().decode(Uint8Array.from(atob(text.slice(12).trim()), c => c.charCodeAt(0))) : text;
        const save = JSON.parse(plain), content = save.content_packs || {}, here = String(save['current location'] || '');
        return /^(book|lotm)\./.test(here) || /^book\./.test(content.structured?.packId || '') || !!content.loose
            || Object.keys(content.packs || {}).length > 0;
    } catch { return false; }
}

async function folderMissing(fetchFile) {
    try { return !(await fetchFile('private_packs/manifest.json')).ok; } catch { return false; }
}

/** The line for an import that was refused. */
export async function importRefusal(error, {file = '', fetchFile = globalThis.fetch} = {}) {
    const text = loadFailureText(error, {noFiles: await folderMissing(fetchFile), usedFiles: usedAddOns(String(file).trim())});
    return `That save was not opened, and the one you have is kept. ${text.kind === 'damaged' ? 'That file is not a readable save.' : text.reason}`;
}

/** Hand the player the stored text. Readable saves become an ordinary export; anything else goes out untouched. */
export function recoveryFile(stored) {
    try {
        return {name: 'OOPS-kept-save.txt', body: encodeSaveFile(stored), said: 'Saved to your downloads.'};
    } catch {
        return {name: 'OOPS-raw-recovery.txt', body: stored, said: 'Saved to your downloads as a raw recovery file: the stored text, untouched. The game cannot import it as it is.'};
    }
}

/**
 * Draw the screen once. `stored()` returns the kept text exactly; `open(text)` imports another
 * save file over it, offered only after a copy of the kept one has been taken.
 */
export function showLoadFailureNotice(error, {stored, open, retry = () => globalThis.location.reload(), goHome = () => wakeInVillage(), setAside = acceptLoss, doc = globalThis.document, fetchFile = globalThis.fetch} = {}) {
    if (!doc?.body || doc.getElementById('load_failure_notice')) return null;
    let text = loadFailureText(error);
    const make = (tag, cls, words) => kitElement(tag, cls, words, doc);
    const screen = make('dialog', 'load-failure-notice');
    screen.id = 'load_failure_notice'; screen.setAttribute('aria-labelledby', 'load_failure_title');
    const card = make('div', 'load-failure-notice__card');
    const sky = make('canvas', 'village-sky load-failure-notice__sky');
    sky.width = 192; sky.height = 76; sky.setAttribute('aria-hidden', 'true');
    const title = make('h1', 'load-failure-notice__title', text.title);
    title.id = 'load_failure_title';
    const reason = make('p', '', text.reason);
    const body = make('div', 'load-failure-notice__body');
    body.append(title, reason, make('p', 'load-failure-notice__safe', text.safe));
    const button = (words, run) => { const b = make('button', '', words); b.type = 'button'; b.addEventListener('click', run); return b; };
    const choice = (words, ...controls) => { const block = make('div', 'load-failure-notice__choice'); block.append(make('p', '', words), ...controls); return block; };
    // One action is marked as the one that can help now, by sight and by focus.
    let primary = null;
    const promote = next => { primary?.classList.remove('load-failure-notice__primary'); primary = next; next.classList.add('load-failure-notice__primary'); next.focus?.(); };
    const read = () => { try { return stored?.() || ''; } catch { return ''; } };
    // Each answer appears beside the button that asked for it.
    const answer = () => { const n = make('span', 'load-failure-notice__status'); n.setAttribute('role', 'status'); return n; };
    const damaged = text.kind === 'damaged' && !!read();
    const unread = text.kind === 'unread' && !!read();
    const status = answer(), openStatus = damaged ? answer() : status;
    let copy = null, replace = null, why = null, picker = null, aside = null, asideWhy = null;
    if (unread) {
        aside = button(text.aside.label, () => setAside(text.parts));
        aside.disabled = true; aside.title = 'Keep a copy of this save first';
        asideWhy = make('small', 'load-failure-notice__why', 'Locked until you have a copy of this save.');
        asideWhy.id = 'load_failure_aside_why'; aside.setAttribute('aria-describedby', asideWhy.id);
    }
    if (read()) {
        copy = button(text.download, () => {
            try {
                const file = recoveryFile(read()), link = doc.createElement('a'), url = URL.createObjectURL(new Blob([file.body], {type: 'text/plain'}));
                link.href = url; link.download = file.name; link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                status.textContent = file.said;
                if (aside?.disabled) {
                    aside.disabled = false; aside.title = 'Turns saving on';
                    asideWhy.textContent = 'Your copy is taken. Saving turns on when you choose this.';
                    promote(aside);
                }
                if (replace?.disabled) {
                    replace.disabled = false; replace.title = 'Replaces the stored save';
                    why.textContent = 'This replaces the stored save. You have your copy.';
                    if (damaged) promote(replace);
                }
            } catch (e) { status.textContent = `The copy failed: ${e.message}`; }
        });
        if (open && !unread) {
            picker = make('input', 'load-failure-notice__picker');
            picker.type = 'file'; picker.accept = '.txt,.json,text/plain'; picker.hidden = true;
            replace = button('Open another save file', () => picker.click());
            replace.disabled = true; replace.title = 'Keep a copy of this save first';
            why = make('small', 'load-failure-notice__why', 'Locked until you have a copy of this save.');
            why.id = 'load_failure_why'; replace.setAttribute('aria-describedby', why.id);
            picker.addEventListener('change', async () => {
                const file = picker.files?.[0];
                if (!file) return;
                const before = read();
                openStatus.textContent = 'Checking that file…';
                await open(await file.text());
                picker.value = '';
                if (read() === before) openStatus.textContent = 'That file was not opened. Your stored save is unchanged.';
            });
        }
    }
    // Trying again reads the same text, so damaged text is offered the two things that can change the outcome.
    let fix = null, first = null;
    if (damaged) {
        body.append(choice(replace ? '1. Keep a copy of it, damaged as it is.' : 'Keep a copy of it, damaged as it is.', copy, status));
        if (replace) body.append(choice('2. If you have an earlier export, open it in place of this one.', replace, why, openStatus, picker));
        first = copy;
    } else if (unread) {
        body.append(choice('1. Keep a copy of your save as it is.', copy, status));
        body.append(choice(text.aside.words, aside, asideWhy));
        first = copy;
    } else {
        const again = button(text.retry, () => retry());
        fix = choice(text.fix, again);
        if (text.home) {
            const wake = button(text.home.label, () => goHome());
            body.append(choice(text.home.keeps, wake));
            first = wake;
        } else first = again;
        body.append(fix);
    }
    const foot = make('div', 'load-failure-notice__foot');
    // Restoring the content is the other way forward: nothing has been written, so reloading is safe.
    if (unread) foot.append(button(text.retry, () => retry()));
    else if (!damaged && copy) foot.append(copy, ...(replace ? [replace, why, picker] : []));
    const more = make('details', 'load-failure-notice__details');
    more.append(make('summary', '', 'Details'), make('code', '', text.details));
    foot.append(more);
    if (!damaged && !unread) foot.insertBefore(status, more);
    body.append(foot);
    card.append(sky, body);
    screen.append(card);
    // Nothing behind this screen may act: not Escape (a second press closes a dialog whatever
    // `cancel` says, so the key itself is refused), not the game's own keys.
    screen.addEventListener('cancel', event => event.preventDefault());
    screen.addEventListener('close', () => { if (screen.isConnected) screen.showModal?.(); });
    screen.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Escape') event.preventDefault(); });
    doc.body.append(screen);
    doc.documentElement.classList.add('load-failed');
    if (screen.showModal) screen.showModal(); else screen.setAttribute('open', '');
    paintVillageSky(sky, {phase: 'Night', weather: ''});
    promote(first);
    // The folder is looked for only where it could be the cause, and named only on that evidence.
    if (text.kind === 'content' || text.kind === 'unknown') folderMissing(fetchFile).then(noFiles => {
        if (!noFiles) return;
        text = loadFailureText(error, {noFiles, usedFiles: usedAddOns(read())});
        reason.textContent = text.reason; fix.firstChild.textContent = text.fix;
    });
    return screen;
}

/** After a load that skipped something: hold the player here until they choose. */
export function holdForUnread(options) {
    if (acceptedLoss() && !mustHold()) return null;
    return showLoadFailureNotice(new UnreadPartsError(heardParts()), options);
}
