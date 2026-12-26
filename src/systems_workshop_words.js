// What Iona's page says to a player: why a button waits, what it asks for, and where they stand with her.
import {SW, SWK, PROVIDER, APPRENTICE} from './systems_workshop_content.js';
import {splitReasons} from './player_reasons.js';
import {moneyText} from './reveal_chain.js';

const nameOf = key => JSON.parse(key).id;
const some = (n, name) => `${n} ${name}`;
/** "1 coin" on her page is a wooden coin, so say it the way the purse does. */
export const priceLabel = label => label.replace(/\b(\d+) coins?\b/g, (_, n) => moneyText(Number(n)));

const has = (f, name) => f[`${SW}.${name}`];
// The step that comes first, by command. Each row is [is it still missing, what to do].
const FIRST = {
    refuse: f => [[has(f, 'accepted'), 'You already took the job.']],
    commission_craft: f => [[!has(f, 'accepted'), 'Accept the job first.'], [has(f, 'objective'), 'You already made it.']],
    claim: f => [[!has(f, 'objective'), 'Make the commissioned kit first.']],
    reconnect: f => [[has(f, 'connected'), 'You are already connected.']],
    assist_pack: f => [[!has(f, 'leased'), 'Lease ledger assistance first.']],
    renew: (f, w) => [[!has(f, 'leased'), 'Lease ledger assistance first.'], [w.assisted, 'Your lease is still running.']],
    upgrade: f => [[!has(f, 'assistUsed'), 'Use the leased preparation once first.']],
    upgrade_use: f => [[!has(f, 'upgraded'), 'Upgrade the ledger module first.']],
    ordinary_pack: f => [[!has(f, 'learned'), 'Learn seam reading first.']],
    lens: f => [[!has(f, 'learned'), 'Learn seam reading first.']],
    inspect: (f, w) => [[!has(f, 'learned'), 'Learn seam reading first.'], [!w.own[SWK.lens], 'Craft an inspection lens first.'], [!w.own[SWK.kit], `You need ${some(1, nameOf(SWK.kit))}.`]],
    repair: (f, w) => [[!has(f, 'inspected'), 'Inspect a kit with your lens first.'], [!w.own[SWK.lens], 'Craft an inspection lens first.']],
    ration: (f, w) => [[!w.own[SWK.seal], 'Acquire Stillglass preservation first.']],
    parcel: (f, w) => [[!has(f, 'inspected'), 'Inspect a kit with your lens first.'], [!w.own[SWK.seal], 'Acquire Stillglass preservation first.']],
    cache_appraise: (f, w) => [[!w.own[SWK.cache], `You need ${some(1, nameOf(SWK.cache))}.`]],
    wager: f => [[has(f, 'round') === 'open', 'Finish the open draw first.']],
    fold: f => [[has(f, 'round') !== 'open', 'No draw is open.']],
    apply_model: f => [[!has(f, 'modeled'), 'Rehearse an irrigation layout first.']],
    irrigation_use: (f, w) => [[!w.installed, 'Install irrigation fittings first.'], [!w.own[SWK.seal], 'Acquire Stillglass preservation first.']],
    teach: f => [[!has(f, 'learned'), 'Learn seam reading first.']],
    ask_ren: (f, w) => [[!w.taught, 'Teach Ren seam reading first.'], [w.ordered, 'Ren is already making one.']],
};
const NEEDS_CONTACT = new Set(['accept', 'learn', 'lease', 'assist_pack', 'upgrade', 'upgrade_use', 'renew', 'disconnect']);
const who = id => id === PROVIDER ? 'Iona' : 'Ren';

function shortage(costs, w) {
    for (const c of costs || []) {
        if (c.type === 'item' && c.actor === 'player' && (w.own[c.key] || 0) < -c.amount) return `You need ${some(-c.amount, nameOf(c.key))}.`;
        if (c.type === 'transfer' && c.from === 'player' && (w.own[c.key] || 0) < c.count) return `You need ${some(c.count, nameOf(c.key))}.`;
        if (c.type === 'transfer' && c.from !== 'player' && (w.stock(c.from, c.key)) < c.count) return c.from === APPRENTICE ? 'Ren has none finished yet.' : `${who(c.from)} has none left.`;
        if (c.type !== 'resource') continue;
        if (c.actor === 'player' && c.native && w.money < -c.amount) return `You need ${moneyText(-c.amount)}.`;
        if (c.actor === 'player' && c.key === `${SW}.points` && w.points < -c.amount) return `You need ${some(-c.amount, 'points')} and have ${w.points}.`;
        if (c.actor === PROVIDER && w.coins < -c.amount) return 'Iona can’t pay that now.';
    }
    return '';
}

/** One plain reason for a shut button: the step before it, then what is missing, then whatever else the game says. */
export function whyShut(id, {facts, world, costs, reasons}) {
    if (!has(facts, 'joined')) return 'Meet Iona first.';
    if (NEEDS_CONTACT.has(id) && !has(facts, 'connected')) return 'Reconnect to Iona first.';
    const said = splitReasons((reasons || []).filter(r => !/^(That participant is unavailable|Insufficient)/.test(r)));
    return FIRST[id]?.(facts, world).find(([missing]) => missing)?.[1] || shortage(costs, world)
        || [...said.player, ...(said.place ? [`Return to ${said.place}.`] : [])].join(' ') || 'Not open to you yet.';
}

/** What is said beside a button that works: how long it takes, or how many she has left to sell. */
export function readyWords({duration, costs, world}) {
    const sold = (costs || []).find(c => c.type === 'transfer' && c.from === PROVIDER);
    if (sold) return `She has ${world.stock(PROVIDER, sold.key)}.`;
    return duration && (costs || []).some(c => c.type === 'item' && c.actor === 'player') ? 'What it uses is set aside when you start.' : 'Ready.';
}

/** Where you stand with her: only what applies, in whole sentences. */
export function standing({facts, world, title, job}) {
    if (!has(facts, 'joined')) return 'Meet Iona to hear what work she has.';
    const f = facts, kits = world.stock(APPRENTICE, SWK.kit), carried = Object.values(SWK).filter(k => world.own[k]).map(k => some(world.own[k], nameOf(k)));
    return [title && 'Iona trusts your work.',
        `You have ${world.points} ${world.points === 1 ? 'point' : 'points'} to spend with her.`,
        !has(f, 'connected') && 'You are not connected to her ledger.',
        has(f, 'learned') && 'You can read seams on your own.',
        world.assisted && `Her ledger is helping you${has(f, 'upgraded') ? ', with parcels too' : ''}.`,
        has(f, 'round') === 'open' && 'A draw is open: fold it or go on.',
        has(f, 'modeled') && `Last rehearsal: ${has(f, 'modelLayout')} layout, inlet ${has(f, 'modelInlet')}, harvest ${has(f, 'modelHarvest')}. The ${has(f, 'modelBest')} layout does best.`,
        world.taught && `Ren can read seams now and has ${kits || 'no'} finished ${kits === 1 ? 'kit' : 'kits'} for sale.`,
        carried.length > 0 && `You carry ${carried.join(', ')}.`,
        job && `Under way: ${priceLabel(job)}.`].filter(Boolean).join(' ');
}
