// One job at the bench at a time. Materials stay in the pack until a piece is finished, so stopping, or a full stop such as
// a fight, can never cost material for a piece that isn't done. Making the piece itself is the game's ordinary craft.
import {registerDomain} from './domain_registry.js';
import {formatDuration} from './number_format.js';
import {realTime} from './ui/gather_line.js';

let job = null, begun = null, ports = null, finishing = false; // begun: the hours in a piece you put down, kept for when you pick it up
export function configureMaking(operations) { ports = operations; }
const samePiece = (a, b) => !!a && ['category', 'recipe_id', 'name', 'each'].every(k => a[k] === b[k]);
const pieces = n => `${n} ${n === 1 ? 'piece' : 'pieces'}`;

/** `next` is {category, subcategory, recipe_id, name, keys, total, each}: `keys` are the chosen materials or parts. */
function begin(next) {
    const kept = samePiece(begun, next) ? begun.left : next.each;
    job = {...next, done: 0, left: kept, place: ports.place()}; begun = null;
    ports.log(`You ${kept < next.each ? 'go on' : 'start'} making ${next.name}${next.total > 1 ? ` ×${next.total}` : ''}. ${kept < next.each ? `The one you began needs ${formatDuration(Math.ceil(kept))} more.` : `${next.total > 1 ? 'Each' : 'It'} takes ${formatDuration(next.each)}.`}`);
    show(); ports.refresh();
}
function stop() {
    if (!job) return;
    const {name, done, total, each, left} = job;
    if (left < each) begun = {category: job.category, recipe_id: job.recipe_id, name, each, left};
    job = null;
    ports.log(`You stop making ${name}. ${done ? `You finished ${pieces(done)} of ${total}.` : ''} ${left < each ? 'The one you began can wait for you, and its' : 'The rest of your'} materials are still in your pack.`.replace(/ {2,}/g, ' '));
    show(); ports.refresh();
}
function tick(minutes) {
    if (!job || finishing || !(minutes > 0) || !ports?.writable()) return;
    if (ports.place() !== job.place) return stop();
    if (ports.interrupted()) return;
    let time = minutes;
    while (job && time >= job.left) {
        time -= job.left;
        const now = job;
        // Counted before it is made: a craft saves the game, and a piece must not be made again from that save.
        job = {...job, done: job.done + 1, left: job.each};
        if (job.done >= job.total) job = null;
        finishing = true;
        let made = false;
        try { made = ports.finish(now); } finally { finishing = false; }
        if (!made) { // Refused, or its material is gone: the hours stay in it, so the next press only has to finish it.
            job = null; begun = {category: now.category, recipe_id: now.recipe_id, name: now.name, each: now.each, left: Math.min(1, now.each / 2)};
            ports.log(`You couldn't finish ${now.name}. Nothing was used, and the work you put in is kept.`);
        }
    }
    if (job) job = {...job, left: job.left - time};
    show();
}
const occupation = () => job && !finishing ? `Finish or stop making ${job.name} before starting another activity.` : '';
const label = () => job ? `Making ${job.name}${job.total > 1 ? ` ${job.done + 1} of ${job.total}` : ''}, ${formatDuration(Math.ceil(job.left))} left` : null;

// The strip in index.html heads both the Actions page and the crafting page, so Stop is in reach from each.
function stopAndGoOn() {
    stop();
    // The button is gone now. Keys go on from the recipe if its page is open, else from the list of actions.
    const actions = document.getElementById('location_actions_div');
    const next = [document.querySelector('#crafting_detail [data-craft-commit]'), document.querySelector('.selected_material'), actions?.querySelector('button, [tabindex="0"]'), actions]
        .find(n => n && (n.offsetParent || n === actions));
    if (next === actions && actions) actions.tabIndex = -1;
    next?.focus({preventScroll: true});
}
function show() {
    const strip = typeof document === 'undefined' ? null : document.getElementById('making_in_actions'), words = strip?.querySelector('p'), end = strip?.querySelector('button');
    if (!words || !end) return;
    end.onclick = stopAndGoOn;
    if (strip.hidden !== !job) strip.hidden = !job;
    const text = job ? `${label()} (about ${realTime(Math.ceil(job.left))} real)` : '';
    if (words.textContent !== text) words.textContent = text;
}

const whole = n => Number.isInteger(n) && n > 0;
const sound = j => !!j && ['category', 'subcategory', 'recipe_id', 'name'].every(k => typeof j[k] === 'string' && j[k]) && Array.isArray(j.keys) && j.keys.every(k => typeof k === 'string')
    && whole(j.total) && whole(j.each) && Number.isInteger(j.done) && j.done >= 0 && j.done < j.total && Number.isFinite(j.left) && j.left > 0 && j.left <= j.each;
const started = b => !!b && ['category', 'recipe_id', 'name'].every(k => typeof b[k] === 'string') && whole(b.each) && b.left > 0 && b.left < b.each;
registerDomain({id: 'making', deps: [], initialState: () => null,
    save: () => job || begun ? structuredClone({job, begun}) : undefined,
    // A save from before this has no job, and one that can't be read is dropped: only bench time is lost, never material.
    load: slice => { job = sound(slice?.job) ? structuredClone(slice.job) : null; begun = started(slice?.begun) ? structuredClone(slice.begun) : null; show(); },
    tick, commands: {begin, stop}, refresh: show,
    projection: view => view === 'occupation' ? occupation() : view === 'label' ? label() : job && structuredClone(job)});
