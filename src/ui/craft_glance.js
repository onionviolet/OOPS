// Crafting glance (proposal CF1): the facts a player weighs before pressing Craft, as data.
// Pure function over the crafting detail model: needs, time, cost, result, chance and the one blocked reason.
// Every optional field falls back to an honest word, never an invented number (MR4, UR63): a surface
// that does not pass `time` says "not stated", an ungraded result says so, an unassessed chance says so.
// Marks pair a glyph with a word (UR37); the renderer draws them, this file only decides what is said.

export const GLANCE_MARKS = {ok: '✓', blocked: '✕', info: '·'};

/** Chance words for a success percentage. Per-world dial candidates; these are the default bands. */
// A recipe that makes several pays its average, so 30% of three boards is most of a board every try, not three boards now and then.
const yieldWords = (count, chance) => chance >= 100 ? '' : Number.isFinite(chance) ? ` at best, about ${Math.round(count * chance / 10) / 10} a try on average` : ' (partial results possible)';
export const CHANCE_BANDS = [[90, 'reliable'], [60, 'likely'], [30, 'uncertain'], [10, 'unlikely'], [0, 'very unlikely']];
export function chanceWord(percent) {
    if (!Number.isFinite(percent)) return 'unassessed';
    return CHANCE_BANDS.find(([floor]) => percent >= floor)[1];
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Chips for the inputs: have/need per attempt, ok or blocked. Known stock uses the unblocked count. */
export function needChips(requirements = []) {
    return requirements.map(req => {
        const have = req.stockKnown ? req.usable : req.have;
        const short = Math.max(0, req.need - have);
        const state = short || req.held_back || req.heat_reason ? 'blocked' : 'ok';
        const note = short ? `short ${short}` : req.held_back ? 'reserved' : req.heat_reason ? 'wrong heat' : 'enough';
        if(!req.unknown && Number.isFinite(req.stock) && req.stock>req.have && state==='ok')
            return {state,text:`${req.label} ×${req.need}`,note:`${req.stock} in pack`};
        return {state, text: `${req.label} ${have}/${req.need}`, note};
    });
}

/**
 * @param {Object} model the crafting detail model (title, requirements, output, chance, station, available,
 *   blocked_reason, attempts, optional time, spendsOnFailure, quality {range:[low, high], note})
 * @returns {{status: {state, text}, rows: Array<{key, label, value, state?, chips?}>}}
 */
export function craftGlance(model) {
    const reqs = model.requirements || [];
    const chips = needChips(reqs);
    const out = model.output || {};
    const attempts = Number.isFinite(model.attempts) ? model.attempts : null;
    const status = model.available
        ? {state: 'ok', text: attempts == null ? 'Ready to craft' : `Ready: ${plural(attempts, 'attempt')} possible now`}
        : {state: 'blocked', text: model.blocked_reason || "Can't craft right now."};
    const totals = new Map();
    for (const r of reqs) totals.set(r.label, (totals.get(r.label) || 0) + r.need);
    const spend = totals.size ? [...totals].map(([label, n]) => `${n} ${label}`).join(', ') : '';
    const cost = model.spendsOnFailure ? 'Inputs spent even on failure.' : (model.cost || (spend ? `Spends ${spend} per attempt` : 'Nothing'));
    const q = model.quality?.range;
    // PS144: how many of the output you already hold, so making more is a choice made with the stock in view.
    const result = `${out.name} ×${out.count}${out.scaled ? yieldWords(out.count, model.chance) : ''}${Number.isFinite(out.owned) ? ` · you have ${out.owned}` : ''}`;
    const quality = q
        ? `Quality ${q[0]}–${q[1]}${model.quality.note ? ` · ${model.quality.note}` : ''}`
        : 'Not graded: it works or it does not';
    const chance = Number.isFinite(model.chance)
        ? `${model.chance}% · ${chanceWord(model.chance)}`
        : 'Unassessed';
    return {status, rows: [
        {key: 'needs', label: 'Materials', value: chips.map(c => `${c.text} (${c.note})`).join('; ') || model.needs || 'Nothing', chips, state: chips.some(c => c.state === 'blocked') ? 'blocked' : 'ok'},
        {key: 'time', label: 'Time', value: model.time || 'Not stated'},
        {key: 'cost', label: 'Cost', value: cost},
        ...(model.practice ? [{key:'practice',label:'XP',value:model.practice}] : []),
        {key: 'result', label: out.uncertain ? 'Possible result' : 'Makes', value: result},
        ...(q || model.qualityUnassessed ? [{key: 'quality', label: 'Quality', value: q ? quality : 'Unassessed'}] : []),
        {key: 'chance', label: model.chance_label || 'Success', value: chance,
            number: Number.isFinite(model.chance) ? `${model.chance}%` : chance, word: Number.isFinite(model.chance) ? chanceWord(model.chance) : ''},
        {key: 'station', label: 'At', value: model.station || 'Not stated'},
    ]};
}

/** One-line text form of the glance for logs, tooltips and tests (UR37). */
export function glanceText(glance) {
    return [`${GLANCE_MARKS[glance.status.state]} ${glance.status.text}`, ...glance.rows.map(r => `${r.label}: ${r.value}`)].join('\n');
}

// DU1: "why this number" for a craft's success chance, in parts the player can move: the recipe's floor and ceiling over
// its skill range, where your skill level puts you (a station above tier 1 counts as extra levels), then what worn
// charms and the work ledger add. Mirrors Recipe.get_success_chance; the total is the number the glance shows.
export function craftChanceParts({floor, ceiling, range, level, tier = 1, skill, total}) {
    if (![floor, ceiling, level, total].every(Number.isFinite) || !Array.isArray(range)) return [];
    const [lo, hi] = range, span = hi - lo + 1, pct = x => `${Math.round(x * 100)}%`;
    const at = Math.min(Math.max(level, 0), hi) - lo + 1;
    const fromSkill = floor * (ceiling / floor) ** Math.min(1, (at + (tier - 1)) / span);
    const rest = total - Math.round(fromSkill * 100), name = skill || 'level';
    // A skill the character has not discovered stays unnamed: the lines say "level" instead.
    return [
        `This recipe: ${pct(floor)} at ${name} ${lo}, rising to ${pct(ceiling)} by ${name} ${hi}.`,
        `Your ${name} ${level}${tier > 1 ? `, plus ${tier - 1} for the tier ${tier} station` : ''}: ${pct(fromSkill)}.`,
        ...(rest ? [`Worn charms and the work ledger: ${rest > 0 ? '+' : ''}${rest}%.`] : []),
        `Now: ${total}%.`,
    ];
}
