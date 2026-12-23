// What a stretch of played banked time changed, in the player's words. Pure: it compares two
// snapshots taken either side of the spend and keeps the few lines worth reading.
import {meritRes} from './book_world_lotm_merit.js';
import {energyView} from './energy_resources.js';
import {moneyText} from './reveal_chain.js';
import {plainLabel, doneLabel, stoppedWords} from './job_records.js';

const signed = n => (n > 0 ? '+' : '−') + Math.round(Math.abs(n));
const listed = (rows, keep) => rows.length > keep ? [...rows.slice(0, keep), `${rows.length - keep} more`] : rows;

// Copy the player's visible reserves before the clock moves.
export const spendSnapshot = (tally, state) => tally && {...tally, energies: energyView(state)};

// What the player's jobs came to, from each job's own record (job_records.js), one line per kind of work.
function workLines(records, items) {
    const lines = [], groups = new Map();
    for (const r of records) if (r.kind === 'job' && r.status !== 'cancelled') groups.set(r.commandId, [...groups.get(r.commandId) || [], r]);
    for (const rows of groups.values()) {
        const done = rows.filter(r => r.status === 'completed'), last = done.at(-1), short = plainLabel(rows[0].label);
        if (done.length > 1) {
            const worked = done.every(r => r.worked !== null) ? done.filter(r => r.worked).length : done.length;
            lines.push(`Finished: ${short}. Completed ${done.length} times.${worked < done.length ? ` It worked ${worked} of ${done.length} times.` : ''}`);
            const merit = done.flatMap(r => r.gained).filter(g => g.kind === 'resource' && g.id === meritRes.earned).reduce((n, g) => n + g.amount, 0);
            if (merit) lines.push(`You earned ${merit} merit.`);
        } else if (last) lines.push(`Finished: ${doneLabel(last, last.label)}.${last.note && last.worked !== true ? ' ' + last.note : ''}`);
        const stopped = rows.filter(r => r.status === 'stopped').at(-1);
        if (stopped) lines.push(`Stopped before it finished: ${short}. ${stoppedWords(stopped)}`.trim());
    }
    // Pay that came on its own clock is not wages: it gets its own line.
    const paid = new Map();
    for (const r of records) if (r.kind === 'event') for (const g of r.gained) {
        const name = g.kind === 'coins' ? 'coins' : items(g.id);
        if (name) paid.set(`${r.label}\n${name}`, (paid.get(`${r.label}\n${name}`) || 0) + g.amount);
    }
    for (const [key, n] of paid) { const [label, name] = key.split('\n'); lines.push(`${label}: ${name === 'coins' ? '+' + moneyText(n) : `${signed(n)} ${name}`}.`); }
    return lines;
}

export function describeSpend(before, after, records = []) {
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
    const itemName = id => Object.entries({...before.items, ...after.items}).find(([key]) => key === id || key.includes(`"id":${JSON.stringify(id)}`))?.[1].name;
    lines.push(...workLines(records, itemName));
    const fallen = after.deaths - before.deaths;
    if (fallen > 0) lines.push(fallen === 1 ? 'You were knocked out once.' : `You were knocked out ${fallen} times.`);
    return lines.length ? lines : ['No changes to report.'];
}
