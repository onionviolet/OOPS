import {chapterName, chapterOf, el, lower, paragraphOf, pixel, placeOf, plainPlaces, plural, sourceLink} from './trail-dom.mjs';
import {balance, balanceSwitch, personLink} from './trail-people.mjs';
import {LEFT_OUT, askedLine, opensWithQuestion} from './trail-known.mjs';
import {asksWho, guessKey, splitQuestion, verdict} from './trail-guess.mjs';
import {routesAt} from './trail-map.mjs';
import {compareAccounts} from './trail-accounts.mjs';
import {tryAtClue} from './trail-trial.mjs';
import {nameWords, plainMoment} from './trail-plain.mjs';

/** Pages about the same turning point. To add one, give its label and address here and it takes its place
 *  in the row above the title: {label: 'Arcs', href: (state, event) => `/arcs?book=${state.book}&through=${state.through}`}. */
const NEIGHBOURS = [
    {label: 'The whole book', href: (state, event) => `/arcs?book=${state.book}&through=${state.through}&event=${event.id}`},
    {label: 'In their shoes', href: (state, event) => `/shoes?book=${state.book}&through=${state.through}&event=${event.id}`},
];

/** Older rows carry only a strength. */
export const maybe = row => row.sure ? row.sure === 'maybe' : row.strength === 'weak';
/** How far to trust a second reading, in the words a person would use. */
function sureWords(row) {
    if (row.kind === 'misdirection') return maybe(row) ? 'Possible false lead' : 'False lead';
    if (maybe(row)) return 'Could be coincidence';
    return row.strength === 'strong' ? 'Clear once you know' : 'Fits, looking back';
}
/** From here on a long line opens with its clear signs, and the rest on request. */
const MANY = 15;
const KIND = {
    planted: 'an early detail',
    echo: 'it comes back later',
    absence: 'what’s missing',
    behaviour: 'in how a person acts',
    object: 'an object to watch',
};
const STEP = {cause: 'This led to it', condition: 'Already true', choice: 'A choice', chance: 'By chance', cover: 'It hid the truth'};
const earlier = (a, b) => chapterOf(a.at) - chapterOf(b.at) || paragraphOf(a.at) - paragraphOf(b.at);

/** So many of them, evenly spaced along the book. */
const spread = (list, count) => list.length <= count ? list : Array.from({length: count}, (_, index) => list[Math.floor((index + .5) * list.length / count)]);

const doers = event => event.roles.filter(role => ['mover', 'helper'].includes(role.role)).map(role => role.who);

/** The signs of this event, set among as many moments that were not signs of it.
 *  Those stay dark in the second reading, so lighting up means something. */
export function readingRows(event, {events, passages, people}, marks = []) {
    const names = nameWords(people);
    const signs = event.hints.map((hint, index) => {
        const twin = event.hints.slice(0, index).filter(other => other.at === hint.at).length;
        return {...hint, id: hint.at + (twin ? '-' + (twin + 1) : ''), sign: true};
    });
    const taken = new Set(signs.map(sign => sign.at));
    const every = [...new Set(events.flatMap(other => other.hints.map(hint => hint.at)))];
    const others = passages.filter(item => !taken.has(item.at) && earlier(item, event) < 0).map(item => {
        // Matched by where it stands in the book. The wording of the two may differ.
        const belongs = events.filter(other => other.id !== event.id && other.hints.some(hint => hint.at === item.at));
        // A note in the very next paragraph to a sign often tells the same moment again, so it is not called ordinary either.
        const beside = !belongs.length && every.some(at => chapterOf(at) === chapterOf(item.at) && Math.abs(paragraphOf(at) - paragraphOf(item.at)) <= 1);
        return {at: item.at, id: item.at, firstRead: belongs.length ? item.text : plainMoment(item.text, names), belongs, beside};
    }).filter(item => item.firstRead && (!item.beside || marks.includes(item.at)));
    const room = Math.min(others.length, 20, Math.max(3, signs.length)), plain = others.filter(item => !item.belongs.length);
    // Mostly plain moments, or lighting up would mean little. Signs of something else come first from the turning
    // points with the same people behind them: they are the ones a reader could take for signs of this one.
    const share = Math.max(room - plain.length, Math.round(room / 3)), behind = doers(event);
    const alike = item => Math.max(...item.belongs.map(other => doers(other).filter(who => behind.includes(who)).length / Math.max(1, new Set([...behind, ...doers(other)]).size)));
    const elsewhere = others.filter(item => item.belongs.length).map(item => ({item, score: alike(item)})), least = elsewhere.map(({score}) => score).sort((a, b) => b - a)[Math.min(share, elsewhere.length) - 1];
    const near = elsewhere.filter(({score}) => score >= least).map(({item}) => item).sort(earlier);
    const picked = new Set([...spread(near, share), ...spread(plain, room - Math.min(share, near.length))]);
    // A moment the reader marked while the answer was still ahead keeps its place.
    for (const other of others) if (marks.includes(other.at)) picked.add(other);
    return [...signs, ...picked].sort(earlier);
}

function gutter(app, at, previous, extra = '') {
    const place = placeOf(app.data.parts, chapterOf(at));
    const before = previous && placeOf(app.data.parts, chapterOf(previous));
    const same = before && before.chapter === place.chapter && before.part === place.part;
    if (same) return el('span', {class: 'where' + extra});
    return el('span', {class: 'where' + extra},
        place.part && place.part !== before?.part ? el('b', {text: 'Book ' + place.part}) : '',
        el('span', {text: 'Ch. ' + place.chapter.toLocaleString('en-US')}));
}

/** Many silent chapters between two moments leave a little more air. */
const airBefore = (at, previous) => {
    const gap = previous ? chapterOf(at) - chapterOf(previous) : 0;
    return Math.min(40, Math.round(7 * Math.log2(Math.max(1, gap)))) + 'px';
};

const joined = nodes => nodes.flatMap((node, index) => index ? [', ', node] : [node]);

function momentRow(app, row, previous, previousSign) {
    const misled = row.kind === 'misdirection';
    const note = row.sign && el('div', {class: 'note', id: 'note-' + row.id},
        el('p', {class: 'meaning'}, plainPlaces(app.data.parts, row.secondRead) + ' ',
            el('span', {class: 'sure'}, sureWords(row), KIND[row.kind] ? el('span', {class: 'kind', text: ', ' + KIND[row.kind]}) : '')),
        row.why ? el('p', {class: 'why', text: plainPlaces(app.data.parts, row.why)}) : '');
    // Its title only for someone who has read that answer.
    const of = row.belongs?.find(app.knows.told);
    const other = row.belongs?.length ? el('p', {class: 'elsewhere'}, 'A sign of something else', of ? [': ', app.link({event: of.id, sign: row.at}, of.title)] : '') : '';
    return el('li', {
        class: ['moment', row.sign ? ['sign', misled && 'misled', maybe(row) ? 'maybe' : 'clear'].filter(Boolean).join(' ') : row.belongs?.length ? 'other' : 'plain'].join(' '),
        'data-id': row.id, 'data-at': row.at, '--air': airBefore(row.at, previous),
    },
    gutter(app, row.at, previous),
    // With the ordinary moments folded away, the label counts from the last sign instead.
    row.sign ? gutter(app, row.at, previousSign, ' folded-where') : '',
    el('span', {class: 'knot', 'aria-hidden': 'true'}),
    el('div', {class: 'was'},
        el('button', {type: 'button', class: 'passage', onclick: () => app.pressMoment(row), text: row.firstRead}),
        el('p', {class: 'yours'}),
        el('p', {class: 'cite'}, el('span', {text: chapterName(app.data.parts, chapterOf(row.at)) + ', paragraph ' + paragraphOf(row.at)}), sourceLink(app, row.at))),
    note || other || '', row.sign ? tryAtClue(app, row) : '');
}

/** Short of the end of the book, a moment can still turn out to be a sign, so nothing is called ordinary yet. */
const ordinaryName = ({limit, chapters}) => limit < chapters ? 'other moment' : 'ordinary moment';
export const summary = (rows, second, held, data) => {
    if (!second) return `${plural(rows.length, 'moment')} on the way there.` + (held ? ` ${held} more below.` : '');
    const misled = rows.filter(row => row.kind === 'misdirection').length;
    const pointed = rows.filter(row => row.sign).length - misled;
    const elsewhere = rows.filter(row => row.belongs?.length).length, rest = rows.length - pointed - misled - elsewhere;
    return [plural(pointed, 'sign'), misled && plural(misled, 'false trail'), elsewhere && plural(elsewhere, 'sign of something else', 'signs of something else'), rest && plural(rest, ordinaryName(data))].filter(Boolean).join(', ') + '.';
};

export function readSwitch(app, onChange) {
    const option = (value, label) => el('label', {},
        el('input', {type: 'radio', name: 'read', value, checked: app.state.read === value, onchange: () => onChange(value)}),
        el('span', {text: label}));
    return el('fieldset', {class: 'switch'}, el('legend', {text: 'Which reading'}), option('first', 'First read'), option('second', 'Second read'));
}

function steps(app, event) {
    if (!event.chain.length) return null;
    return el('section', {class: 'part', id: 'steps'}, el('h2', {text: 'Step by step'}),
        el('ol', {class: 'line steps'}, event.chain.map((step, index) => el('li', {class: 'step', '--air': airBefore(step.at, event.chain[index - 1]?.at)},
            gutter(app, step.at, event.chain[index - 1]?.at),
            el('span', {class: 'knot', 'aria-hidden': 'true'}),
            el('div', {class: 'was'}, el('p', {text: plainPlaces(app.data.parts, step.what)}),
                el('p', {class: 'cite open'}, STEP[step.kind] ? el('span', {text: STEP[step.kind]}) : '', step.who.length ? el('span', {}, joined(step.who.map(id => personLink(app, id)))) : '', sourceLink(app, step.at))),
            step.because ? el('p', {class: 'because', text: plainPlaces(app.data.parts, step.because)}) : ''))));
}

/** One thin line standing in for each run of moments that were not signs. */
function foldRuns(app, rows) {
    const runs = new Map();
    rows.forEach((row, index) => {
        if (row.sign || (index && !rows[index - 1].sign)) return;
        let size = 1;
        while (rows[index + size] && !rows[index + size].sign) size++;
        const run = rows.slice(index, index + size), ids = run.map(item => item.id);
        runs.set(row, el('li', {class: 'fold'}, el('button', {type: 'button', text: plural(size, run.some(item => item.belongs?.length) ? 'other moment' : ordinaryName(app.data)), onclick: event => {
            const line = event.currentTarget.parentElement, first = line.nextElementSibling;
            line.classList.add('shown');
            for (const id of ids) app.row(id).classList.add('shown');
            first.querySelector('.passage').focus({preventScroll: true});
        }})));
    });
    return runs;
}

function people(app, event) {
    if (!event.roles.length) return null;
    return el('section', {class: 'part', id: 'people'}, el('div', {class: 'part-head'}, el('h2', {text: 'Who gained, who paid'}), balanceSwitch(app)),
        balance(app, event.roles.map(role => ({role, event, head: personLink(app, role.who)})), {ordered: true}));
}

/** The strip under the switch. First reading: a place to guess. Second: the guess against the book.
 *  Both are laid in the same space, so switching never moves the line below. */
function guessStrip(app, {key, answer}) {
    const count = el('span', {class: 'marked-count', role: 'status'});
    const clear = el('button', {type: 'button', class: 'textlink', text: 'Clear', onclick: () => app.clearGuess()});
    const told = el('p', {class: 'guess-second'});
    const strip = el('div', {class: 'guess'},
        el('div', {class: 'guess-first'}, el('span', {text: 'Mark the moments you think give it away.'}), count, clear), answer ? told : '');
    strip.update = () => {
        const guess = app.guess.get(key), some = guess.marks.length || guess.suspect;
        count.textContent = guess.marks.length ? `${guess.marks.length} marked.` : '';
        clear.hidden = !some;
        if (!answer) return;
        const {said, missed} = answer(guess);
        told.replaceChildren(said.length ? said.join(' ') : 'Mark a few moments in First read, then come back to see how you did.');
        if (missed) told.append(' Got past you: ', el('button', {type: 'button', class: 'textlink', text: missed.firstRead, onclick: () => app.goSign(missed.id)}));
        told.classList.toggle('quiet', !said.length);
    };
    return strip;
}

/** The question as the heading, with the people met so far beside it when it asks after a person. */
function asking(app, {key, text, candidates}) {
    const {lead, question} = splitQuestion(text);
    const select = asksWho(text) && candidates.length > 1 && el('select', {onchange: event => app.setSuspect(event.target.value)},
        el('option', {value: '', text: 'No one yet'}), candidates.map(person => el('option', {value: person.id, text: person.name})));
    const node = el('div', {class: 'asked'}, lead ? el('p', {class: 'what', text: lead}) : '', el('h1', {text: pixel(question)}),
        select ? el('p', {}, el('label', {class: 'suspect'}, 'Who do you suspect? ', select)) : '');
    node.update = () => { if (select) { const {suspect} = app.guess.get(key); select.value = candidates.some(person => person.id === suspect) ? suspect : ''; } };
    return node;
}
/** What the reader's own mark on one moment came to. */
function yours(row, marked, some, data) {
    if (!row.sign) return !marked ? '' : 'You marked this. ' + (row.belongs?.length ? 'It is a sign, but of something else.' : row.beside ? 'It sits right beside a sign.'
        : data.limit < data.chapters ? 'Nothing you have read makes it a sign.' : 'It was ordinary.');
    if (row.kind === 'misdirection') return marked ? 'This one fooled you.' : '';
    return marked ? 'You caught this.' : some && !maybe(row) ? 'Got past you.' : '';
}

/** An empty reading has three different reasons, and they should not sound alike. */
function noSigns(reread) {
    const [head, line] = !reread ? ['No second reading yet', 'Nobody has gone back through the earlier chapters with this ending in mind.']
        : reread.chapters.length >= reread.of ? ['Nothing gave it away', 'The earlier chapters were read again with this ending in mind, and no sign of it held up.']
            : ['No signs found so far', 'Only some of the earlier chapters have been read again with this ending in mind.'];
    return el('section', {class: 'none'}, el('h2', {text: head}), el('p', {text: line}));
}

export function eventPage(app, event) {
    const key = guessKey(event), kept = app.guess.get(key).marks;
    const all = event.hints.length ? readingRows(event, app.data, kept) : [];
    const signs = all.filter(row => row.sign);
    const held = signs.length >= MANY && signs.some(row => !maybe(row)) && !app.showAll
        && !signs.some(row => (row.id === app.state.sign || kept.includes(row.at)) && maybe(row)) ? signs.filter(maybe).length : 0;
    const rows = held ? all.filter(row => !row.sign || !maybe(row)) : all;
    const stepsPart = steps(app, event), peoplePart = people(app, event);
    const runs = foldRuns(app, rows);
    const status = el('span', {role: 'status', text: summary(rows, app.state.read === 'second', held, app.data)});
    // Both lines are laid in the same space, so the longer one never pushes the page down.
    const count = el('p', {class: 'summary both'}, status, [false, true].map(second => el('span', {'aria-hidden': 'true', text: summary(rows, second, held, app.data)})));
    // With a question to ask and moments to ask it of, the first reading keeps the answer to itself.
    const asks = opensWithQuestion(event);
    const ask = asks ? asking(app, {key, text: event.teaser, candidates: rows.length ? app.data.people.filter(person => earlier({at: person.first}, event) < 0) : []}) : null;
    const strip = rows.length ? guessStrip(app, {key,
        answer: guess => verdict({rows, guess, event, people: app.data.people, isMaybe: maybe})}) : null;
    const tell = [], jump = [peoplePart && ['people', 'Who gained, who paid'], stepsPart && ['steps', 'Step by step']].filter(Boolean)
        .map(([id, label]) => el('a', {href: '#' + id, class: 'tells', onclick: click => { click.preventDefault(); app.jump(id); }, text: label}));
    if (event.comparison) jump.unshift(el('button', {class:'textlink trial-jump', type:'button', text:'Check both accounts', onclick: () => app.jump('accounts')}));
    const trip = app.data.trials?.find(t => t.event === event.id);
    if (event.routes) jump.unshift(el('button', {class:'textlink trial-jump', type:'button', text:event.routes.link, onclick: () => app.jump('routes')}));
    const visit = trip && (() => {
        if (app.state.sign !== trip.sign) app.selectSign(trip.sign);
        const target = document.querySelector('.try-here');
        target.closest('.moment').scrollIntoView({block:'start'});
        target.querySelector('.trial-go').focus({preventScroll:true});
    });
    if (visit) jump.unshift(el('button', {class:'textlink trial-jump', type:'button', text:'Try in OOPS', onclick:visit}));
    if (rows.length || stepsPart) tell.push(el('a', {href: app.urlFor({tell: '1'}), class: 'tell', onclick: click => { click.preventDefault(); app.tell(1); }, text: 'Tell it to me'}));
    jump.push(...NEIGHBOURS.map(({label, href}) => el('a', {href: href(app.state, event), class: 'tells', text: label})), ...tell);
    const ordinary = rows.length - rows.filter(row => row.sign).length;
    const fold = ordinary ? el('button', {type: 'button', class: 'textlink', 'aria-pressed': 'false', text: 'Fold the rest', onclick: () => setFold(!page.classList.contains('folded'))}) : '';
    const tools = el('div', {class: 'second-tools'}, el('button', {type: 'button', class: 'textlink', title: 'Or press N, and P to go back', text: 'Next sign', onclick: () => app.nextSign(1)}), fold);
    function setFold(on) {
        app.keepPlace(() => {
            page.classList.toggle('folded', on);
            for (const item of page.querySelectorAll('.shown')) item.classList.remove('shown');
        });
        fold.setAttribute('aria-pressed', String(on));
        fold.textContent = on ? 'Show the rest' : 'Fold the rest';
    }
    const answered = [el('h1', {text: pixel(event.title)}), el('p', {class: 'what', text: event.what})];
    const page = el('article', {class: 'event' + (asks ? ' asks' : ''), 'data-read': app.state.read},
        el('header', {class: 'title'}, app.data.sample ? el('p', {class:'quiet sample', text:'Selected passages · ' + app.data.sample.passages + ' checked so far'}) : '',
            el('div', {class: 'above'}, el('p', {class: 'quiet', text: asks ? askedLine(app.data.parts, event) : chapterName(app.data.parts, chapterOf(event.at))}),
            jump.length ? el('nav', {'aria-label': 'On this page'}, jump) : ''),
            ...(asks ? [el('div', {class: 'turning'}, ask, el('div', {class: 'answered'}, el('p', {class: 'once', text: event.teaser}), el('div', {class: 'answer'}, answered)))] : answered),
            asks && !rows.length ? el('p', {class: 'so-line'}, el('button', {type: 'button', class: 'so', text: 'So what happened?', onclick: () => app.answer()})) : '',
            !rows.length && event.changed ? el('p', {class: 'what after', text: event.changed}) : ''),
        rows.length ? el('section', {class: 'signs', 'aria-label': 'The two readings'},
            el('div', {class: 'bar'}, readSwitch(app, value => app.setRead(value)), count, tools), strip,
            el('ol', {class: 'line moments'}, rows.flatMap((row, index) => [runs.get(row) ?? '', momentRow(app, row, rows[index - 1]?.at, rows.slice(0, index).findLast(item => item.sign)?.at)])),
            held ? el('p', {class: 'more'}, el('button', {type: 'button', class: 'textlink', onclick: () => app.revealAll(), text: `Show ${plural(held, 'more moment')}`})) : '',
            el('div', {class: 'arrival'}, gutter(app, event.at), el('span', {class: 'knot', 'aria-hidden': 'true'}),
                el('div', {class: 'was'}, asks ? el('button', {type: 'button', class: 'so', text: 'So what happened?', onclick: () => app.answer()}) : '',
                    el('div', {class: 'so-it-was'}, el('h2', {text: pixel(event.title)}), event.changed ? el('p', {text: event.changed}) : '', el('p', {class: 'cite open'}, sourceLink(app, event.at))))))
            : noSigns(app.data.reread),
        routesAt(app, event.routes, visit), compareAccounts(app, event.comparison), peoplePart ?? '', stepsPart ?? '',
        event.otherReading || event.open ? el('section', {class: 'part doubts'},
            event.otherReading ? el('div', {}, el('h2', {text: 'It could also be'}), el('p', {class: 'sure', text: 'The best argument against it'}), el('p', {text: plainPlaces(app.data.parts, event.otherReading)})) : '',
            event.open ? el('div', {}, el('h2', {text: 'Still open here'}), el('p', {text: plainPlaces(app.data.parts, event.open)})) : '') : '');
    // A long line opens folded, so its signs stay in sight of each other.
    if (ordinary && signs.length >= MANY) { page.classList.add('folded'); fold.textContent = 'Show the rest'; fold.setAttribute('aria-pressed', 'true'); }
    page.guessKey = key;
    page.updateSummary = () => { status.textContent = summary(rows, app.state.read === 'second', held, app.data); };
    page.updateGuess = () => {
        const {marks} = app.guess.get(key), some = rows.some(row => marks.includes(row.at));
        for (const row of rows) {
            const item = page.querySelector(`[data-id="${row.id}"]`), marked = marks.includes(row.at);
            item.classList.toggle('marked', marked);
            item.querySelector('.yours').textContent = yours(row, marked, some, app.data);
        }
        strip?.update();
        ask?.update();
    };
    return page;
}

/** Not reached yet: the question, and every noted moment so far with no word on which ones count. */
export function questionPage(app, question) {
    const {passages, parts, limit} = app.data;
    const names = nameWords(app.data.people);
    const written = new Set(app.data.events.flatMap(event => event.hints.map(hint => hint.at)));
    const readable = passages.map(item => ({at: item.at, firstRead: written.has(item.at) ? item.text : plainMoment(item.text, names)})).filter(item => item.firstRead);
    const shown = readable.slice(-24);
    const strip = guessStrip(app, {key: question.at}), ask = asking(app, {key: question.at, text: question.text, candidates: app.data.people});
    const page = el('article', {class: 'event ahead'},
        el('header', {class: 'title'}, el('p', {class: 'quiet', text: 'Still ahead of you'}), ask,
            el('p', {class: 'what', text: `You have read to ${lower(chapterName(parts, limit))}. The answer is further on.`})),
        shown.length ? el('section', {class: 'signs', 'aria-label': 'What you have read'},
            el('p', {class: 'lead', text: shown.length < readable.length ? 'The last things you read' : 'What you have read so far'}), strip,
            el('ol', {class: 'line moments'}, shown.map((row, index) => momentRow(app, {...row, id: row.at}, shown[index - 1]?.at)))) : '');
    page.guessKey = question.at;
    page.updateSummary = () => {};
    page.updateGuess = () => {
        const {marks} = app.guess.get(question.at);
        for (const item of page.querySelectorAll('.moment')) item.classList.toggle('marked', marks.includes(item.dataset.at));
        strip.update();
        ask.update();
    };
    return page;
}

export function personPage(app, person) {
    // Even the question would say too much here: it would tie this person to it.
    const touched = app.data.events.filter(app.knows.told)
        .flatMap(event => event.roles.filter(role => role.who === person.id).map(role => ({role, event,
            head: app.link({event: event.id, ask: '', person: '', sign: '', read: 'second'}, pixel(event.title), 'event-name')})));
    const page = el('article', {class: 'event person', 'data-read': app.state.read},
        el('header', {class: 'title'}, el('p', {class: 'quiet', text: 'First seen in ' + lower(chapterName(app.data.parts, chapterOf(person.first)))}), el('h1', {text: person.name})),
        person.lineAfter ? el('div', {class: 'bar'}, readSwitch(app, value => app.setRead(value)),
            app.data.events.every(event => app.knows.told(event) || !event.roles.some(role => role.who === person.id)) ? '' : el('p', {class: 'summary warn', text: 'The second read gives an answer away.'})) : '',
        el('div', {class: 'faces'}, el('p', {class: 'seems', text: person.line}),
            person.lineAfter ? el('div', {class: 'note'}, el('p', {class: 'meaning', text: person.lineAfter}), person.nameAfter ? el('p', {class: 'quiet', text: 'Known by then as ' + person.nameAfter + '.'}) : '',
                el('p', {class: 'cite open'}, sourceLink(app, person.after, lower(chapterName(app.data.parts, chapterOf(person.after))).replace(/^./, c => c.toUpperCase())))) : ''),
        el('section', {class: 'part'}, el('div', {class: 'part-head'}, el('h2', {text: 'What it cost them, what it gave them'}), touched.length ? balanceSwitch(app) : ''),
            touched.length ? balance(app, touched) : el('p', {class: 'quiet', text: 'Nothing to show yet.'}),
            app.data.events.every(app.knows.told) ? '' : el('p', {class: 'left-out', text: LEFT_OUT})));
    page.updateSummary = () => {};
    return page;
}
