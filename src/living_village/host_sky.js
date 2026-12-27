// One weather. The top bar's rain and cold come from the game's own calendar (weather_calendar.js, weather.js), and the land under
// the Village (land.js) is given exactly that sky, look by look. What rain does to a millrace or a standing field stays the land's.
import {rainCycle} from '../weather_calendar.js';
import {DAY} from './vocabulary.js';
import {HOLDER, LAND, createLandPack, landPort} from './land.js';
import {KINDS_OF_SKY, LOOKS} from './land_sky.js';
import {landDue, villageLand} from './land_village.js';

const SEASON = [-20, -5, 0, -8], OF_DAY = [0, -1, 0, -2, 3, 6, 1, -2, 0, -5, -1], NIGHT = -8, NOON = 3;   // weather.js, the Village's own readings
const mod = (n, m) => (n % m + m) % m;
/** Where the Village's own days sit on the life's calendar: constant for a life, kept in the land's record. */
export const calendarOf = (t, engineDay) => ({off: t.day_count - engineDay, year: mod((t.month - 1) * 30 + t.day - 1 - engineDay, 360)});
export const sameCalendar = (a, b) => a?.off === b?.off && a?.year === b?.year;
/** The sky at one of the land's looks. */
export function skyAt(cal, clock) {
    const day = Math.floor(clock / DAY), count = day + cal.off, minute = clock % DAY, base = 20 + SEASON[Math.floor(mod(cal.year + day, 360) / 90)] + OF_DAY[mod(count, 11)] + rainCycle[mod(count, 13)];
    const temperature = base + (minute <= LOOKS[0] ? NIGHT : minute <= 840 ? NIGHT + (NOON - NIGHT) * (minute - 300) / 540 : NOON + (NIGHT - NOON) * (minute - 840) / 900);
    if (rainCycle[mod(count, 13)] < 0) return temperature > 0 ? 'rain' : 'snow';
    if (base + NOON <= 0) return 'frost';
    // The bar says nothing of wind, so a dry day may blow: once in two turns of the rain.
    return mod(count, 26) === 13 ? 'gale' : 'still';
}
const after = clock => { const later = LOOKS.find(t => t > clock % DAY); return later === undefined ? (Math.floor(clock / DAY) + 1) * DAY + LOOKS[0] : Math.floor(clock / DAY) * DAY + later; };
/** The land's own pack, under the calendar's sky. The look before a change is told what is coming, as its own spells would tell it. */
function underOneSky(pack) {
    const [law] = pack.laws;
    return {...pack, laws: [{...law, decide(view, id) {
        const cal = view.state(id).cal; if (!cal) return law.decide(view, id);
        const kind = skyAt(cal, view.clock), next = skyAt(cal, after(view.clock)), wet = next === 'snow' ? 'rain' : next, rows = Object.entries(KINDS_OF_SKY.mild).filter(([k]) => k !== kind), turns = next !== kind && rows.some(([k]) => k === wet);
        const seen = Object.create(view, {
            state: {value: who => { const s = view.state(who); return who === id ? {...s, spell: {kind, left: turns ? 1 : 9}, after: null} : s; }},
            draw: {value: parts => parts[0] !== 'spell' ? view.draw(parts) : parts[2] === 'kind' ? rows.slice(0, rows.findIndex(([k]) => k === wet)).reduce((n, [, w]) => n + w, 0) : 0}});
        return law.decide(seen, id);
    }}]};
}
/** The one line for host.js's list. */
export const landLine = {id: LAND, make: () => underOneSky(createLandPack()), due: landDue,
    holders(seed, holders, clock) { const land = villageLand(seed); land.state[LAND] = {...land.state[LAND], next: after(clock)}; return [land]; }};
export const LANDED = landPort();
export const landState = world => world.holders[HOLDER]?.state[LAND] ?? null;
/** Ops that give the land the life's calendar, when it has not got it yet. */
export const skyOps = (world, cal) => { const s = landState(world); return s && cal && !sameCalendar(s.cal, cal) ? [{op: 'state', holder: HOLDER, pack: LAND, value: {...s, cal}}] : []; };
