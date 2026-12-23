// What a locked structured action says when the engine could only refuse with its fallback (OPN4, UR73).
// The engine reads a command's own top-level `reason`; the reasons authored on leaves inside all() never
// surface, and a command's definition is pinned by content hash (saved lives, school extension), so a
// reason cannot be added to the definition without breaking saves. This table is display only, keyed by
// command id, in each world's voice: what is missing in the character's terms, effect first (PRS4).
import {evaluateRule} from './rules.js';
import {UNMET_REASON} from './player_reasons.js';

// Like locked reasons, these depend on choices made after the opening was pinned.
export function structuredDescription(row, known, house, location) {
    if (row.id === 'book.worm.lead.start') {
        const opening = known['book.worm.lead.dispersed']
            ? row.description.replace('and insects cover the room', 'and the insects are outside') : row.description;
        return location === row.locationId ? opening : opening.replace(' The door is in front of you.', '');
    }
    if (known['book.worm.lead.dispersed']) {
        if (row.id === 'book.worm.lead.leave') return 'Step into the corridor. The insects are outside.';
        if (row.id === 'book.worm.lead.return') return 'Go back into the washroom. The insects are outside.';
    }
    if (row.id === 'book.ri.keeper.lotus_route.walk_home' &&
        (house?.lotus?.progress || !house?.lotus?.springs.every(s => s.spent))) {
        return 'Follow the outer path back to the Gu house.';
    }
    return row.description || '';
}

export const STRUCTURED_ACTION_REASONS = Object.freeze({
    // Harry Potter, school life: a posted timetable and a loaned wand.
    'book.hp.school.lesson_plants': 'The posted lesson is closed, or there is not enough time left to complete it.',
    'book.hp.school.practice_levitation': 'Learn this method in a lesson first, and hold a practice wand.',
    'book.hp.school.practice_repair_glass': 'Learn this method in a lesson first, and hold a practice wand.',
    'book.hp.school.return_wand': 'You have not borrowed a practice wand.',
    // Reverend Insanity, academy: one Gu to refine, a reserve to spend, petals that spoil.
    'book.ri.academy.learn': 'Refine the Moonlight Gu with Lin first.',
    'book.ri.academy.recover': 'Your primeval reserve is already full.',
    'book.ri.academy.prepare_4': 'Refine the Moonlight Gu first, while the petals are fresh.',
    'book.ri.academy.prepare_8': 'Refine the Moonlight Gu first, while the petals are fresh.',
    'book.ri.academy.prepare_12': 'Refine the Moonlight Gu first, while the petals are fresh.',
    // Shadow Slave, apprentice: study the keepsake, fit each piece once, bind the pair, then practice it.
    'book.ss.apprentice.fit_coat': 'Study your keepsake until you know its pattern. Each piece takes the fitting once.',
    'book.ss.apprentice.fit_gloves': 'Study your keepsake until you know its pattern. Each piece takes the fitting once.',
    'book.ss.apprentice.bind_pair': 'Fit the lattice to both pieces first, and keep them in your bag.',
    'book.ss.apprentice.practice_pair': 'Bind the coat and gloves together first.',
    'book.ss.apprentice.rest_essence': 'Your essence is already full.',
    // Shadow Slave, company: a shadow in storage, a patrol to accept, splinters to pull.
    'book.ss.company.recall': 'Your shadow is already in storage.',
    'book.ss.company.prepare': 'Manifest your living shadow first, and remove any embedded splinters.',
    'book.ss.company.prepare_rope': 'Accept and provision a patrol first. Each piece goes in once.',
    'book.ss.company.prepare_brace': 'Accept and provision a patrol first. Each piece goes in once.',
    'book.ss.company.enter': 'Accept and provision a patrol first.',
    'book.ss.company.treat': 'You have no splinters to remove.',
    // Shadow Slave, trial: prepare, cross, settle.
    'book.ss.trial.enter': 'Prepare for the crossing first.',
    'book.ss.trial.treat': 'You have no injury to treat.',
});

// A leaf's own authored reason, read the way the author meant it, for the commands the table does not name.
// A sequenced act lists every earlier scene; the first unmet is the one to do next, and the rest are counted.
function authored(rule, facts, out) {
    if(!rule) return out;
    if(rule.all || rule.any) {
        for(const child of rule.all || rule.any) authored(child, facts, out);
        return out;
    }
    if(rule.not || evaluateRule(rule, facts).met) return out;
    if(typeof rule.reason === 'string' && rule.reason && rule.reason !== UNMET_REASON) out.add(rule.reason);
    return out;
}

// "First: <scene>." for the next unmet scene, plus how many more come before this one (hp.lead's acts have no clock gate).
function sequenceReason(all) {
    if(!all.length) return [];
    const more = all.filter(r => r.startsWith('First: ')).length - 1;
    return [more > 0 && all[0].startsWith('First: ') ? `${all[0]} ${more === 1 ? 'One more scene comes' : `${more} more scenes come`} before this.` : all[0]];
}

// "Costs" is for what is gone afterwards, "needs" for what you keep. A story's own line often says "You need 3 stones" for stones it
// takes, and that line is part of what a saved life is matched to, so it is put right here, on its way to the screen, and only when
// the act really takes that amount.
const COUNTS = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twenty: 20, 'thirty-two': 32, 'thirty-eight': 38, sixty: 60};
const COUNT = `\\d[\\d,]*|${Object.keys(COUNTS).join('|')}`;
const amountOf = word => COUNTS[word] ?? Number(word.replace(/,/g, ''));
const ours = e => e.actor == null && e.from == null || [e.actor, e.from].some(who => who === 'player' || who === '$actor');
function spends(command, facts) {
    const list = effects => (effects || []).filter(ours).flatMap(e => {
        const [amount, fact] = e.type === 'energy' ? [e.operation === 'use' ? e.output : 0, `energy.${e.energyId}.reserve`] : e.type === 'transfer' || e.type === 'custody' ? [e.count, `item.${e.key}`]
            : [-e.amount, e.type === 'item' ? `item.${e.key}` : e.type === 'vital' ? `vital.${e.key}` : null];
        return amount > 0 ? [{amount, have: facts?.[fact]}] : [];
    });
    // What only some endings take is a risk, not a price.
    const ends = (command.outcomes || []).map(o => list(o.effects)), always = (ends[0] || []).filter(x => ends.every(end => end.some(y => y.amount === x.amount)));
    return [...list(command.costs), ...list(command.effects), ...always];
}
// Lines that name what is used up without a count, or beside something you keep.
const SPENT_LINES = {
    'You need both Gu, the boar king’s tusk and 144 stones to attempt the fusion.': 'Costs both Gu, the boar king’s tusk and 144 stones.',
    'You need both Liquor Worms, all four wines and 460 stones.': 'Costs both Liquor Worms, all four wines and 460 stones.',
    'You need sixty stones for the rocks and twenty-eight to keep back.': 'Costs sixty stones for the rocks. You need twenty-eight more to keep back.',
    'You need thirty-two stronger parts and a place to work undisturbed.': 'Costs thirty-two stronger parts. You need a place to work undisturbed.',
    'You need the Moonlight Gu and ten stronger parts for the chase.': 'Costs ten stronger parts. You need the Moonlight Gu for the chase.',
    'This body needs 2 internal Qi for the full form.': 'The full form costs this body 2 internal Qi.',
    'You need 2 handling effort to open the loaded shelf and move the plate.': 'Opening the loaded shelf and moving the plate costs 2 handling effort.',
    'You need the unused red steel Relic Gu.': 'Costs the unused red steel Relic Gu.',
};
export function spentReason(reason, command, facts) {
    if (Object.hasOwn(SPENT_LINES, reason)) return SPENT_LINES[reason];
    if (!/^(?:You need|Needs) /.test(reason)) return reason;
    const spent = spends(command, facts), all = [...reason.matchAll(new RegExp(`(?:^|\\W)(${COUNT}) (?=[A-Za-z])`, 'g'))].map(m => amountOf(m[1]));
    const row = word => spent.find(x => x.amount === amountOf(word)), held = x => Number.isFinite(x.have) && x.have < x.amount ? `; you have ${x.have}` : '';
    let m;
    // "You need 12 stones, 1 essence and a Gu the clan still holds; ..."
    if ((m = /^You need (\d.*) and (a Gu the clan still holds; .*)$/.exec(reason)) && all.filter(n => n >= 1).some(n => spent.some(x => x.amount === n))) return `Costs ${m[1].replace(/, /g, ' and ')}. You need ${m[2]}`;
    // "You need this Gu in your care and 8 petals in your bag; buy some from the steward."
    if ((m = new RegExp(`^You need (.+?),? and (${COUNT}) ([^,]+?)( in your bag)?( to [^.;]*)?([.;])(.*)$`).exec(reason)) && row(m[2])) {
        // "..., not yet refined, 2 jars of lees and 1 essence": the last thing kept is followed by another thing spent.
        const more = new RegExp(`^(.*), (${COUNT}) ([^,]+)$`).exec(m[1]), two = more && row(more[2]), rest = m[7].trim();
        return `Costs ${two ? `${more[2]} ${more[3]} and ` : ''}${m[2]} ${m[3]}${two ? '' : held(row(m[2]))}. You need ${(two ? more[1] : m[1]).replace(/, (?=not yet [^,]*$)/, ' and ')}${m[5] || ''}.${rest ? ` ${rest[0].toUpperCase()}${rest.slice(1)}` : ''}`;
    }
    if (!(m = new RegExp(`^(?:You need|Needs) (${COUNT}) ([^,.;]+?)(?: in your sea)?(?: (?:for|to) [^.;]*)?\\.(.*)$`).exec(reason)) || / and /.test(m[2]) || !row(m[1])) return reason;
    return `Costs ${m[1]} ${m[2]}${held(row(m[1]))}.${m[3]}`;
}

/** Replaces the engine fallback in a locked action's reasons with the table text, else the leaves' own words. */
export function structuredActionReasons(command, reasons, facts) {
    return ownWords(command, reasons, facts).map(r => spentReason(r, command, facts));
}
function ownWords(command, reasons, facts) {
    if(!reasons.includes(UNMET_REASON)) return reasons;
    const own = STRUCTURED_ACTION_REASONS[command.id] ? [STRUCTURED_ACTION_REASONS[command.id]] : facts ? sequenceReason([...authored(command.requires, facts, new Set())]) : [];
    return own.length ? [...new Set(reasons.flatMap(r => r === UNMET_REASON ? own : [r]))] : reasons;
}
