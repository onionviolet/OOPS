import {addSavedPurse} from './money.js';
import {villagePatronage as row} from './data/patronage.js';
import {coinAid, coinPrice, patronOffer, quotePatron, readStanding, settlePatron, termsText} from './patronage.js';

// Village host for the SM7 law. The patron is the Village elder; the counters are the patrol career's own
// (promotion and returned kits), so no reward formula is added. Every transition is player-driven: a kit
// return or keep reviews the standing, and an offer waits in Growth until it is answered.
const rows = [row];
export const patronFacts = career => ({promoted: career.rank >= 1, clear: !career.loan, returned: career.returned, keptKit: career.debt > 0});
export const readVillageStanding = career => readStanding(rows, career.patronage);

export function villagePatronView(career) {
    const standing = readVillageStanding(career), s = standing.rows[row.id], facts = patronFacts(career);
    if (!s) {
        if (!patronOffer(row, standing, facts)) return null;
        return {state: 'offer', terms: termsText(row), price: row.price.amount, fingerprint: quotePatron(row, standing, facts, 'accept').fingerprint,
            declineFingerprint: quotePatron(row, standing, facts, 'decline').fingerprint};
    }
    const left = Math.max(0, row.obligation.need - (career.returned - s.base));
    const text = {bound: `The elder is backing you. Return ${left} more completed-round kit${left === 1 ? '' : 's'} to earn ${row.aid[0].amount} coins.`,
        settled: `The elder’s backing is settled. ${row.aid[0].amount} coins were paid.`,
        soured: 'The elder withdrew backing after a kept kit. The offering stays with the elder.', declined: 'You declined the elder’s backing.'}[s.state];
    return {state: s.state, summary: text};
}

// Mutates the parsed save envelope. Returns the lines to report and the live purse change to mirror.
export function applyVillagePatronage(save, choice, fingerprint) {
    const career = save.village_career, standing = readVillageStanding(career), facts = patronFacts(career);
    const move = choice === 'review' ? 'review' : choice.split(':')[1], lines = [];
    if (move === 'review' && !quotePatron(row, standing, facts, 'review').effects.length) return {lines, coins: 0};
    if (move === 'accept' && save.character.money < row.price.amount) throw Error(`You need ${row.price.amount} coins for the elder’s offering.`);
    const done = settlePatron(row, standing, facts, move, fingerprint ?? quotePatron(row, standing, facts, move).fingerprint);
    career.patronage = done.standing;
    const coins = coinAid(done.effects) - coinPrice(done.costs);
    if (coins) addSavedPurse(save, coins, 'village patronage');
    const kinds = new Set(done.effects.map(e => e.kind));
    if (kinds.has('patron.bound')) lines.push(`Growth: You accepted the elder’s backing and gave ${row.price.amount} coins. Return ${row.obligation.need} more completed-round kits to earn ${row.aid[0].amount} coins.`);
    if (kinds.has('patron.declined')) lines.push('Growth: You declined the elder’s backing. No coins changed hands.');
    if (kinds.has('patron.settled')) lines.push(`The elder’s backing comes due: your part is done and ${coinAid(done.effects)} coins arrive.`);
    if (kinds.has('patron.soured')) lines.push('The elder withdraws backing because you kept a kit. The offering stays and no aid follows.');
    return {lines, coins};
}
