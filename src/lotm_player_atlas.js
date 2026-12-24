import {LOTM_SLEEP_MINUTES} from './book_world_lotm_ids.js';
import {formatDuration} from './number_format.js';
// The player Atlas reads this life's observations and completed travel only.
// An offer, reader alternative or another actor's movement cannot teach a route.
const PLACE = 'book.lotm.cast.place.known.';
/** The Sleep button's words, with how much sleep would fill Rest as the Rest bar counts it. */
export function sleepLabel(label, meters) {
    const needed = meters?.find(m => m.id === 'lotm.rest')?.sleepMinutes;
    if (!needed) return label;
    return `${label}, ${needed <= LOTM_SLEEP_MINUTES ? 'enough to fill Rest' : `Rest needs ${formatDuration(needed)} of sleep`}`;
}

export const FLAT_SLEEP = 'book.lotm.flat.sleep';
export const FLAT_WAKE = 'book.lotm.flat.wake';

export function knownAddresses({here, initial = [], knowledge = {}, completed = {}, walk, journeys = []}) {
    const known = new Set([here, ...initial]);
    for (const key of Object.keys(knowledge)) if (key.startsWith(PLACE)) known.add(key.slice(PLACE.length));
    for (const [id, count] of Object.entries(completed)) {
        if (!(count > 0) || !id.startsWith('book.lotm.cast_walk_')) continue;
        const route = walk(id);
        if (route) { known.add(route.from); known.add(route.to); }
    }
    for (const {journey} of journeys) if (knowledge[journey.receiptKey]?.stage === 'seen') {
        known.add(journey.from);
        known.add(journey.to);
    }
    return known;
}

export function fieldNotes(records, knowledge) {
    const notes = records.filter(row => row.text && Number.isFinite(row.at));
    for (const id of ['book.lotm.bakery_customer.observed', 'book.lotm.arrived', 'body.care.' + FLAT_SLEEP, 'body.care.' + FLAT_WAKE,
        'book.lotm.be.spell.cogitation.last']) {
        const row = knowledge[id];
        if (row?.value && Number.isFinite(row.at)) notes.push({id, text:row.value, at:row.at});
    }
    return notes.sort((a,b) => a.at - b.at).slice(-3).reverse();
}

// Only compare the two offers when the observer was actually offered both.
// The circus closes at the boundary, so a job finishing at close is too late.
export function tentWorkWindow(offers, minutesLeft, {referral, inquire}, workMinutes) {
    const intro = offers.find(a => a.id === referral && a.eligible);
    const ordinary = offers.find(a => a.id === inquire && a.eligible);
    if (!intro || !ordinary) return null;
    const saving = ordinary.duration - intro.duration;
    if (saving <= 0) return null;
    const fits = duration => duration + workMinutes < minutesLeft;
    return {saving, minutesLeft, workMinutes, introduced:fits(intro.duration), ordinary:fits(ordinary.duration)};
}
