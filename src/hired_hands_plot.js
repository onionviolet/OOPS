// Frontier job for hired_hands.js: a villager tends the Village courtyard plot (MG06 facts on the player actor) for a weekly wage.
// The plot's facts (mg.cropStage, mg.cropType) stay the one authority; the hire itself lives in the hired_hands slice. The player's own commands stay available
// (a missing fact cannot gate a rule without a save migration), so the hand yields only for a crop still standing in the bed (no double harvest) and never sows over the player's crop.
// Real inputs only (AD38, MG06 "creates no seeds or food"): the first sowing takes a seed packet; after that each harvest keeps back one of its own to sow,
// and the rest goes into the player's stock. With no sell order everything is kept. A standing sell order (W11-E, OB12) sells grain above a count to the
// Village market at the market's own saturated price; see sellSurplus. It does not use Bram's finite purse: that is an authored, validated resident balance.
import {settleFarmSupply,farmSupplyKeep} from './management/farm_supply.js';
import {registerHandJob} from './hired_hands.js';
import {I, K} from './management/shared.js';
import {itemSpecifications} from './management/foundation.js';
import {loot_sold_count, get_loot_price_multiple, calculate_total_saturation, capped_at} from './market_saturation.js';
export const PLOT_JOB = 'frontier.courtyard_plot';
// Sell-order dials (OB12). The grain's base value is the management item's own (foundation.js 'Courtyard grain').
export const SELL_DIALS = Object.freeze({
    suggestedAbove: {value: 10, why: 'Two full grain cycles (5 portions each) stay in the store for Mira\'s meals and gatherings, which each use a real portion; only a pile beyond that is surplus.'},
    minPriceShare: {value: .5, why: 'The market buys at its saturated price, but a village does not take a whole pile at any price: below half the base value the order holds the rest rather than dump it, and the market recovers.'},
    region: {value: 'Village', why: 'The courtyard sits in the Village market region; its sold counts are the saturation the player\'s own sales also move.'}
});
const cropValue = key => itemSpecifications.find(item => item.id === JSON.parse(key).id).value;
const GRAIN = Object.freeze({group: 'Courtyard grain', value: cropValue(K.grain), tier: 0, word: 'grain'});
const DAY = 1440;
// Dials. Days one crop takes under a hand: by hand it is 6 played minutes of growing, but a hand keeps their own day and stamina (ACR10),
// so one bed is one crop at a time, grain slower than greens. Yield matches the player's own harvest commands.
export const HAND_CROPS = Object.freeze({grain: {days: 3, yield: 5, key: K.grain, word: 'grain'}, greens: {days: 2, yield: 3, key: K.greens, word: 'greens'}});
// Pace multiplies the days (lower is quicker). Wage is coins a week, paid ahead: Sela is steady and cheap; Orin is quick and wants the bench time paid for.
export const HAND_CANDIDATES = Object.freeze([
    {id: I.sela, name: 'Sela', wage: 5, pace: 1, crops: ['grain', 'greens'], line: 'She will keep the bed turning at her own steady pace.'},
    {id: I.orin, name: 'Orin', wage: 8, pace: 2 / 3, crops: ['grain', 'greens'], line: 'He is quick with the bed, but he is leaving his bench for it.'}]);
export const cycleMinutes = rec => Math.max(DAY, Math.round(HAND_CROPS[rec.crop].days * DAY * rec.pace));
const facts = plan => plan.state.actors.player.facts;
const inv = plan => (((plan.gameplay ||= {}).player ||= {}).inventory ||= {});
const have = (plan, key) => (inv(plan)[key] || 0);
const take = (plan, key, n) => { const i = inv(plan); i[key] = (i[key] || 0) - n; if (i[key] <= 0) delete i[key]; };
const give = (plan, key, n) => { const i = inv(plan); i[key] = (i[key] || 0) + n; };
const sync = (plan, rec) => { // the bed's facts always show where the crop really is
    const f = facts(plan);
    if (rec.cycleAt != null) { f['mg.cropStage'] = 'tended'; f['mg.cropType'] = rec.crop; }
    else if (f['mg.cropStage'] !== 'harvested') f['mg.cropStage'] = 'harvested';
};
const standingCrop = plan => ['planted', 'tended', 'ready'].includes(facts(plan)['mg.cropStage']);
// Grain promised to a booked meal is not the hand's to sow or take.
const promised = (plan, rec) => rec.crop === 'grain' ? farmSupplyKeep(plan.state) : 0;
// Sow an empty bed: a seed packet, or (once this hand has harvested) one kept from the store, so a hire never stalls for want of a packet.
function sow(plan, rec, at, tally) {
    if (standingCrop(plan)) return;
    const c = HAND_CROPS[rec.crop];
    if (have(plan, K.seed) > 0) take(plan, K.seed, 1);
    else if (rec.cycles + tally.cycles > 0 && have(plan, c.key) > promised(plan, rec)) { take(plan, c.key, 1); tally.sown++; }
    else return;
    rec.cycleAt = at;
}
function tendPlot(plan, rec, from, to, tally) {
    const c = HAND_CROPS[rec.crop], len = cycleMinutes(rec);
    if (rec.cycleAt == null && to > from) sow(plan, rec, from + 1, tally);
    while (rec.cycleAt != null && rec.cycleAt + len <= to) {
        const at = rec.cycleAt + len, standing = standingCrop(plan) && facts(plan)['mg.cropType'] === rec.crop;
        rec.cycleAt = null;
        if (!standing) { sow(plan, rec, at, tally); continue; } // the player took this crop: nothing to bring in
        // One of the harvest goes back in the ground before the meal order or a sale can claim the rest.
        give(plan, c.key, c.yield - 1);
        rec.cycleAt = at;
        tally.cycles++; tally.cameIn += c.yield; tally.sown++; tally.yielded += c.yield - 1;
        sync(plan, rec);
        settleFarmSupply(plan, null, null, {harvest: true});
        sellSurplus(plan, rec, tally);
    }
    if (rec.cycleAt != null || !standingCrop(plan)) sync(plan, rec);
    tally.noSeed = rec.cycleAt == null && !have(plan, K.seed);
}

// Standing order: sell grain above rec.sellAbove to the Village market, unit by unit at the saturated price, until the price falls under the dial's share of base.
// Works on a clone of the market counts (plan.market is what the host publishes); nothing sells while the player is not in the Frontier or the region is unknown.
function sellSurplus(plan, rec, tally) {
    if(!Number.isInteger(rec.sellAbove)) return;
    if(plan.state.actors.player.worldId !== 'base.frontier') return;
    const region = SELL_DIALS.region.value, read = plan.market || loot_sold_count; // read-only until something sells
    if(!read[region]) return;
    const surplus = have(plan, K.grain) - Math.max(rec.sellAbove,farmSupplyKeep(plan.state));
    if(surplus <= 0) return;
    const tiers = read[region][GRAIN.group] || [];
    const start = calculate_total_saturation({sold_by_tier: tiers.map(t => Math.max(0, t.sold - t.recovered)), target_tier: GRAIN.tier, cap: capped_at});
    let n = 0, coins = 0;
    while(n < surplus) {
        const price = Math.max(1, get_loot_price_multiple({value: GRAIN.value, start_count: start + n, how_many_to_trade: 1, is_group: false, is_selling: true, stop_multiplier_at: Infinity}));
        if(price < GRAIN.value * SELL_DIALS.minPriceShare.value) break;
        n++; coins += price;
    }
    if(!n) return;
    const market = plan.market || (plan.market = structuredClone(loot_sold_count)), list = market[region][GRAIN.group] ||= [];
    while(list.length <= GRAIN.tier) list.push({sold: 0, recovered: 0});
    list[GRAIN.tier].sold += n; list[GRAIN.tier].recovered = Math.min(list[GRAIN.tier].recovered, list[GRAIN.tier].sold);
    take(plan, K.grain, n); plan.external.money = (plan.external.money || 0) + coins;
    tally.sold += n; tally.coins += coins;
}
registerHandJob(PLOT_JOB, {
    label: 'Village courtyard plot',
    available(plan) {
        const f = facts(plan);
        if (plan.state.actors.player.worldId !== 'base.frontier') return 'The courtyard plot is in the Village.';
        return f['mg.plotRight'] === true ? '' : 'Rent the plot from Mira first.';
    },
    candidates: () => HAND_CANDIDATES.map(c => ({...c})),
    contact(plan, c) {
        const people = plan.state.simulation?.people || {}, here = people.player?.location;
        return here && people[c.id]?.location === here ? '' : `${c.name} is not here.`;
    },
    busy(plan) {
        if (standingCrop(plan)) return 'Bring in or clear your own crop first; the hand takes over an empty bed.';
        if ((plan.state.simulation?.jobs || []).some(j => j.actorId === 'player' && String(j.commandId).startsWith('mg.farm.'))) return 'Finish your own work on the plot first.';
        return '';
    },
    hire(plan, rec) { if (have(plan, K.seed) > 0) { take(plan, K.seed, 1); rec.cycleAt = rec.since; } sync(plan, rec); },
    release() {}, // the settled crop stays where it stands, and a crop the player sowed is left alone
    work(plan, rec, from, to, tally) { tendPlot(plan, rec, from, to, tally); sellSurplus(plan, rec, tally); },
    wageInKind(plan, rec, coinsShort) {
        const key = HAND_CROPS[rec.crop].key, n = Math.ceil(coinsShort / cropValue(key));
        if (have(plan, key) - promised(plan, rec) < n) return 0;
        take(plan, key, n);
        return n;
    },
    sells: GRAIN,
    report(rec, tally) {
        const c = HAND_CROPS[rec.crop], parts = [], me = () => parts.length ? 'I' : `${rec.name}: I`;
        if (tally.cycles) parts.push(`${rec.name}: I brought in ${tally.yielded} ${c.word} and put it in your store${rec.cycleAt != null ? '; the bed is sown again' : ''}.`);
        // Said on the first pass after hiring and at each paid week, not on every settled minute (the walk saw ~1440 repeats a day).
        if (tally.noSeed && rec.cycleAt == null && rec.status === 'active' && (tally.first || tally.paid || tally.inKind)) parts.push(`${me()} have no seed packets to sow, so the bed sits empty.`);
        if (tally.inKind) parts.push(`${me()} took ${tally.inKind} ${c.word} toward my wage.`);
        if (tally.sold) parts.push(`${me()} sold ${tally.sold} ${GRAIN.word} above your ${rec.sellAbove} at the Village market for ${coinText(tally.coins)}.`);
        return parts.join(' ') || null;
    },
    // The return page's passage: who did it, what is in the store, the wage, and one true thing about the bed. No spans or dates: the calendar has not moved.
    homecoming(plan, rec, tally) {
        const c = HAND_CROPS[rec.crop], n = have(plan, c.key);
        const wages = [tally.paid ? coinText(tally.paid) : '', tally.inKind ? `${tally.inKind} ${c.word}` : ''].filter(Boolean).join(' and ');
        const parts = [tally.yielded ? `${rec.name} looked after the plot and brought in ${tally.yielded} ${c.word}.` : `${rec.name} looked after the plot.`];
        if (tally.sold) parts.push(`${tally.sold} ${GRAIN.word} went to market for ${coinText(tally.coins)}, as you asked.`);
        parts.push(n ? `Your store holds ${n} ${c.word}.` : `There is no ${c.word} in your store.`);
        if (wages) parts.push(`${rec.name} took ${wages} in wages.`);
        if (rec.status !== 'active') parts.push(`${rec.name} has stopped coming, since there was nothing left to pay with. Nothing is owed.`);
        else if (rec.cycleAt == null) parts.push('The bed is empty for now.');
        else parts.push(tally.cycles ? 'The bed is sown again from the last harvest.' : 'The crop is still coming up.');
        return parts.join(' ');
    },
    income(rec) {
        const c = HAND_CROPS[rec.crop], n = Math.floor(7 * DAY / cycleMinutes(rec)) * (c.yield - 1);
        return {amount: n, unit: c.word, text: `up to about ${n} ${c.word} after keeping some to sow, less ${rec.wage} coins in wages`};
    }
});
function coinText(n) { return `${n} coin${n === 1 ? '' : 's'}`; }
