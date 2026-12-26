/** What a turning point may be called before its answer has been read. The chapter limit says how far a reader is
 *  in the book. This says which answers they have opened here, so the three pages never give one away in a list. */
import {chapterName, chapterOf, el, lower, pixel} from './trail-dom.mjs';
import {visits} from './trail-guess.mjs';

/** Does its page open on the question and keep the answer back? */
export const opensWithQuestion = event => Boolean(event.teaser && event.askedFrom);

export const LEFT_OUT = 'Turning points you haven’t answered yet are left out.';

export function knowing(book, store) {
    const {known, seen} = visits(book, store).get();
    return {all: known, told: event => known || seen.includes(event.at)};
}

/** The words for a list: the question until it is answered, then the title. */
export function nameFor(event, knows, parts) {
    if (knows.told(event)) return {told: true, label: event.title, detail: chapterName(parts, chapterOf(event.at))};
    if (event.teaser) return {told: false, label: event.teaser, detail: event.askedFrom ? 'Asked in ' + lower(chapterName(parts, chapterOf(event.askedFrom))) : ''};
    return {told: false, label: 'What happens here?', detail: chapterName(parts, chapterOf(event.at))};
}
/** The same words, dressed for the list at the side. */
export function rowFor(event, knows, parts) {
    const {told, label, detail} = nameFor(event, knows, parts);
    return {label: told ? pixel(label) : label, className: told ? 'done' : 'question', detail};
}

export function askedLine(parts, event) {
    if (!event.askedFrom) return chapterName(parts, chapterOf(event.at));
    const from = chapterOf(event.askedFrom), to = chapterOf(event.at), name = chapter => lower(chapterName(parts, chapter));
    return from === to ? `Asked and answered in ${name(to)}` : `Asked in ${name(from)}, answered in ${name(to)}`;
}

/** One way to show every answer at once, for someone who knows the book. Kept per book, and undone the same way. */
export function knowSwitch(book, events, onChange) {
    const knows = knowing(book);
    if (!knows.all && events.every(knows.told)) return '';
    return el('p', {class: 'know'}, el('button', {type: 'button', class: 'textlink', text: knows.all ? 'Hide the answers again' : 'I know this book. Show the answers.',
        onclick: () => { visits(book).know(!knows.all); onChange(); }}));
}
