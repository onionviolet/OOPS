// What a place is, how far it is, and what one save says about a life. Pure: no
// page, no network, nothing kept. The page, the server and the tests share it.
// A one-off fight beside a place is something to do there, not a place of its own.
// It folds into the box it belongs to. Returns {fight: place}.
export function foldedFights(places) {
    const beside = new Map(places.map(p => [p.id, new Set()]));
    for (const p of places) for (const r of p.routes) if (beside.has(r.id)) { beside.get(p.id).add(r.id); beside.get(r.id).add(p.id); }
    return new Map(places.filter(p => p.danger?.challenge && beside.get(p.id).size === 1).map(p => [p.id, [...beside.get(p.id)][0]]));
}
export const placeOf = (places, name) => places.find(p => p.id === name) || places.find(p => p.name === name) || null;

// The game stores one number per place: 1 open, 2 finished, 4 shut for good.
const isOpen = flag => (flag & 1) === 1 && (flag & 6) === 0;

export function readLife(save, places) {
    const flags = save.availabilities?.location || {}, at = save['current location'], time = save['current time'] || {};
    const flagOf = p => flags[p.id] ?? flags[p.name];
    const open = new Set(places.filter(p => flagOf(p) == null ? p.open : isOpen(flagOf(p))).map(p => p.id));
    const here = placeOf(places, at);
    if (here) open.add(here.id);
    const facts = save.expansion?.actors?.player?.facts || {}, left = facts['original_frontier.travel.remaining'];
    return {
        name: save.character?.name || 'You', at, here: here?.id || null, open,
        day: time.day_count, hour: time.hour, minute: time.minute,
        calendar: Number.isInteger(time.year) ? (((time.year * 12 + time.month - 1) * 30 + time.day - 1) * 24 + time.hour) * 60 + time.minute : null,
        journey: left > 0 ? {to: facts['original_frontier.travel.to'], minutes: Math.ceil(left)} : null,
    };
}
export const freshLife = places => ({open: new Set(places.filter(p => p.open).map(p => p.id))});

// Shortest walks from one place, by the game's own minutes. `open` limits it to
// places that life may enter; without it the whole map counts.
export function walksFrom(places, from, open = null) {
    const byId = new Map(places.map(p => [p.id, p])), best = new Map([[from, {minutes: 0, by: null}]]), queue = [from];
    while (queue.length) {
        queue.sort((a, b) => best.get(a).minutes - best.get(b).minutes);
        const id = queue.shift();
        for (const {id: to, minutes} of byId.get(id)?.routes || []) {
            if (!byId.has(to) || open && !open.has(to)) continue;
            const total = best.get(id).minutes + minutes;
            if (best.has(to) && best.get(to).minutes <= total) continue;
            best.set(to, {minutes: total, by: id});
            if (!queue.includes(to)) queue.push(to);
        }
    }
    return best;
}
export function wayTo(walks, to) {
    if (!walks.has(to)) return [];
    const way = [to];
    while (walks.get(way[0]).by) way.unshift(walks.get(way[0]).by);
    return way;
}
export function minutesText(minutes) {
    if (!minutes) return 'no time';
    if (minutes < 60) return minutes + ' min';
    return Math.floor(minutes / 60) + ' h' + (minutes % 60 ? ' ' + minutes % 60 + ' min' : '');
}
export const clockText = minutes => String(Math.floor(minutes / 60) % 24).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const listText = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const nameIn = (places, id) => placeOf(places, id)?.name || id;
const inText = name => name === 'Village' ? 'the Village' : name;

// 1. Where is it, and how do I get there?
export function whereText(place, {places, life, start}) {
    const from = life?.here || (life ? null : start);
    if (place.id === from) return life ? 'You are here.' : 'Every ordinary life begins here.';
    const origin = from || start, live = life?.here ? walksFrom(places, origin, life.open) : null;
    const walks = live?.has(place.id) ? live : walksFrom(places, origin);
    if (!walks.has(place.id)) return 'You can’t walk there from ' + inText(nameIn(places, origin)) + '.';
    const between = wayTo(walks, place.id).slice(1, -1).map(id => nameIn(places, id)), minutes = walks.get(place.id).minutes;
    const via = !between.length ? '' : between.length < 4 ? ', by ' + listText(between) : ', by ' + between[0] + ' and ' + (between.length - 1) + ' more places';
    const far = minutes ? minutesText(minutes) + ' from ' : 'Right beside ';
    return far + (life?.here ? 'you' : inText(nameIn(places, origin))) + via + (life?.here && !live.has(place.id) ? ', once it opens' : '') + '.';
}

// 2. What unlocks it?
export function stepText(step, places) {
    if (step.kind === 'talk') return 'Say to ' + step.who + ': “' + step.text + '”';
    if (step.kind === 'read') return 'Read the ' + step.text + '.';
    if (step.kind === 'clear') {
        const at = nameIn(places, step.at).replace(/!$/, '');
        if (/^Fight /.test(at)) return 'Win “' + at + '”.';
        return 'Clear ' + at + (step.times > 1 ? ' ' + step.times + ' times' : '') + '.';
    }
    return (step.who ? 'With ' + step.who : 'At ' + inText(nameIn(places, step.at))) + ': “' + step.text + '”';
}
export function opensText(place, {places, life, start}) {
    const open = (life || freshLife(places)).open;
    if (life?.here && walksFrom(places, life.here, open).has(place.id)) return 'Open to you now.';
    if (!life && place.id === start) return 'Open from the start.';
    if (open.has(place.id)) {
        const live = walksFrom(places, life?.here || start, open);
        if (live.has(place.id)) return 'Open from the start.';
        const gate = wayTo(walksFrom(places, life?.here || start), place.id).findLast(id => !open.has(id));
        return gate ? 'Open as soon as you can reach ' + inText(nameIn(places, gate)) + '.' : 'Open, but no walk leads there yet.';
    }
    if (place.home) {
        const ways = [place.home.price && (place.home.daily ? 'rent it for ' + place.home.price + ' a day' : 'buy it for ' + place.home.price),
            place.home.starts.length && 'start a life as “' + place.home.starts[0] + '”'].filter(Boolean);
        if (!ways.length) ways.push('build it at Wild willow stand');
        return ways.join(', or ').replace(/^./, c => c.toUpperCase()) + '.';
    }
    if (!place.steps.length) return 'Closed at first. The game doesn’t say what opens it.';
    return stepText(place.steps[0], places);
}

// 3. What is it for?
export function purposeText(place, places) {
    const wins = places.filter(p => p.steps.some(step => step.kind === 'clear' && step.at === place.id)).map(p => p.name);
    if (place.danger) {
        const foe = place.fights.length ? 'Fight ' + listText(place.fights.map(name => name.toLowerCase())) : 'Fighting';
        return foe + '.' + (wins.length ? ' Winning opens ' + listText(wins.slice(0, 2)) + '.' : '');
    }
    const named = type => [...new Set(place.work.filter(w => w.type === type).map(w => w.name.replaceAll('_', ' ')))];
    const [jobs, training, gathering] = ['JOB', 'TRAINING', 'GATHERING'].map(named);
    const trader = place.people.find(p => p.trader);
    if (place.home) return place.home.tenure === 'rented' ? 'A bed you pay for by the day.' : place.home.tenure === 'shared' ? 'A room in a shared home.' : 'A home of your own.';
    const kinds = [jobs.length && ['work', jobs], trader && ['trade', []], training.length && ['train', training],
        gathering.length && ['gather', gathering], place.craft && ['craft', []], place.bed && ['sleep', []]].filter(Boolean);
    if (kinds.length > 3) return listText(kinds.map(([verb]) => verb)).replace(/^./, c => c.toUpperCase()) + '. Most of early life happens here.';
    if (kinds.length) return kinds.map(([verb, what]) => (verb + (what.length ? ': ' + listText(what.slice(0, 3)) + (what.length > 3 ? ' and more' : '') : '')).replace(/^./, c => c.toUpperCase())).join('. ') + '.';
    if (place.people.length) return 'Meet ' + listText(place.people.slice(0, 2).map(p => p.name)) + '.';
    const fights = foldedFights(places), onward = place.routes.filter(r => r.id !== 'Village' && !fights.has(r.id)).map(r => nameIn(places, r.id));
    return onward.length ? 'A way through to ' + listText(onward.slice(0, 2)) + '.' : 'A place to look around. Nothing to do here yet.';
}

export function hoursAt(place, hours, life) {
    return hours.filter(row => row.place === place.id).map(row => {
        const weekly = row.period > 1440, now = life?.calendar == null ? null : life.calendar % row.period;
        return {what: row.what, who: row.who, when: (weekly ? 'One day in seven, ' : '') + clockText(row.opens % 1440) + ' to ' + clockText(row.closes % 1440),
            now: now != null && now >= row.opens && now < row.closes};
    });
}
// Shut places next door to somewhere this life can already stand.
export function nextToOpen(places, life) {
    if (!life?.here) return [];
    const walks = walksFrom(places, life.here, life.open);
    return places.filter(p => !life.open.has(p.id) && !p.home && p.steps.length).map(p => {
        const doors = [...walks].filter(([id]) => places.find(q => q.id === id).routes.some(r => r.id === p.id)).map(([, w]) => w.minutes);
        // A step can be taken only where that life can already go.
        const step = p.steps.find(s => !s.at || walks.has(s.at));
        return doors.length && step ? {place: p, minutes: Math.min(...doors), step} : null;
    }).filter(Boolean).sort((a, b) => a.minutes - b.minutes);
}
// The throwaway game for a choice. One idea has one prepared start, the first choice listed for it, so a second
// choice of the same idea names the one that really opens. `at` says which place on the map it was opened from.
export function playFor(choice, choices, places) {
    const opens = choices.find(c => c.idea === choice.idea) || choice, where = placeOf(places, opens.place)?.name;
    return {own: opens === choice, href: '/idea-play?idea=' + encodeURIComponent(choice.idea) + (choice.place ? '&at=' + encodeURIComponent(choice.place) : ''),
        text: opens === choice ? 'Play it in a throwaway game' : 'Play ' + (where ? 'the ' + where + ' version, ' : '') + '“' + opens.title + '”'};
}
// The reread volume a choice grew from. "Book 1" of a world never stands in for book 3.
export function readingFor(choice, worlds) {
    const volume = title => /(\d+)\s*$/.exec(title || '')?.[1] || '', trails = worlds.find(w => w.id === choice.fromWorld)?.trails || [];
    return trails.find(t => volume(t.title) === volume(choice.from) && (volume(t.title) || trails.length === 1)) || null;
}
// Names first, then words inside names, then anything around them.
export function searchRows(rows, text, limit = 8) {
    const fold = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('’', "'").toLowerCase();
    const q = fold(text).trim();
    if (!q) return [];
    return rows.map(row => {
        const label = fold(row.label), around = fold(row.label + ' ' + (row.note || '') + ' ' + (row.more || ''));
        const words = q.split(/\s+/);
        const rank = label === q ? 0 : label.startsWith(q) ? 1 : label.includes(' ' + q) ? 2 : words.every(w => label.includes(w)) ? 3 : words.every(w => around.includes(w)) ? 4 : 9;
        return {row, rank};
    }).filter(hit => hit.rank < 9).sort((a, b) => a.rank - b.rank || (a.row.weight ?? 5) - (b.row.weight ?? 5) || a.row.label.length - b.row.label.length)
        .slice(0, limit).map(({row: {kind, label, note, href}}) => ({kind, label, note, href}));
}
