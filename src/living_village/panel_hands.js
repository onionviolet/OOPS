// "Your yard" inside Village folk: what stands there, an hour's watching, and, once something has been learned that way, a
// sentence built from picks and read back before it is said. It draws view_hands.js and keeps nothing but the open picks.
import {kitElement} from '../ui/kit.js';
import {drawPot, potView, pressPot} from './view_pot.js';
import {handsAct, handsView, readBack} from './view_hands.js';

const el = (tag, cls = '', text = null) => kitElement(tag, cls, text);
const cap = s => s[0].toUpperCase() + s.slice(1);
let pick = {what: '', from: '', to: '', much: '', skin: false, wrap: '', cue: ''};

export const yardShows = () => { const v = handsView(); return v && [v, pick, potView()]; };
/** What a press here does; `act:argument` with the picks standing for a cast. */
export const pressYard = id => { if (id.startsWith('pot:')) return pressPot(id); const [, kind, ...rest] = id.split(':'); return kind === 'offer' ? handsAct('cast', {...pick, steps: readBack(pick).offers[Number(rest[0])]?.steps}) : kind === 'cast' ? handsAct('cast', rest.length ? {work: rest.join(':'), from: pick.from, to: pick.to} : pick) : handsAct(kind, ...(kind === 'watch' ? [rest.join(':')] : rest)); };

/** The rows of the fold. `button(row)` and `fold(key, title, aside, ...inside)` are the panel's own. */
export function drawYard({button, fold, press, redraw}) {
    const v = handsView(), off = v.blocked, out = [], line = (text, cls = '') => el('p', cls, text);
    const things = el('div', 'village-ways');
    for (const t of v.things) if (t.stirring || t.tied.length) things.append(button({id: `hands:watch:${t.id}`, label: `Watch ${t.name}`, cost: [t.looks, 'an hour'].filter(Boolean).join(' · '), reason: ''}, off, press), ...t.tied.map(x => line(x, 'village-quiet')));
    if (!things.childElementCount) out.push(line('Nothing in the yard is doing anything worth watching just now. Wet the washing or feed the stove, and something will.', 'village-quiet'));
    if (!v.begun) out.push(line('Heat and damp come and go in things all day. Sit by something wet, or something hot, for an hour and see what you notice.'));
    out.push(things, fold('yard chores', 'Chores', 'water, washing, stove', (box => { box.append(...v.chores.map(c => button({cost: '', ...c}, off, press))); return box; })(el('div', 'village-ways'))));
    if (v.begun) out.push(fold('yard words', 'Work with your hands', `${v.breath} breath`, composer(v, off, {button, press, redraw})));
    const pot = potView(); if (pot) out.push(fold('yard pot', 'The pot', pot.state, ...drawPot(pot, {button, fold, press, el})));
    if (v.works.length) out.push(fold('yard works', 'What you have tried', `${v.works.length}`, ...v.works.map(w => {
        const box = el('section', 'village-told'); box.append(line(w.name ? `${cap(w.name)}. ${w.text}` : w.text));
        if (w.nameable) box.append(button({id: `hands:name:${w.id}`, label: 'Give it a name', cost: '', reason: ''}, off, press));
        return box;
    })));
    if (v.pages.length) out.push(fold('yard notes', 'Notebook', '', ...v.pages.map(p => { const box = el('section', 'village-told'); box.append(line(p.text)); if (p.look) box.append(button({id: `hands:look:${p.n}`, label: 'Go and look again', cost: '', reason: ''}, off, press)); return box; })));
    return out;
}

function composer(v, off, {button, press, redraw}) {
    const box = el('div', 'village-words'), ids = v.things.map(t => t.id), bare = [['here', 'the air'], ['me', 'yourself']], named = v.things.map(t => [t.id, t.name]);
    if (!v.stuffs.includes(pick.what)) pick = {...pick, what: v.stuffs[0], much: ''};
    if (![...ids, 'here', 'me'].includes(pick.from)) pick = {...pick, from: 'y.washing'};
    const thingFrom = ids.includes(pick.from), tos = [...bare.filter(([id]) => thingFrom && id !== pick.from), ...(thingFrom && !v.can.other ? [] : named.filter(([id]) => id !== pick.from))];
    if (!tos.some(([id]) => id === pick.to)) pick = {...pick, to: tos[0][0]};
    const choose = (key, label, options) => {
        const wrap = el('label', 'village-word'), s = el('select'); wrap.append(el('span', '', label), s); s.dataset.villagePick = key;
        for (const [id, text] of options) { const o = el('option', '', text); o.value = id; s.append(o); }
        s.value = String(pick[key] || ''); s.addEventListener('change', () => { pick = {...pick, [key]: s.value, ...(key === 'what' ? {much: '', cue: ''} : {}), ...(key === 'wrap' ? {cue: ''} : {})}; redraw(); });
        box.append(wrap);
    };
    choose('what', 'Take the', v.stuffs.map(s => [s, s]));
    choose('from', 'out of', [...named, ...bare]);
    if (v.can.stop) choose('much', 'as far as', [['', 'all it will give'], ['little', 'a little'], ['half', 'half'], ...v.stops[pick.what].map(([id, say]) => [id, `until ${say}`])]);
    if (v.can.skin) choose('skin', 'reaching', [['', 'all through'], ['skin', 'only the outside']]);
    choose('to', 'and put it into', tos);
    if (v.can.when || v.can.until) {
        choose('wrap', 'and do it', [['', 'now'], ...(v.can.when ? [['when', 'when something happens']] : []), ...(v.can.until ? [['until', 'over and over']] : [])]);
        const hours = [['h3', 'three hours'], ['h12', 'twelve hours']], looks = v.stops[pick.what].map(([id, say]) => [id, `it is ${say}`]);
        if (pick.wrap) { const cues = pick.wrap === 'when' ? [['dawn', 'at dawn'], ['dusk', 'at dusk'], ['touched', 'when it is touched'], ['comes', 'when somebody comes'], ...looks] : [...hours, ...looks]; if (!cues.some(([id]) => id === pick.cue)) pick = {...pick, cue: cues[0][0]}; choose('cue', pick.wrap === 'when' ? 'waiting for' : 'until', cues); }
    }
    const r = readBack(pick);
    if (r.text) box.append(el('p', 'village-said', r.text));
    if (r.cost) box.append(el('p', 'village-quiet', r.cost));
    for (const x of r.ok ? r.expect : r.why) box.append(el('p', 'village-quiet', x));
    r.offers.forEach((o, i) => box.append(button({id: `hands:offer:${i}`, label: o.why === 'put it down' ? 'Say it, and put down what is left' : 'Say it, and take less', cost: o.text, reason: ''}, off, press)));
    box.append(button({id: 'hands:cast', label: r.harm > 0 ? 'Say it all the same' : 'Say it', cost: r.harm > 0 ? 'this will hurt you' : '', reason: r.ok ? '' : 'Not like this.'}, off, press));
    return box;
}
