/** "Tell it to me": one turning point, one step per screen. Built only from what the page already holds,
 *  which the server has cut at the chapter limit, so there is nothing later here to hide. */
import {chapterName, chapterOf, el, paragraphOf, pixel, plainPlaces} from './trail-dom.mjs';
import {byPart} from './trail-people.mjs';

const MOST_SIGNS = 10, MOST_PEOPLE = 6;
const inOrder = (a, b) => chapterOf(a.at) - chapterOf(b.at) || paragraphOf(a.at) - paragraphOf(b.at);

/** Pure, so it can be checked without a browser. */
export function tellSteps(event, {people}, isMaybe) {
    const clear = event.hints.filter(hint => !isMaybe(hint));
    const from = event.hints.length > MOST_SIGNS ? clear : event.hints;
    const signs = from.length <= MOST_SIGNS ? from
        : Array.from({length: MOST_SIGNS}, (_, index) => from[Math.floor((index + .5) * from.length / MOST_SIGNS)]);
    const told = new Map();
    for (const sign of [...signs].sort(inOrder)) {
        if (!told.has(sign.at)) told.set(sign.at, {kind: 'sign', at: sign.at, text: sign.firstRead, now: sign.secondRead, misled: sign.kind === 'misdirection', maybe: isMaybe(sign)});
    }
    for (const step of event.chain) {
        // One paragraph, one screen: a step there only adds what it led to.
        if (told.has(step.at)) told.get(step.at).then ??= step.because;
        else told.set(step.at, {kind: 'step', at: step.at, text: step.what, then: step.because});
    }
    const named = side => event.roles.filter(role => role[side]).sort(byPart)
        .map(role => ({name: people.find(person => person.id === role.who)?.name, text: role[side]})).filter(item => item.name);
    const gained = named('gains'), paid = named('pays');
    return [
        {kind: 'question', at: event.askedFrom || event.at, text: event.teaser || 'How did it come to this?'},
        ...[...told.values()].filter(item => chapterOf(item.at) <= chapterOf(event.at)).sort(inOrder),
        {kind: 'event', at: event.at, text: event.title, now: event.what, then: event.changed},
        gained.length && {kind: 'people', side: 'gained', at: event.at, text: 'Who gained', people: gained.slice(0, MOST_PEOPLE), more: gained.length - MOST_PEOPLE},
        paid.length && {kind: 'people', side: 'paid', at: event.at, text: 'Who paid', people: paid.slice(0, MOST_PEOPLE), more: paid.length - MOST_PEOPLE},
    ].filter(Boolean);
}

/** `onStep` keeps the address in step; `onLeave` runs once the screen has closed. */
export function openTelling({event, data, isMaybe, start, onStep, onLeave}) {
    const steps = tellSteps(event, data, isMaybe), words = value => plainPlaces(data.parts, value);
    const last = chapterOf(event.at);
    // A little room at both ends keeps the first and last chapter off the edge.
    const along = at => last < 2 ? 100 : (chapterOf(at) - 1) / (last - 1) * 100;
    let now = Math.max(0, Math.min(steps.length - 1, start));

    const stage = el('div', {class: 'stage', 'aria-live': 'polite'});
    const here = el('span', {class: 'here'}), label = el('span', {class: 'here-name'}), run = el('span', {class: 'run'});
    const count = el('span', {class: 'count'});
    const back = el('button', {type: 'button', text: 'Back', onclick: () => move(-1)});
    const next = el('button', {type: 'button', text: 'Next', onclick: () => now === steps.length - 1 ? screen.close() : move(1)});
    const places = [...new Set(steps.map(step => chapterOf(step.at)))];
    const breaks = (data.parts ?? []).filter(part => part.from > 1 && part.from <= last);
    const screen = el('dialog', {class: 'telling', 'aria-label': 'Tell it to me' + (event.teaser ? ': ' + event.teaser : '')},
        el('div', {class: 'telling-top'}, el('span', {text: data.title}), el('button', {type: 'button', text: 'Leave', title: 'Or press Esc', onclick: () => screen.close()})),
        stage,
        el('div', {class: 'telling-foot'},
            el('div', {class: 'chapters', 'aria-hidden': 'true'}, el('span', {class: 'whole'}), run,
                breaks.map(part => el('span', {class: 'break', '--x': along(`c${part.from}p1`) + '%'})),
                places.map(chapter => el('span', {class: 'stop', '--x': along(`c${chapter}p1`) + '%'})), here, label),
            el('div', {class: 'telling-keys'}, back, count, next)));

    function draw() {
        const step = steps[now], x = along(step.at);
        const size = step.text.length > 120 ? 'long' : step.text.length > 64 ? 'middling' : 'short';
        const body = step.kind === 'people'
            ? [el('h2', {text: step.text}), el('ul', {class: step.people.length > 3 ? 'two' : ''}, step.people.map(item => el('li', {}, el('strong', {text: item.name}), el('span', {text: words(item.text)})))),
                step.more > 0 ? el('p', {class: 'then', text: `And ${step.more} more.`}) : '']
            : [el(step.kind === 'event' || step.kind === 'question' ? 'h2' : 'p', {class: 'big', text: ['event', 'question'].includes(step.kind) ? pixel(step.text) : words(step.text)}),
                step.now ? el('p', {class: 'now', text: words(step.now)}) : '',
                step.misled || step.maybe ? el('p', {class: 'then small', text: step.misled ? 'Meant to mislead' : 'Could be coincidence'}) : '',
                step.then ? el('p', {class: 'then', text: words(step.then)}) : ''];
        stage.replaceChildren(el('div', {class: ['scene', 'on-' + step.kind, step.side && 'who-' + step.side, size, step.misled && 'misled'].filter(Boolean).join(' '), 'data-step': now},
            el('span', {class: 'sr', text: chapterName(data.parts, chapterOf(step.at)) + '.'}), ...body));
        for (const node of [here, label, run]) node.style.setProperty('--x', x + '%');
        label.textContent = chapterName(data.parts, chapterOf(step.at));
        label.style.setProperty('--shift', -x + '%');
        count.textContent = `${now + 1} of ${steps.length}`;
        back.disabled = now === 0;
        next.textContent = now === steps.length - 1 ? 'Done' : 'Next';
        stage.scrollTop = 0;
    }
    function move(by) {
        const to = Math.max(0, Math.min(steps.length - 1, now + by));
        if (to === now) return;
        now = to;
        draw();
        if (document.activeElement === document.body) screen.focus();
        onStep(now, steps[now].kind);
    }
    screen.addEventListener('keydown', key => {
        if (key.metaKey || key.ctrlKey || key.altKey) return;
        const by = {ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Home: -steps.length, End: steps.length}[key.key];
        if (by) { key.preventDefault(); move(by); }
        // The screen itself holds the focus, so Space and Enter go on without a box around a button.
        else if (key.target === screen && (key.key === ' ' || key.key === 'Enter')) { key.preventDefault(); next.click(); }
    });
    stage.addEventListener('click', click => { if (!getSelection()?.toString()) move(click.clientX < innerWidth / 3 ? -1 : 1); });
    screen.addEventListener('close', () => { screen.remove(); onLeave(); });
    document.body.append(screen);
    draw();
    screen.tabIndex = -1;
    screen.showModal();
    screen.focus();
    onStep(now, steps[now].kind);
    return screen;
}
