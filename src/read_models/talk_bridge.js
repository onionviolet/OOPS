// Bridge: a conversation (native Village textlines, or cast topic-talk quotes) -> the talk view model that
// src/ui/talk_view.js draws (docs/representations/TALK.md). Pure and observer-safe: callers pass only what the
// hero may know; nothing here reads game state, the clock or the save (PIR5, PIR23).
//
// Topic row: {id, label, state, quote, reason?, recall?}
//   state  new     can be said now (small accent, PIR16)
//          heard   said and answered; stays readable, never disabled-looking (PIR16)
//          closed  settled another way (a sibling line locked it)
//          locked  known but not possible yet; `reason` names what is missing (SUI5, PIR9)
//   quote  {time, effects[]}  quoted before the click (SUI6). Effects are observable categories, never the
//          names of places, people or items the hero has not met (PIR5); `rewardQuote` is the one mapper.

// Default rapport stages, counted in things said. A default with a dial: a world passes its own table.
// PX53: talk gets you from stranger to acquainted; closer than that is regard (trust and affection from the ties
// owner, person_ties.js), earned by time together, help and kept promises. Dial: `talk` and `regard` thresholds per
// stage; a world or an open, friendly person can lower them.
export const RAPPORT_STAGES = Object.freeze([
    {id: 'stranger', label: 'Stranger', talk: 0, opens: 'Small talk and plain answers.'},
    {id: 'acquainted', label: 'Acquainted', talk: 1, opens: 'What they know of the place and its people.'},
    {id: 'familiar', label: 'Familiar', regard: 3, opens: 'Favors and personal matters, where this world allows them.'},
    {id: 'confidant', label: 'Confidant', regard: 6, opens: 'Secrets they would keep from a stranger, for their own reasons.'},
]);

// Reward kinds -> what the hero can know before saying the line. Names only when `known(kind, value)` says the
// hero already knows the target; otherwise the category stands alone (the elder's second answer does not name
// the field it points to).
const MORE_TOPICS = 'More questions follow.';
const JOURNAL_PROGRESS = 'Moves one of your journal tasks forward.';
const KINDS = [
    ['textlines', MORE_TOPICS],
    ['locations', 'May point you somewhere new.'],
    ['activities', 'May show you something to do.'],
    ['npcs', 'May introduce someone.'],
    ['traders', 'May open trade.'],
    ['stances', 'Teaches a way of fighting.'],
    ['items', 'You receive something.'],
    ['quest_progress', JOURNAL_PROGRESS],
    ['money', 'Gives you coins.'],
    ['xp', 'Teaches you something.'],
    ['skill_xp', 'Teaches you something.'],
];
export function rewardQuote(rewards = {}, {known = () => false, nameOf = v => String(v?.location ?? v?.item ?? v?.name ?? v ?? '')} = {}) {
    const out = [];
    for (const [kind, text] of KINDS) {
        const value = rewards[kind];
        if (!value || (Array.isArray(value) && !value.length) || (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length)) continue;
        const first = Array.isArray(value) ? value[0] : value;
        out.push(known(kind, first) && ['locations', 'items', 'npcs'].includes(kind) ? `${text.replace(/\.$/, '')}: ${nameOf(first)}.` : text);
    }
    return [...new Set(out)];
}

export const NO_TIME = 'No time passes.';
const minutesText = m => m > 0 ? `${m} min` : NO_TIME;

/**
 * lines: [{id, label, state, text?, rewards?, closesOthers?}] already filtered to what the hero sees.
 * Rewards are quoted through rewardQuote; `closesOthers` adds the one structural fact the hero can see.
 */
export const CLOSES_OTHERS = 'Picking one closes the others.';
export const SAME_AS_ABOVE = 'Same effects as the previous reply.';
export function topicsFromLines(lines, {known, nameOf, minutes = () => 0} = {}) {
    let previous = null;
    return lines.map(line => {
        let effects = line.state === 'new' || line.state === 'locked' ? rewardQuote(line.rewards, {known, nameOf}) : [];
        if (line.closesOthers && line.state === 'new') effects.push(CLOSES_OTHERS);
        // PX31, UR64: alternatives that do the same thing say it once; the next ones point back to it.
        const key = effects.length > 1 ? JSON.stringify(effects) : null;
        if (key && key === previous) effects = [SAME_AS_ABOVE]; else previous = key;
        return {id: line.id, label: line.label, state: line.state, group: !!line.group, reason: line.reason || '', recall: line.state === 'heard' ? line.text || '' : '',
            quote: {time: minutesText(minutes(line)), effects}};
    });
}

/** Adapter for cast topic talk: the rows quoteTopicTalks (src/cast_topic_talk.js) returns become topic rows. */
export function topicsFromTopicTalk(quotes, {heard = () => false} = {}) {
    return quotes.map(q => {
        const state = heard(q) ? 'heard' : q.eligible ? 'new' : 'locked';
        return {id: q.id, label: q.label.replace(/ · \d+ min$/, ''), state, reason: q.eligible ? '' : (q.reasons || []).join(' '), recall: '',
            topic: q.topicLabel, quote: {time: minutesText(q.duration), cost: q.costText, effects: q.effectText ? q.effectText.split('; ') : []}};
    });
}

export function rapportOf({heardCount = 0, regard = 0, stages = RAPPORT_STAGES} = {}) {
    let index = 0;
    stages.forEach((s, i) => { if (s.regard != null ? regard >= s.regard && heardCount >= 1 : heardCount >= s.talk) index = i; });
    const next = stages[index + 1] || null;
    return {stage: stages[index], index, next, toNext: next ? (next.regard != null ? next.regard - regard : next.talk - heardCount) : 0,
        text: stages === RAPPORT_STAGES ? stages[index].label : next ? `${stages[index].label}. Closer, they might offer ${next.opens.charAt(0).toLowerCase()}${next.opens.slice(1)}` : `${stages[index].label}. ${stages[index].opens}`};
}
/** What this person now knows of you, as a ledger of sourced rows. `told` rows are your own words, taken from the lines you said. */
export function knowsOfYou({person, topics = [], deeds = [], manner = ''}) {
    const rows = [];
    // PX44: a question tells them nothing about you, and a "one of" row cannot say which was said; only your statements count.
    for (const t of topics) if (t.state === 'heard' && !t.group && !/\?\s*$/.test(t.label)) rows.push({kind: 'told', source: 'You said', text: t.label});
    for (const d of deeds) rows.push({kind: 'deed', source: 'They saw', text: d});
    if (manner) rows.push({kind: 'manner', source: 'How they act', text: manner});
    const asked = topics.some(t => t.state === 'heard');
    return {rows, empty: rows.length ? '' : asked ? `You haven’t told ${person.name} about yourself yet.` : `${person.name} has not spoken with you yet, so they know nothing of you.`};
}

/**
 * Witness level decides the text (SUI3, RPT2): present gets the exchange, affected the outcome, aftermath what
 * you find, heard a line marked as told. `who` is the display name as the viewer knew it then (RPT4).
 */
export function witnessLine({witness, who, topic, outcome = ''}) {
    if (witness === 'present') return `${who} and you talked about ${topic}.${outcome ? ` ${outcome}` : ''}`;
    if (witness === 'affected') return outcome || `${who} said something about ${topic} that affects you.`;
    if (witness === 'aftermath') return `${who} seems to have talked about ${topic}.`;
    if (witness === 'heard') return `Word is that ${who} talked about ${topic}.`;
    return '';
}

export function talkModel({person, place = '', topics, hiddenMore = false, stages = RAPPORT_STAGES, deeds = [], manner = '', cheat = false, regard = 0}) {
    const heardCount = topics.filter(t => t.state === 'heard').length;
    // Someone you have helped is no stranger, even before the first question.
    const rapport = rapportOf({heardCount: heardCount || (deeds.length ? 1 : 0), regard, stages});
    let open = topics.filter(t => t.state === 'new' || t.state === 'locked');
    // Lost memory has three ways to ask the same question. Do not infer a
    // lock group for unrelated speakers from shared effect descriptions.
    const siblings = ['what happened', 'where am i', 'dont remember'];
    const start = open.findIndex(t => t.id === siblings[0]);
    if (person.id === 'villageElder' && start >= 0 && siblings.every((id, i) =>
        open[start+i]?.id === id && open[start+i].state === 'new') &&
        open[start].quote.effects.length === 3 && open[start].quote.effects.includes(CLOSES_OTHERS) &&
        open[start].quote.effects.includes(JOURNAL_PROGRESS) &&
        open[start].quote.effects.includes(MORE_TOPICS) &&
        open.slice(start+1,start+3).every(t => t.quote.effects[0] === SAME_AS_ABOVE)) {
        open = open.map((t,i) => i < start || i >= start+3 ? t : {
            ...t, memoryChoice:true, quote:{...t.quote, effects:[]}
        });
    }
    // When every open line takes no time, say it once instead of on each row (UR42); a line with a cost still quotes its own.
    const noTime = open.length > 0 && open.every(t => t.quote.time === NO_TIME);
    return {person, place, rapport, open, noTime, covered: topics.filter(t => t.state === 'heard' || t.state === 'closed'), hiddenMore,
        knows: knowsOfYou({person, topics, deeds, manner}), cheat,
        // Round 5: no preamble while there is something to say; a line that costs time quotes it on its own row.
        stakes: open.some(t => t.state === 'new') ? '' : `${person.name} has nothing new for you right now.`};
}

export const MEMORY_CHOICE = 'Lost memory · Pick one to continue. The other two will close.';

/** Text form of the whole conversation view (UR37): every visual fact in words. */
export function talkText(model) {
    const q = t => [model.noTime ? '' : t.quote?.time, t.quote?.cost, ...(t.quote?.effects || [])].filter(Boolean).join(' · ');
    const lines = [`${model.person.name}${model.place ? ` · ${model.place}` : ''}`, ...(model.stakes ? [model.stakes] : []), '', 'You could say:'];
    for (const t of model.open) {
        if (t.memoryChoice && t.id === 'what happened') lines.push(MEMORY_CHOICE);
        lines.push(`- ${t.label}${t.state === 'locked' ? ` (not yet: ${t.reason})` : ''}${/[.?!]$/.test(t.label) && t.state !== 'locked' ? '' : '.'} ${q(t)}`);
    }
    if (!model.open.length) lines.push('- Nothing right now.');
    if (model.covered.length) { lines.push('', 'Already covered:'); for (const t of model.covered) lines.push(`- ${t.label} (${t.state === 'heard' ? 'heard' : 'settled another way'})`); }
    lines.push('', `Rapport: ${model.rapport.text}`, '', `What ${model.person.name} knows of you:`);
    if (model.knows.rows.length) for (const r of model.knows.rows) lines.push(`- ${r.source}: ${r.text}`); else lines.push(`- ${model.knows.empty}`);
    return lines.join('\n');
}
