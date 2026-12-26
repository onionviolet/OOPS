// Light facts about every place a Village life can walk to, read from a throwaway
// fresh game: names, walks, people, work, and which step opens each place.
//   node prototypes/world-atlas/home-places.mjs > places.json
// home-data.mjs runs this once per game version and keeps the answer.
import {boot} from '../../scripts/headless/runner.mjs';
import {nativeHomeEntries, HOME_STARTS} from '../../src/home_content.js';
import {moneyText} from '../../src/reveal_chain.js';
import {locationMapMarks, locationMapDanger} from '../../src/ui/map_marks.js';
import {WATCH_SCHEDULE, MARKET_SCHEDULE, MEAL_SCHEDULE} from '../../src/absorb_c2/local_life.js';
import * as offers from '../../src/away_offers_content.js';
import * as reads from '../../src/away_offers_reads_content.js';
import * as clients from '../../src/lotm_client_visits.js';
import {english} from './home-words.mjs';

const say = (text, max = 64) => {
    const plain = String(text).replace(/\s+/g, ' ').trim();
    if (plain.length <= max) return plain;
    return plain.slice(0, plain.lastIndexOf(' ', max)).replace(/[,.;:]$/, '') + '…';
};
// "Old Hesk, the village elder" is a name and a role.
export function nameAndRole(shown) {
    const [name, ...rest] = String(shown).split(', ');
    return {name: name.replace(/^the /, 'The ').replace(/^./, c => c.toUpperCase()), role: rest.join(', ')};
}
// Every written choice that names the book idea it grew from, with where it happens.
export function choicesIn(...modules) {
    const rows = [], seen = new Set();
    (function walk(value, owner) {
        if (!value || typeof value !== 'object' || seen.has(value)) return;
        seen.add(value);
        const who = value.name && value.who ? value : owner;
        if (/^idea-\d{4}$/.test(value.idea || '')) rows.push(value.place
            ? {idea: value.idea, world: value.world, place: value.place, title: value.title, who: value.who || '', line: value.text || ''}
            : {idea: value.idea, world: 'book.lotm.tingen', place: '', title: '', who: owner?.name || '', line: typeof value.ask === 'string' ? value.ask : ''});
        for (const next of Object.values(value)) walk(next, who);
    })(modules.map(m => ({...m})), null);
    return rows;
}
// A step that opens a place: something said, something done, or a fight won.
export function openingSteps({locations, dialogues}, speaker, words) {
    const steps = new Map(), add = (id, step) => steps.set(id, [...(steps.get(id) || []), step]);
    const opened = rewards => (rewards?.locations || []).map(row => row.location).filter(Boolean);
    for (const [key, dialogue] of Object.entries(dialogues)) {
        const who = speaker(key);
        for (const line of Object.values(dialogue.textlines || {}))
            for (const id of opened(line.rewards)) add(id, {kind: 'talk', who, text: say(words(line.name))});
        for (const action of Object.values(dialogue.actions || {}))
            for (const id of opened(action.rewards)) add(id, {kind: 'do', who, text: say(words(action.starting_text))});
    }
    for (const [at, place] of Object.entries(locations)) {
        for (const id of [...opened(place.first_reward), ...opened(place.repeatable_reward)]) add(id, {kind: 'clear', at, times: 1});
        for (const row of place.rewards_with_clear_requirement || [])
            for (const id of opened(row)) add(id, {kind: 'clear', at, times: row.required_clear_count || 1});
        for (const action of Object.values(place.actions || {}))
            for (const id of opened(action.rewards)) add(id, {kind: 'do', at, text: say(action.starting_text)});
    }
    return steps;
}
// Enemy groups are written as names, lists or rows that hold them.
const names = group => typeof group === 'string' ? [group] : Array.isArray(group) ? group.flatMap(names)
    : group && typeof group === 'object' ? Object.values(group).flatMap(value => Array.isArray(value) || typeof value === 'string' ? names(value) : []) : [];
// Opened by a book or a story of their own, not by a reward on a place or a line of talk.
const EXTRA = {
    'Waypost Fort': [{kind: 'read', text: 'Waypost repair notes'}],
    'Waypost Fort yard': [{kind: 'read', text: 'Waypost repair notes'}],
    'Waypost Fort cellar': [{kind: 'do', at: 'Waypost Fort', text: 'Repair hatch'}],
};

async function read() {
    const game = await boot(null, {seed: 1});
    try {
        const {locations, dialogues, activities, NPCRegistry, enemy_templates, availabilities} = game.internals;
        const ids = new Map(Object.entries(locations).map(([key, value]) => [value, key]));
        const words = await english();
        const people = Object.values(NPCRegistry.getAll());
        const speaker = key => {
            const npc = people.find(p => p.name === key);
            return npc ? nameAndRole(npc.getName()).name : key;
        };
        const steps = openingSteps({locations, dialogues}, speaker, words);
        const homes = new Map(nativeHomeEntries().filter(([, row]) => !row.legacy).map(([id, row]) => [row.location, {
            tenure: row.tenure, price: row.price ? moneyText(row.price, 'base.frontier') : '', daily: row.period === 1440,
            starts: Object.values(HOME_STARTS).filter(start => start.home === id).map(start => start.label)}]));
        const queue = ['Village'], seen = new Set(queue), places = [];
        for (const id of queue) {
            const p = locations[id], parent = p.parent_location ? ids.get(p.parent_location) : '';
            const back = parent && p.parent_location.connected_locations.find(row => row.location === p)?.travel_time;
            const routes = [...(p.connected_locations || []).map(row => ({id: ids.get(row.location), minutes: row.travel_time ?? 60})),
                ...(parent ? [{id: parent, minutes: back ?? 60}] : [])].filter(row => row.id);
            const status = p.getAvailabilityComponent().getStatus();
            places.push({
                id, name: p.name || id, about: say(p.getDescription?.() || p.description || '', 170), saved: p.id || id,
                current: p === game.internals.current_location, open: status.is_unlocked && !status.is_locked && !status.is_finished,
                routes, parent,
                people: (p.npcs || []).map(key => ({id: key, ...nameAndRole(NPCRegistry.get(key).getName()),
                    trader: !!NPCRegistry.get(key).tags?.trader, met: availabilities.person[key]?.is_unlocked !== false})),
                work: Object.values(p.activities || {}).map(a => ({name: activities[a.activity_name]?.name || a.activity_name, type: activities[a.activity_name]?.type || ''})),
                craft: !!p.crafting, bed: !!p.housing, home: homes.get(p.name) || null,
                marks: locationMapMarks(p, {activities, trader: key => NPCRegistry.get(key)?.tags?.trader}).map(mark => mark.key),
                danger: locationMapDanger(p, enemy_templates),
                fights: [...new Set([...(p.enemies_list || []), ...(p.enemy_groups_list || []).flatMap(names)])].slice(0, 3),
                steps: steps.get(id) || EXTRA[id] || [],
            });
            for (const row of routes) if (!seen.has(row.id)) {seen.add(row.id); queue.push(row.id);}
        }
        const known = new Set(places.map(p => p.id));
        const others = Object.entries(locations).filter(([id]) => !known.has(id)).map(([id, p]) => [id, p.name || id]);
        return {schema: 'atlas-home-places/1', places, others,
            hours: [
                {place: 'Village', what: 'The watch takes volunteers', who: 'Harl', ...WATCH_SCHEDULE},
                {place: 'Village', what: 'Midday bread is on the table', who: 'The Pennick family', ...MEAL_SCHEDULE},
                {place: 'Village', what: 'Weekly market', who: 'Dunstan', ...MARKET_SCHEDULE},
            ],
            choices: choicesIn(offers, reads, clients)};
    } finally { game.close(); }
}
if (import.meta.main) {
    const write = process.stdout.write.bind(process.stdout), result = await read();
    write(JSON.stringify(result), () => process.exit(0));
}
