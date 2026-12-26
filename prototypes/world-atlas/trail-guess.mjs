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
            said.push(`You were right about ${suspect}.` + (rest.length ? ` ${names(rest)} ${rest.length === 1 ? 'was' : 'were'} in it too.` : ''));
        } else if (movers.length) said.push(`You suspected ${suspect}. It was ${names(movers.map(nameOf).filter(Boolean))}.`);
        else said.push(`You suspected ${suspect}. The book names nobody.`);
    }
    return {said, missed};
}
