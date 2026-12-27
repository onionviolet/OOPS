// How a Village stands when a life first meets it. One thing is really wrong somewhere, drawn by the life's own seed, and the
// neighbours have already had a day to do something about it, so the first minute finds them in the middle of it. Data and one
// starting errand only: what comes of either is the people's own doing.
import {DAY} from './vocabulary.js';
import {topics} from './word.js';

/** Overlays for createScene. Each is one or two circumstances the lane would talk about. */
export const OPENINGS = Object.freeze([
    {houses: {dunstan: {goods: {flour: 5, bread: 1}}}},
    {houses: {dunstan: {goods: {flour: 5, bread: 3}}, wend: {goods: {bread: 0, coin: 14, wood: 0, stool: 0}}}},
    {tools: {wheel: {sound: 23}}, houses: {dunstan: {goods: {flour: 20}}}},
    {houses: {wend: {goods: {bread: 0, coin: 14, wood: 0, stool: 0}}}, hurt: ['harl']},
]);
export const openingFor = (seed, again = 0) => OPENINGS[(seed + again) % OPENINGS.length];
/** Whether somebody up and about in the Village has a thing to tell a stranger. An opening nobody would mention is passed over. */
export const worthAsking = T => ['hesk', 'dunstan', 'wend'].some(x => !T.mind(x).go && ['lane', 'shop', 'workshop'].includes(T.placeOf(x)) && topics(T, T.mind(x), T.mind('player')).length > 0);

/** The minute a new life opens its eyes. Hesk waits at the well for the newcomer who was carried in; he has nothing better to do
 *  until noon. Wend has not left the workshop yet, and makes up his own mind this minute what the morning is for. */
export function firstMorning(T) {
    const hesk = T.write('hesk'), wend = T.write('wend');
    T.step('hesk', 'lane'); hesk.go = null; hesk.plan = null;
    hesk.busy = {end: Math.floor(T.clock / DAY) * DAY + 705, meet: 1};
    T.wake('hesk', Math.max(T.clock + 1, hesk.busy.end));
    T.step('wend', 'workshop'); wend.go = null; wend.busy = null; wend.plan = null;
    T.wake('wend', T.clock + 1);
}
/** Somebody calls him in from wherever he is. The newcomer is never left with nobody to ask. */
export function callIn(T, who) {
    const m = T.write(who);
    T.step(who, 'lane'); m.go = null; m.plan = null; m.busy = {end: T.clock + 60, meet: 1};
    T.wake(who, m.busy.end);
}
