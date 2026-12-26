import {chapterName, chapterOf, el, lower, plainPlaces, sourceLink} from './trail-dom.mjs';

const ROLE = {
    mover: 'Made it happen', helper: 'Helped', unwitting: 'Helped without knowing',
    blocker: 'Stood in the way', target: 'It was done to them', bystander: 'Stood by',
};
const ORDER = Object.keys(ROLE);
/** From whoever made it happen to whoever stood by. */
export const byPart = (a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role);

export function personLink(app, id) {
    const person = app.data.people.find(item => item.id === id);
    return person ? app.link({event: '', ask: '', person: id, sign: ''}, person.name) : '';
}

/** The same people, asked two things. Like the two readings, only the words in the middle change. */
export function balanceSwitch(app) {
    const option = (value, label) => el('label', {},
        el('input', {type: 'radio', name: 'side', value, checked: app.state.side === value, onchange: () => app.setSide(value)}), el('span', {text: label}));
    return el('fieldset', {class: 'switch small'}, el('legend', {text: 'About these people'}), option('did', 'What they did'), option('knew', 'What they knew'));
}

/** One axis for everybody: the run of chapters up to the event, bright from when they knew. */
function knewLine(at, event) {
    const start = (chapterOf(at) - 1) / Math.max(1, chapterOf(event.at) - 1) * 100;
    return el('span', {class: 'knew-line', '--from': Math.max(0, Math.min(start, 97)) + '%', 'aria-hidden': 'true'});
}

function middle(app, {role, event, head}) {
    const parts = app.data.parts;
    return el('div', {class: 'who'},
        el('h3', {}, head, el('small', {text: ROLE[role.role] ?? ''})),
        el('div', {class: 'told'},
            el('p', {class: 'did', text: plainPlaces(parts, role.did)}),
            el('div', {class: 'knew'},
                role.knew ? el('p', {text: plainPlaces(parts, role.knew)}) : el('p', {class: 'quiet', text: 'The book doesn’t say.'}),
                role.knewAt ? el('p', {class: 'since'}, knewLine(role.knewAt, event), sourceLink(app, role.knewAt, 'Since ' + lower(chapterName(parts, chapterOf(role.knewAt))))) : '',
                role.gap ? el('div', {class: 'gap'}, el('small', {text: 'What they didn’t see'}), el('p', {text: plainPlaces(parts, role.gap)}),
                    role.gapAt?.length ? el('p', {class: 'since'}, sourceLink(app, role.gapAt.at(-1), 'It comes out in ' + lower(chapterName(parts, chapterOf(role.gapAt.at(-1)))))) : '') : '')));
}

const side = (app, className, label, text) => text
    ? el('div', {class: 'side-of ' + className}, el('b', {text: label}), el('p', {text: plainPlaces(app.data.parts, text)}))
    : el('div', {class: 'side-of ' + className + ' nil', 'aria-hidden': 'true'});

/** Paid on the left, gained on the right, the person on the line between them. On an event people come in the
 *  order of their part in it, from whoever made it happen to whoever stood by. A person's own page keeps story order. */
export function balance(app, rows, {ordered = false} = {}) {
    const touched = rows.filter(({role}) => role.gains || role.pays), rest = rows.filter(row => !touched.includes(row));
    if (ordered) for (const list of [touched, rest]) list.sort((a, b) => byPart(a.role, b.role));
    return el('div', {class: 'balance', 'data-side': app.state.side},
        touched.length ? el('ol', {class: 'scales'}, touched.map(row => el('li', {},
            side(app, 'paid', 'Paid', row.role.pays), middle(app, row), side(app, 'gained', 'Gained', row.role.gains)))) : '',
        rest.length ? el('p', {class: 'rest-lead', text: touched.length ? 'Nothing gained or paid, as far as the book says' : 'The book doesn’t say anyone gained or paid.'}) : '',
        rest.length ? el('ul', {class: 'rest'}, rest.map(row => el('li', {}, middle(app, row)))) : '');
}
