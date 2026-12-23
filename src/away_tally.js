// What a stretch of played banked time changed, in the player's words. Pure: it compares two
// snapshots taken either side of the spend and keeps the few lines worth reading.
import {meritRes} from './book_world_lotm_merit.js';
import {energyView} from './energy_resources.js';
import {moneyText} from './reveal_chain.js';

const signed = n => (n > 0 ? '+' : '−') + Math.round(Math.abs(n));
const listed = (rows, keep) => rows.length > keep ? [...rows.slice(0, keep), `${rows.length - keep} more`] : rows;

// Copy the player's visible reserves and completion counters before the clock moves.
// A job disappearing alone can mean it was cancelled or refunded.
export function spendSnapshot(tally, state) {
    if (!tally) return;
    const player = state.actors?.player;
    const jobs = (state.simulation?.jobs || []).filter(j => j.actorId === 'player')
        .map(({commandId, label}) => ({commandId, label}));
    return {...tally, energies: energyView(state), merit: player?.resources?.[meritRes.earned] || 0, jobs, completed: {...player?.completed}};
}

export function describeSpend(before, after) {
    if (!before || !after) return [];
    const lines = [];
    if (after.level > before.level) lines.push(`You reached level ${after.level}.`);
    else if (after.xp > before.xp) lines.push(`Hero XP ${signed(after.xp - before.xp)}.`);
    const skills = Object.entries(after.skills).map(([id, now]) => {
        const was = before.skills[id] ?? {level: 0, xp: 0};
        return {name: now.name, level: now.level, from: was.level, gained: now.xp - was.xp};
    }).filter(s => s.gained > 0).sort((a, b) => (b.level - b.from) - (a.level - a.from) || b.gained - a.gained);
    // A skill the player cannot name yet shows as "?????" on the Skills panel; the card leaves it out.
    const named = skills.filter(s => s.name !== '?????');
    if (!named.length && skills.length) lines.push('Practice you cannot name yet.');
    if (named.length) lines.push(listed(named.map(s => s.level > s.from ? `${s.name} ${s.from} → ${s.level}` : `${s.name} ${signed(s.gained)} XP`), 4).join(', ') + '.');
    if (after.money !== before.money) lines.push(`Purse ${after.money > before.money ? '+' : '−'}${moneyText(Math.abs(after.money - before.money))}.`);
    const items = [...new Set([...Object.keys(before.items), ...Object.keys(after.items)])].map(key => {
        const change = (after.items[key]?.count ?? 0) - (before.items[key]?.count ?? 0);
        return change ? `${signed(change)} ${(after.items[key] ?? before.items[key]).name}` : '';
    }).filter(Boolean);
    if (items.length) lines.push(listed(items, 4).join(', ') + '.');
    for (const energy of after.energies || []) {
        const was = before.energies?.find(e => e.id === energy.id);
        if (!was) lines.push(`${energy.label} ${energy.reserve}/${energy.capacity}.`);
        else if (energy.reserve !== was.reserve) lines.push(`${energy.label} ${signed(energy.reserve - was.reserve)}.`);
    }
    for (const {commandId, label} of before.jobs || []) {
        const count = (after.completed[commandId] || 0) - (before.completed[commandId] || 0);
        if (count > 1) {
            lines.push(`Finished: ${label.split(' · ')[0]}. Completed ${count} times.`);
            if (after.merit > before.merit) lines.push(`You earned ${after.merit - before.merit} merit.`);
        } else if (count === 1) lines.push(`Finished: ${label}.`);
    }
    const fallen = after.deaths - before.deaths;
    if (fallen > 0) lines.push(fallen === 1 ? 'You were knocked out once.' : `You were knocked out ${fallen} times.`);
    return lines.length ? lines : ['No changes to report.'];
}
