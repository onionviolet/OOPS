// A life owns one starter and lends the same copies again after each exhibition.
export const starters = {
    'Ferry Drift': ['Ferry Skiff','Ferry Skiff','Ferrywright','Ferrywright','Tide Runner','Current Rider',
        'Current Rider','Long Haul Barge','Long Haul Barge','Fogbank Sprite','Tide Gauge','Night Ferry'],
    'Tinker Swarm': ['Lamplighter','Lamplighter','Dock Urchin','Dock Urchin','Net Mender','Net Mender',
        'Beacon Keeper','Beacon Keeper','Cork Fleet','Harbor Choir','Chartmaker','Tide Clerk']
};
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const validName = name => typeof name === 'string' && /^[\p{L}\p{M}\p{N} ._’'-]{1,32}$/u.test(name) && name.trim();
const check = ok => { if (!ok) throw Error('Invalid Three Fronts visit.'); };
function outcome(fronts, might) {
    for (const pair of [fronts, might]) {
        check(Array.isArray(pair) && pair.length === 2 && pair.every(Number.isSafeInteger));
    }
    check(fronts.every(n => n >= 0) && fronts[0] + fronts[1] <= 3);
    const diff = fronts[0] - fronts[1] || might[0] - might[1];
    return diff > 0 ? 'win' : diff < 0 ? 'loss' : 'draw';
}

export function validateVisits(state) {
    if (state === undefined) return; // Pre-visit saves and characters who haven't chosen a deck.
    check(state?.schema === 1 && typeof state.deck === 'string' && Object.hasOwn(starters, state.deck) && Array.isArray(state.copies)
        && state.copies.length === 12 && Array.isArray(state.history));
    const ids = new Set();
    function unique(id) {
        check(typeof id === 'string' && uuid.test(id) && !ids.has(id));
        ids.add(id);
    }
    unique(state.owner);
    for (const id of state.copies) unique(id);
    for (const game of state.history) {
        unique(game.id);
        check(validName(game.name) && game.result === outcome(game.fronts, game.might));
    }
    if (state.pending !== null) {
        unique(state.pending.id);
        check(validName(state.pending.name));
    }
}

export function depart(state, deck, name) {
    if (state?.pending) throw Error('Return or cancel your current visit first.');
    if (!validName(name)) throw Error('Use a visitor name of 1 to 32 letters or numbers. Spaces and simple punctuation are fine.');
    const next = {...(state ?? {schema:1, deck, owner:crypto.randomUUID(),
        copies:Array.from({length:12}, () => crypto.randomUUID()), history:[]}),
        pending:{id:crypto.randomUUID(), name}};
    validateVisits(next);
    return next;
}

export function ticket(state, header = 'fronts-visit 1') {
    const {owner, pending, copies, deck} = state;
    return [header, pending.id, owner, pending.name,
        ...copies.map((id, i) => id + ' ' + starters[deck][i])].join('\n');
}

export function receive(state, text) {
    if (!state?.pending) throw Error('No visit is waiting for a result.');
    const rows = text.replaceAll('\r\n','\n').trimEnd().split('\n');
    if (rows.length !== 20 || rows.slice(0,16).join('\n') !== ticket(state,'fronts-result 1') || rows[16] !== 'Slow Tide') {
        throw Error('Paste the complete result for this visit. Your deck is still here.');
    }
    function pair(line) {
        if (!/^-?\d+ -?\d+$/.test(line)) throw Error('Check the scores in the result.');
        return line.split(' ').map(Number);
    }
    const game = {...state.pending, result:rows[17], fronts:pair(rows[18]), might:pair(rows[19])};
    check(game.result === outcome(game.fronts,game.might));
    return {...state, pending:null, history:[...state.history,game]};
}
