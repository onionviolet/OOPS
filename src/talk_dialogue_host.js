// Host seam for the conversation view: turns a native base-game dialogue (data/dialogues.js textlines) into the talk
// model and mounts src/ui/talk_view.js over the native line list. The native divs stay in the DOM (hidden to sight
// and to assistive tech) so every route to a line is still the one native start_textline (PIR8).
// What is "new" is read from the divs update_displayed_dialogue already built, so eligibility cannot drift from
// the native checks. Locks close topics, but only the finished flag identifies the elder's chosen memory answer.
import {topicsFromLines, talkModel} from './read_models/talk_bridge.js';
import {renderTalkView} from './ui/talk_view.js';
import {storyRecap} from './lore_history_view.js';
import {readPort} from './ui_ports.js';
import {tieValue} from './person_ties.js';
import {neighborKnows} from './neighbors_ui.js';
import {P23_BED_FACT} from './absorb_p23/host_joins/tranche_four.js';

export function nativeTalkLines({dialogue, shownKeys, labelOf, answerOf}) {
    const lines = [], groups = new Map();
    for (const [key, line] of Object.entries(dialogue.textlines)) {
        if (line.is_branch_only) continue;
        const a = line.getAvailabilityComponent();
        const closed = a.is_unlocked && (a.is_locked || a.is_finished);
        if (shownKeys.includes(key)) { lines.push({id: key, label: labelOf(key), state: 'new', rewards: line.rewards, closesOthers: Object.values(line.rewards?.locks?.textlines || {}).flat().some(k => k !== key)}); continue; }
        if (!closed) continue;
        const set = (line.locks_lines || []).filter(k => dialogue.textlines[k]);
        // Keep each set of mutually closing topics to one heard row for rapport and recall.
        if (set.length > 1 && set.includes(key)) { const id = [...set].sort().join('|'); (groups.get(id) || groups.set(id, []).get(id)).push(key); }
        else lines.push({id: key, label: labelOf(key), state: set.length === 1 && set[0] === key ? 'heard' : 'closed', text: answerOf(line)});
    }
    for (const [id, keys] of groups) {
        const finished = dialogue.name === 'village elder' && id === 'dont remember|what happened|where am i'
            ? keys.filter(key => dialogue.textlines[key].getAvailabilityComponent().is_finished)
            : [];
        if (finished.length === 1) {
            const [key] = finished;
            lines.push({id: key, label: labelOf(key), state: 'heard', text: answerOf(dialogue.textlines[key])});
        } else {
            lines.push({id, label: keys.length > 1 ? `One of: ${keys.map(labelOf).join(' / ')}` : labelOf(keys[0]), state: 'heard', text: keys.length > 1 ? 'You asked one of these; the others were settled by the answer.' : answerOf(dialogue.textlines[keys[0]]), group: keys});
        }
    }
    const hidden = Object.values(dialogue.textlines).some(l => !l.is_branch_only && !l.getAvailabilityComponent().is_unlocked && !l.getAvailabilityComponent().is_locked);
    return {lines, hiddenMore: hidden};
}

/** Some lines were written with asterisks around what a person does. The words are enough. */
export const plainAnswer = text => String(text).replace(/\*([^*\s][^*]*)\*/g, '$1');

const REMEMBERED = {'p23 moon bed': P23_BED_FACT};

const LOOKS = [[9, 'His whole face warms when he sees it’s you.'], [4, 'He smiles when he sees it’s you.'], [2, 'He nods when he sees it’s you.'], [0, '']];
/** The look a stranger gets gives way to what you've come to mean to him. The steps are the village folk page's own. */
export const knownLook = (description, regard) => {
    if (!Number.isFinite(regard)) return description;
    const look = regard < 0 ? 'He gives you a short nod and no more.' : LOOKS.find(([least]) => regard >= least)[1];
    return look ? String(description).replace('He eyes you with curiosity.', look) : description;
};
/** The words for the person you are looking at, with the look they give you now. */
export const lookOf = (name, about, translate) => {
    const regard = neighborKnows(String(name).split(', ')[0])?.regard;
    return Number.isFinite(regard) ? knownLook(translate(about), regard) : about;
};

/** What the box under a name says: a result handed up from another view, else the reply to the line just picked, else who you are looking at. */
export function dialogueBoxText({message = '', reply = '', description}) {
    if (message) return {text: message, is_description: true};
    return reply ? {text: reply, is_description: false} : {text: description(), is_description: true};
}
// parts: {actionDiv, npcId, name, role, place, dialogue, translate, choose}. Deeds come from the same storyRecap the person card uses (one authority).
export function mountTalkView({actionDiv, npcId, name, role, place, dialogue, translate, choose}) {
    const natives = [...actionDiv.querySelectorAll(':scope > .dialogue_textline[data-textline]')];
    if (!natives.length && !Object.values(dialogue.textlines).some(l => l.getAvailabilityComponent().is_locked || l.getAvailabilityComponent().is_finished)) return null;
    const shownKeys = natives.map(n => n.dataset.textline);
    // A line authored as plain text has no translation key; the translator reports "text not found, id: 'X'". Show X.
    const plain = text => text.replace(/^"|"$/g, '').replace(/^text not found, id: '(.*)'$/, '$1');
    const labelOf = key => { const n = natives.find(x => x.dataset.textline === key); return plain(n ? n.textContent : translate(dialogue.textlines[key].name)); };
    const {lines, hiddenMore} = nativeTalkLines({dialogue, shownKeys, labelOf: key => labelOf(key), answerOf: line => plainAnswer(translate(line.text))});
    const recap = storyRecap(readPort('expansion'), npcId)?.line;
    const deeds = recap ? [recap.replace(/^Story so far: /, '')] : [], manner = '';
    // PX43: "Old Hesk, the village elder" is a name and a role. Sentences use the name; the role rides beside it.
    const [shortName, ...title] = String(name).split(', ');
    const person = {id: npcId, name: shortName, role: role || title.join(', ')};
    // PX53: regard is trust plus affection on the one relationship edge store (AREA_GUIDE: People and ties).
    const expansion = readPort('expansion'), folk = neighborKnows(shortName);
    if (folk) deeds.push(...folk.deeds.slice(0, 2));
    const regard = Math.max(folk?.regard || 0, tieValue(expansion, npcId, 'trust') + tieValue(expansion, npcId, 'affection'));
    const model = talkModel({person, place, topics: topicsFromLines(lines), hiddenMore, deeds, manner, regard});
    // A question you can ask again stays open, so its answer is kept here by the fact it taught you.
    for (const key of shownKeys) if (expansion?.actors.player.facts[REMEMBERED[key]] === true) model.told.push({label: labelOf(key), recall: plainAnswer(translate(dialogue.textlines[key].text))});
    // PX45, UR98: rapport reads as a sentence; a ring-and-pip track made a feeling look like a progress bar.
    const answerNode = actionDiv.querySelector('#dialogue_answer_div');
    for (const n of natives) { n.classList.add('talk-native-list'); n.setAttribute('aria-hidden', 'true'); }
    actionDiv.querySelector('#dialogue_name_div')?.classList.add('talk-native-list');
    const anchor = natives[0] || actionDiv.querySelector('.end_dialogue_button');
    const host = actionDiv.ownerDocument.createElement('div'); host.className = 'talk-view-host'; host.id = 'talk_view_host';
    if (anchor) anchor.before(host); else actionDiv.append(host);
    return renderTalkView(host, model, {onChoose: topic => choose(topic.id)}, {answerNode});
}
