// First-hour guidance (proposal, docs/representations/FIRST_HOUR.md). One derived line saying what
// to do next and where to click. It reads quest progress and never stores anything, so saves,
// saved layouts and the opening quest are untouched. Rows are data: a later opening adds rows.
// `state.tasks` is the opening quest's per-task finished flags; the rest are plain facts read from the
// elder's own conversation lines, so the line never asks for a report the elder cannot take.
import {sayReason} from './locked_control.js';
export const FIRST_HOUR_QUEST = 'Lost memory';

// First row whose `when` is true wins. `where` names a workspace module for the Show me button and
// `place` its player name. `open` is a free inspection Show me performs (the elder's card) and `focus`
// the control it lands on, so the guide points at the shortest visible route (PX28, UR140).
export const FIRST_HOUR_STEPS = [
    {id: 'ask-elder', when: s => !s.tasks[0], where: 'focus', place: 'Around you', open: '[data-inspect-nearby="villageElder"]', focus: '[data-focus-action="talk:villageElder"]',
        line: 'Talk to Old Hesk, the village elder.',
        how: 'Choose Old Hesk under People, then "Talk with Old Hesk".'},
    {id: 'ask-to-leave', when: s => !s.tasks[1], where: 'local-actions',
        line: 'Keep talking: say you want to leave.',
        how: 'In the conversation, pick the line about leaving, then "But I want to leave".'},
    {id: 'get-weapon', when: s => !s.tasks[2] && !s.armed && !s.fieldCleared, where: 'focus', place: 'Around you', open: '[data-inspect-nearby="villageElder"]', focus: '[data-focus-action="talk:villageElder"]',
        line: 'Ask the elder about the spare weapon and pick one, or go without.',
        how: 'Talk with Old Hesk, then choose "About the spare weapon...". Your choice goes in your inventory.'},
    // A4 (2026-12-13): a fresh life left the elder's weapon in the pack and fought the field unarmed.
    {id: 'equip-weapon', when: s => !s.tasks[2] && !s.fieldCleared && s.armed && s.wielding === false, where: 'belongings', place: 'Inventory',
        line: 'Hold the weapon the elder gave you before the field.',
        how: 'In Inventory, open the weapon and press Equip. Unarmed, the wolf rats win most fights.'},
    {id: 'fight-rats', when: s => !s.tasks[2] && !s.fieldCleared, where: 'local-actions', destination: 'Infested field',
        line: 'Clear the wolf rats in the Infested field.',
        how: 'Under Ways out, press the Enter button beside Infested field. Fights run on their own. Watch your health.'},
    {id: 'report-field', when: s => !s.tasks[2] && !s.fieldReported, where: 'focus', place: 'Around you', open: '[data-inspect-nearby="villageElder"]', focus: '[data-focus-action="talk:villageElder"]',
        line: 'The field is clear. Tell the elder.',
        how: 'Back in the village, choose Old Hesk under People, then "Talk with Old Hesk".'},
    {id: 'clear-cave', when: s => !s.tasks[2] && !s.caveCleared, where: 'local-actions', destination: 'Nearby cave',
        line: 'Clear the Nearby cave, then tell the elder.',
        how: 'Under Ways out, press Go beside Nearby cave. Rest first if your health is low.'},
    {id: 'report-cave', when: s => !s.tasks[2], where: 'focus', place: 'Around you', open: '[data-inspect-nearby="villageElder"]', focus: '[data-focus-action="talk:villageElder"]',
        line: 'The cave is clear. Tell the elder.',
        how: 'Back in the village, choose Old Hesk under People, then "Talk with Old Hesk".'},
    {id: 'journal', when: s => !s.tasks[3], where: 'records',
        line: 'Your next lead is in the Journal.',
        how: 'Open Journal at the top, then read the quest "Lost memory".'},
];

export function nextStep(state) {
    if (!state || !Array.isArray(state.tasks)) return null;
    return FIRST_HOUR_STEPS.find(row => row.when(state)) || null;
}

// Ways out can be in Actions or in the Here column beside a live task.
// Reveal the existing route, leaving travel to the player's next press.
function pointToExit(doc,destination) {
    const travel=doc.querySelector(`[data-nearby-verb="go:${destination}"]`);
    if(!travel||travel.disabled)return false;
    const here=travel.closest('.nearby-context-view');
    if(!travel.getClientRects().length&&here?.dataset.selected==='true')here.querySelector('[data-nearby-back]')?.click();
    if(!travel.getClientRects().length) {
        const tab=here?.querySelector('[data-board-group="exits"]');
        if(tab?.getClientRects().length)tab.click();
    }
    if(!travel.getClientRects().length)return false;
    travel.focus();
    return doc.activeElement===travel;
}

// Renders into the node it is given (MDL13), and rewrites the DOM only when the step changes.
export function createNextStepCard({host, read, show, enabled = () => true}) {
    const card = host.ownerDocument.createElement('section');
    card.id = 'next_step'; card.setAttribute('aria-label', 'Next step');
    const label = host.ownerDocument.createElement('strong');
    const line = host.ownerDocument.createElement('span');
    const how = host.ownerDocument.createElement('small');
    const button = host.ownerDocument.createElement('button');
    label.textContent = 'Next step'; button.type = 'button'; button.textContent = 'Show me';
    card.append(label, line, how, button);
    let shown = null; card.hidden = true;
    button.onclick = () => {
        if (!shown?.where) return;
        const doc = host.ownerDocument;
        if(shown.destination&&pointToExit(doc,shown.destination)){
            sayReason(button,`Ways out · ${shown.destination}. ${shown.line}`);
            return;
        }
        show(shown.where);
        if (shown.open) doc.querySelector(shown.open)?.click();
        if (shown.focus) doc.querySelector(shown.focus)?.focus();
        // FBK3: the opened view is a panel the trace may not see, so the press says where it went.
        sayReason(button, `Opened ${shown.place || shown.where.replace(/-/g, ' ')}. ${shown.line}`);
    };
    function render() {
        // Sit directly under the top strip; the workspace may mount its strip after this card.
        const bar = host.querySelector(':scope > .workspace-context-bar');
        if (bar && card.previousElementSibling !== bar) bar.after(card);
        const step = enabled() ? nextStep(read()) : null;
        // CG7: styles hide the optional world door until the elder is met; the attribute is the whole contract.
        if (step?.id === 'ask-elder') host.dataset.firstHourStep = step.id; else delete host.dataset.firstHourStep;
        if ((step?.id ?? null) === (shown?.id ?? null)) return;
        shown = step; card.hidden = !step;
        line.textContent = step ? step.line : ''; how.textContent = step ? step.how : '';
    }
    host.prepend(card); render();
    return {card, render};
}

// The one wiring call main.js makes. `facts()` returns {armed, fieldCleared, fieldReported, caveCleared};
// `here()` says whether the opening's elder is in reach (the home Village world).
export function mountFirstHour({host, quests, active, facts, here, show, setting, subscribe}) {
    const read = () => {
        const quest = quests[FIRST_HOUR_QUEST];
        if (!quest || !(FIRST_HOUR_QUEST in active) || quest.isFinished() || !here()) return null;
        return {tasks: quest.quest_tasks.map(task => task.isFinished()), ...facts()};
    };
    const view = createNextStepCard({host, read, show, enabled: () => setting() !== 'off'});
    subscribe(view.render);
    const timer = setInterval(view.render, 1000);
    return {...view, stop: () => clearInterval(timer)};
}
