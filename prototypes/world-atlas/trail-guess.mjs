/** A reader's own guesses. They stay in this browser, one record per book, and are never sent anywhere.
 *  Kept by where the book raises the question and by paragraph, so a guess made before the answer
 *  still stands after it, and rewording a title or a line does not lose it. */
const KEY = book => 'atlas-turning-points-guess:' + book;
const PLACE = /^c\d+p\d+$/;

export const guessKey = event => event.askedFrom || event.at;

function read(book, store) {
    try {
        const saved = JSON.parse(store.getItem(KEY(book)));
        return saved && typeof saved === 'object' ? saved : {};
    } catch { return {}; }
}
function write(book, all, store) {
    for (const key of Object.keys(all)) if (!all[key].marks?.length && !all[key].suspect) delete all[key];
    try {
        if (Object.keys(all).length) store.setItem(KEY(book), JSON.stringify(all));
        else store.removeItem(KEY(book));
    } catch { /* A full or blocked store only means the guess is not kept. */ }
}

export function guesses(book, store = localStorage) {
    const one = (all, key) => {
        const found = Object.hasOwn(all, key) ? all[key] : {};
        return {marks: Array.isArray(found.marks) ? found.marks.filter(at => PLACE.test(at)) : [], suspect: typeof found.suspect === 'string' ? found.suspect : ''};
    };
    const change = (key, edit) => { const all = read(book, store); all[key] = edit(one(all, key)); write(book, all, store); };
    return {
        get: key => one(read(book, store), key),
        toggle: (key, at) => change(key, guess => ({...guess, marks: guess.marks.includes(at) ? guess.marks.filter(item => item !== at) : [...guess.marks, at]})),
        suspect: (key, id) => change(key, guess => ({...guess, suspect: id})),
        clear: key => change(key, () => ({marks: [], suspect: ''})),
        clearAll: () => write(book, {}, store),
        any: () => Object.keys(read(book, store)).length > 0,
    };
}

const VISIT = book => 'atlas-turning-points-visit:' + book;
/** How far this reader has read, the turning point they had open, the ones whose answer they have already seen,
 *  and whether they said they know the whole book.
 *  Kept by paragraph, like the guesses, and in this browser only. */
export function visits(book, store = localStorage) {
    const load = () => {
        try {
            const kept = JSON.parse(store.getItem(VISIT(book))) ?? {};
            return {limit: Number.isInteger(kept.limit) && kept.limit > 0 ? kept.limit : 0, last: typeof kept.last === 'string' ? kept.last : '', seen: Array.isArray(kept.seen) ? kept.seen.filter(at => PLACE.test(at)) : [], known: kept.known === true};
        } catch { return {limit: 0, last: '', seen: [], known: false}; }
    };
    const save = change => { try { store.setItem(VISIT(book), JSON.stringify({...load(), ...change})); } catch { /* not kept, nothing lost */ } };
    return {
        get: load,
        reach: limit => save({limit}),
        open: last => save({last}),
        see: at => { const {seen} = load(); if (!seen.includes(at)) save({seen: [...seen, at]}); },
        // Someone who knows the book sees every answer. What they opened one by one is kept apart from it.
        know: known => save({known}),
        forget: () => save({last: '', seen: [], known: false}),
    };
}

/** A turning point's question often arrives as a sentence of story and then the question. The question is the heading. */
export function splitQuestion(text) {
    const found = /^(.*[.!?…]['"”’]?)\s+([A-Z][^.!?]*(?:\.\S[^.!?]*)*\?)$/s.exec(text);
    return found && !/\b(?:Mr|Mrs|Ms|Dr|St)\.$/.test(found[1]) ? {lead: found[1], question: found[2]} : {lead: '', question: text};
}
/** Is there somebody to suspect? "Who is Nicolas Flamel?" asks for a name, not a culprit. */
export function asksWho(text) {
    const {lead, question} = splitQuestion(text);
    // "An inscriber who is better than average" in the story sentence asks nothing.
    return (/\b(?:who|whose|whom|which of them)\b/i.test(question) || /^(?:somebody|someone)\b/i.test(lead))
        && !/^who(?:'s| is| are| was| were) (?:(?:he|she|they|the|this|that)\b|[A-Z])/.test(question.replace(/^Who/, 'who'));
}

const names = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);

/** The guess against the book: plain sentences, and the clearest sign that was missed. */
export function verdict({rows, guess, event, people, isMaybe}) {
    const marked = row => guess.marks.includes(row.at);
    const pointed = rows.filter(row => row.sign && row.kind !== 'misdirection');
    const caught = pointed.filter(marked).length, fooled = rows.filter(row => row.kind === 'misdirection' && marked(row)).length;
    const said = [];
    let missed = null;
    if (rows.some(marked)) {
        if (pointed.length) said.push(caught === pointed.length ? `You caught ${caught === 1 ? 'the only one' : `all ${caught}`}.` : `You caught ${caught} of ${pointed.length}.`);
        if (fooled) said.push(`${fooled === 1 ? 'One false trail' : `${fooled} false trails`} fooled you.`);
        const past = pointed.filter(row => !marked(row));
        missed = past.find(row => !isMaybe(row) && row.strength === 'strong') ?? past.find(row => !isMaybe(row)) ?? null;
    }
    const nameOf = id => people.find(person => person.id === id)?.name;
    const suspect = nameOf(guess.suspect);
    if (suspect) {
        const movers = event.roles.filter(role => role.role === 'mover').map(role => role.who);
        if (movers.includes(guess.suspect)) {
            const rest = movers.filter(id => id !== guess.suspect).map(nameOf).filter(Boolean);
            said.push(`You suspected ${suspect}, who made it happen${rest.length ? ` along with ${names(rest)}` : ''}.`);
        } else if (movers.some(nameOf)) said.push(`You suspected ${suspect}. ${names(movers.map(nameOf).filter(Boolean))} made it happen.`);
        else said.push(`You suspected ${suspect}. The book doesn’t put it on anyone.`);
    }
    return {said, missed};
}
