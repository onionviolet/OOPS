// Conversation view (docs/representations/TALK.md). What you can say now (the scene card, actions first, UR42),
// then rapport and, when there is any, what this person knows of you. Draws only into the
// node it is given and builds elements through that node's document, so pop-outs work (MDL13).
// model: talk_bridge.talkModel(). hooks: {onChoose(topic), onPerson(id)}. options: {answerNode} a node moved
// into the card as the person's last line (the native #dialogue_answer_div keeps its id and text).
import {renderSceneCard} from './scene_card.js';
import {talkText, MEMORY_CHOICE} from '../read_models/talk_bridge.js';

export function renderTalkView(host, model, hooks = {}, options = {}) {
    const doc = host.ownerDocument || globalThis.document;
    const make = (tag, className, text) => { const n = doc.createElement(tag); if (className) n.className = className; if (text) n.textContent = text; return n; };
    const root = make('section', 'talk-view');
    root.dataset.talkPerson = model.person.id;
    root.setAttribute('aria-label', `Conversation with ${model.person.name}`);

    // Center: the card. Options carry the three looks (PIR16) through data-topic-state; a locked row prints its reason (SUI5).
    const cardHost = make('div', 'talk-card-slot');
    const byId = new Map(model.open.map(t => [t.id, t]));
    const card = renderSceneCard(cardHost, {
        kind: 'talk', id: model.person.id,
        header: {lead: `Talking with ${model.person.name}${model.person.role ? `, ${model.person.role}` : ''}`, place: model.place},
        stakes: model.stakes,
        options: model.open.map(t => ({id: t.id, label: t.label, time: model.noTime ? '' : t.quote.time, cost: t.quote.cost, affects: t.quote.effects.join(' · '),
            attrs: {topicId: t.id, topicState: t.state}, blocked: t.state === 'locked' ? (t.reason || 'Not possible yet.') : '', onChoose: () => hooks.onChoose?.(byId.get(t.id))})),
    });
    if (options.answerNode) { const first = card.querySelector('.scene-card-stakes'); (first || card.firstChild).after(options.answerNode); options.answerNode.classList.add('talk-answer'); }
    if (model.open.some(t => t.memoryChoice)) {
        const group = make('fieldset', 'talk-memory');
        group.append(make('legend', '', MEMORY_CHOICE));
        for (const button of card.querySelectorAll('button[data-topic-id]')) {
            if (!byId.get(button.dataset.topicId)?.memoryChoice) continue;
            const row = button.closest('.scene-card-option');
            if (!group.parentNode) row.before(group);
            group.append(row);
        }
    }

    // Rapport, under a ledger of what they know of you only when it holds more than your own lines.
    const rapport = make('div', 'talk-rapport'); rapport.dataset.rapportStage = model.rapport.stage.id;
    rapport.append(make('h4', '', 'Rapport'), make('p', '', model.rapport.text));
    let side = rapport;
    if (model.knows.rows.length || model.cheat) {
        side = make('aside', 'talk-knows');
        if (model.knows.rows.length) {
            const list = make('ul', 'talk-knows-list');
            // UR147: the source ('They saw') heads its group once instead of repeating on every row.
            let lastSource = null;
            for (const r of model.knows.rows) { const li = make('li', 'talk-knows-row'); li.dataset.knowsKind = r.kind; if (r.source !== lastSource) li.append(make('small', '', r.source)); lastSource = r.source; li.append(make('span', '', r.text)); list.append(li); }
            side.append(make('h3', '', `What ${model.person.name} knows of you`), list);
        }
        if (model.cheat) side.append(make('p', 'talk-cheat', 'Cheat view: shows what they privately think.'));
        side.append(rapport);
    }

    const text = make('pre', 'talk-text'); text.textContent = talkText(model); text.hidden = true; text.dataset.talkText = '';
    // One closed line for the answers you've had, so directions can be read again. Said lines are not rows any more.
    const told = make('details', 'talk-told'); told.dataset.talkTold = '';
    told.append(make('summary', '', `What ${model.person.name} told you`));
    for (const t of model.told) told.append(make('small', '', t.label), make('p', '', t.recall));

    root.append(cardHost, ...(model.told.length ? [told] : []), side, text);
    host.append(root);
    return root;
}
