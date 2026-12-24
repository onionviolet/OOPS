import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rewardQuote, topicsFromLines, topicsFromTopicTalk, rapportOf, knowsOfYou, witnessLine, talkModel, talkText, RAPPORT_STAGES, NO_TIME} from '../src/read_models/talk_bridge.js';
import {nativeTalkLines} from '../src/talk_dialogue_host.js';
import {renderTalkView} from '../src/ui/talk_view.js';
import {validateFigureSpec, figureText} from '../src/ui/figure.js';
import {quoteTopicTalks} from '../src/cast_topic_talk.js';
import {dialogues} from '../src/data/dialogues.js';
import {flag_to_status, status_to_flag} from '../src/components/availability_component.js';

class Element {
    constructor(tag, doc) {this.tagName = tag; this.ownerDocument = doc; this.dataset = {}; this.children = []; this.listeners = {}; this.className = ''; this._text = ''; this.attrs = {};}
    get textContent() {return this._text + this.children.map(c => c.textContent).join('');}
    set textContent(v) {this._text = v; this.children = [];}
    append(...nodes) {this.children.push(...nodes); for (const n of nodes) n.parentElement = this;}
    setAttribute(k, v) {this.attrs[k] = v;}
    addEventListener(type, fn) {this.listeners[type] = fn;}
    find(pred, out = []) {for (const c of this.children) {if (pred(c)) out.push(c); c.find(pred, out);} return out;}
}
const makeDocument = () => {const doc = {createElement: tag => new Element(tag, doc)}; return doc;};

// A fresh life in the Village: the real elder's data, only the first line shown.
const elder = dialogues['village elder'];
const labelOf = key => `label:${key}`;
const fresh = () => nativeTalkLines({dialogue: elder, shownKeys: ['hello'], labelOf, answerOf: l => l.text});

test('fresh life: one new line, the rest hidden, nothing named that the hero has not met', () => {
    const {lines, hiddenMore} = fresh();
    assert.deepEqual(lines.map(l => [l.id, l.state]), [['hello', 'new']]);
    assert.equal(hiddenMore, true);
    const topics = topicsFromLines(lines);
    assert.equal(topics[0].quote.time, NO_TIME);
    assert.deepEqual(topics[0].quote.effects, ['More questions follow.']);
});

test('a line that unlocks a place and activities quotes the category, never the name (PIR5)', () => {
    const lines = nativeTalkLines({dialogue: elder, shownKeys: ['need to'], labelOf, answerOf: l => l.text}).lines;
    const quote = topicsFromLines(lines)[0].quote.effects.join(' ');
    assert.match(quote, /somewhere new/);
    assert.match(quote, /something to do/);
    assert.doesNotMatch(quote, /Infested|field|weightlifting|running/i);
    // Names appear only when the hero already knows the target.
    const named = rewardQuote({locations: [{location: 'Orchard'}]}, {known: () => true});
    assert.match(named[0], /Orchard/);
});

test('three looks: used lines become heard or settled-another-way and stay readable', () => {
    const lines = nativeTalkLines({dialogue: elder, shownKeys: [], labelOf, answerOf: l => l.text}).lines;
    assert.deepEqual(lines, []);
    const closed = [{id: 'a', label: 'A', state: 'heard', text: 'Answer A'}, {id: 'b', label: 'B', state: 'closed', text: 'x'}, {id: 'c', label: 'C', state: 'new', rewards: {}}];
    const model = talkModel({person: {id: 'p', name: 'Elder'}, topics: topicsFromLines(closed)});
    assert.equal('covered' in model, false, 'said lines are not listed a second time');
    assert.deepEqual(model.open.map(t => t.id), ['c']);
});

test('what they told you can be read again behind one closed line, and is not there before you have asked', () => {
    const view = lines => { const host = makeDocument().createElement('div'); renderTalkView(host, talkModel({person: {id: 'p', name: 'Elder'}, topics: topicsFromLines(lines)})); return host.find(n => n.className === 'talk-told'); };
    const fresh = {id: 'c', label: 'C', state: 'new', rewards: {}};
    assert.equal(view([fresh]).length, 0);
    const [told] = view([{id: 'a', label: 'Where is the field?', state: 'heard', text: 'East of the mill.'}, fresh]);
    assert.equal(told.tagName, 'details'); assert.equal(told.open, undefined);
    assert.match(told.textContent, /What Elder told you.*Where is the field\?.*East of the mill\./);
});

test('real elder data: one of three sibling lines said reads as one heard row, not three (rapport counts it once)', () => {
    const keys = ['hello', 'what happened', 'where am i', 'dont remember'];
    const status = k => elder.textlines[k].getAvailabilityComponent(), saved = keys.map(k => [status(k).is_unlocked, status(k).is_locked]);
    try {
        for (const k of keys) { status(k).is_unlocked = true; status(k).is_locked = true; }
        const {lines} = nativeTalkLines({dialogue: elder, shownKeys: [], labelOf, answerOf: l => l.text});
        const heard = lines.filter(l => l.state === 'heard');
        assert.equal(heard.length, 2, 'hello, plus one grouped row for the three siblings');
        assert.match(heard.find(l => l.group)?.label, /^One of: label:what happened \/ label:where am i \/ label:dont remember$/);
        const model = talkModel({person: {id: 'p', name: 'Elder'}, topics: topicsFromLines(lines)});
        assert.deepEqual(model.knows.rows, [], 'your own lines are not handed back as what they know');
        assert.equal(model.rapport.stage.id, 'acquainted');
    } finally { keys.forEach((k, i) => { [status(k).is_unlocked, status(k).is_locked] = saved[i]; }); }
});

test('Hesk recalls the chosen memory answer after the native availability round trip', () => {
    const keys = ['what happened', 'where am i', 'dont remember'];
    const status = key => elder.textlines[key].getAvailabilityComponent();
    const saved = keys.map(key => status(key).getStatus());
    try {
        for (const chosen of ['where am i', 'dont remember']) {
            for (const key of keys) Object.assign(status(key), {is_unlocked: true, is_locked: true, is_finished: false});
            elder.textlines[chosen].otherUnlocks();
            for (const key of keys) Object.assign(status(key), flag_to_status(status_to_flag(status(key).getStatus())));
            const {lines} = nativeTalkLines({dialogue: elder, shownKeys: [], labelOf, answerOf: l => l.text});
            assert.deepEqual(lines.filter(l => l.state === 'heard'), [
                {id: chosen, label: labelOf(chosen), state: 'heard', text: elder.textlines[chosen].text}
            ]);
        }
    } finally {
        keys.forEach((key, i) => Object.assign(status(key), saved[i]));
    }
});

test('rapport shows the earned stage without promising a favor', () => {
    assert.equal(rapportOf({heardCount: 0}).stage.id, 'stranger');
    assert.equal(rapportOf({heardCount: 3}).stage.id, 'acquainted', 'PX53: talk alone stops at acquainted');
    assert.equal(rapportOf({heardCount: 3, regard: 3}).stage.id, 'familiar');
    assert.equal(rapportOf({heardCount: 0, regard: 9}).stage.id, 'stranger', 'regard without ever talking does not make them familiar');
    assert.equal(rapportOf({heardCount: 1}).text, 'Acquainted');
    assert.doesNotMatch(rapportOf({heardCount: 1}).text, /\d+ more/, 'PX45: no line count in the rapport sentence');
    assert.equal(rapportOf({heardCount: 99, regard: 99}).next, null);
});

test('what they know of you holds what they saw and how they act, never your own lines back', () => {
    assert.deepEqual(knowsOfYou({}).rows, []);
    assert.deepEqual(knowsOfYou({deeds: ['you delivered a crate'], manner: 'Warmer toward you.'}).rows.map(r => r.kind), ['deed', 'manner']);
    const heard = [{id: 'h', label: 'My head hurts', state: 'heard'}];
    const plain = talkModel({person: {id: 'p', name: 'Elder'}, topics: heard});
    assert.deepEqual(plain.knows.rows, []);
    assert.doesNotMatch(talkText(plain), /knows of you|Already covered|My head hurts/);
    const doc = makeDocument(), bare = new Element('div', doc), full = new Element('div', doc);
    assert.deepEqual(renderTalkView(bare, plain).children.map(c => c.className), ['talk-card-slot', 'talk-rapport', 'talk-text']);
    const known = renderTalkView(full, talkModel({person: {id: 'p', name: 'Elder'}, topics: heard, deeds: ['you delivered a crate']}));
    assert.deepEqual(known.children.map(c => c.className), ['talk-card-slot', 'talk-knows', 'talk-text']);
    assert.match(known.find(n => n.className === 'talk-knows')[0].textContent, /knows of youThey sawyou delivered a crate/);
});

test('witness level decides the text and never tells more than was perceived (SUI3, RPT2)', () => {
    const base = {who: 'a tall officer', topic: 'the night shift'};
    assert.match(witnessLine({witness: 'present', ...base, outcome: 'He nods.'}), /talked about the night shift\. He nods/);
    assert.match(witnessLine({witness: 'heard', ...base}), /^Word is that a tall officer/);
    assert.doesNotMatch(witnessLine({witness: 'aftermath', ...base, outcome: 'secret'}), /secret/);
    assert.equal(witnessLine({witness: 'nobody', ...base}), '');
});

test('cast topic talk quotes show costs without exposing private relationship changes', () => {
    const quotes = quoteTopicTalks({}, [{id: 'x.a', label: 'Offer help', targetId: 'p', duration: 3, costs: [{type: 'resource', actor: 'player', key: 'money', amount: -1}],
        effects: [{type: 'relationship', actor: 'p', target: 'player', axis: 'trust', amount: 2}], topicTalk: {personId: 'p', topicId: 't', label: 'A task', choiceId: 'a', receiptKey: 'k'}},
        {id: 'x.b', label: 'Ask', targetId: 'p', duration: 1, costs: [], effects: [], topicTalk: {personId: 'p', topicId: 't2', label: 'A route', choiceId: 'b', receiptKey: 'k2'}}],
        d => d.id === 'x.a' ? {visible: true, eligible: true} : {visible: true, eligible: false, reasons: ['Learn about this topic first.']});
    const rows = topicsFromTopicTalk(quotes, {heard: () => false});
    assert.deepEqual(rows.map(r => r.state), ['new', 'locked']);
    assert.match(rows[0].quote.cost, /-1/);
    assert.doesNotMatch(rows[0].quote.effects.join(' '), /trust|\+2/);
    assert.equal(rows[1].reason, 'Learn about this topic first.');
});

test('the view draws the card and rapport through the given document and calls the hook', () => {
    const doc = makeDocument(), host = new Element('div', doc), chosen = [];
    const topics = topicsFromLines([{id: 'h', label: 'Hello', state: 'new', rewards: {textlines: [1]}}, {id: 'd', label: 'Done', state: 'heard', text: 'You said it.'}]);
    const model = talkModel({person: {id: 'p', name: 'Elder'}, place: 'Village', topics, hiddenMore: true});
    const root = renderTalkView(host, model, {onChoose: t => chosen.push(t.id)});
    assert.equal(root.dataset.talkPerson, 'p');
    assert.deepEqual(root.children.map(c => c.className), ['talk-card-slot', 'talk-told', 'talk-rapport', 'talk-text']);
    const button = root.find(n => n.tagName === 'button' && n.dataset.topicId === 'h')[0];
    assert.equal(button.dataset.topicState, 'new');
    button.listeners.click();
    assert.deepEqual(chosen, ['h']);
    const text = root.find(n => n.dataset.talkText !== undefined)[0].textContent;
    assert.equal(text, talkText(model));
    assert.doesNotMatch(text, /is listening|takes no time/, 'round 5: no preamble while there is something to say');
    assert.doesNotMatch(text, /Already covered|knows of you/);
});

test('styles use tokens only (UR6)', () => {
    const css = readFileSync(new URL('../styles/talk_view.css', import.meta.url), 'utf8');
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|\d+px\b/i);
});

test('alternatives that do the same thing say it once, in plain words (PX31)', () => {
    const rewards = {textlines: [1], quest_progress: [1]};
    const topics = topicsFromLines([
        {id: 'a', label: 'What happened?', state: 'new', rewards, closesOthers: true},
        {id: 'b', label: 'Where am I?', state: 'new', rewards, closesOthers: true},
        {id: 'c', label: 'Who are you?', state: 'new', rewards: {textlines: [1]}},
    ]);
    assert.deepEqual(topics[0].quote.effects, ['More questions follow.', 'Moves one of your journal tasks forward.', 'Picking one closes the others.']);
    assert.deepEqual(topics[1].quote.effects, ['Same effects as the previous reply.']);
    assert.deepEqual(topics[2].quote.effects, ['More questions follow.']);
});

test('PX42: a dialogue line reads as prose, never as a missing-text marker', async () => {
    const {translationManager} = await import('../src/translation.js');
    await translationManager.init('english');
    for (const [who, d] of Object.entries(dialogues)) for (const [key, line] of Object.entries(d.textlines || {})) for (const field of ['name', 'text']) {
        if (line[field]) assert.doesNotMatch(String(translationManager.getText(line[field])), /text not found/, `${who}/${key}.${field} shows a missing-text marker`);
    }
    assert.equal(translationManager.getText('The elder points out the herb bed.'), 'The elder points out the herb bed.');
});

test('the box answers the line you picked, and introduces the person only before you have said anything', async () => {
    const {dialogueBoxText} = await import('../src/talk_dialogue_host.js'), description = () => 'An older man with dull, heavy horns.';
    assert.deepEqual(dialogueBoxText({description}), {text: description(), is_description: true});
    assert.deepEqual(dialogueBoxText({reply: 'Glad to see you got better.', description}), {text: 'Glad to see you got better.', is_description: false});
    assert.deepEqual(dialogueBoxText({message: 'You lost the bout.', reply: 'Earlier reply.', description}), {text: 'You lost the bout.', is_description: true});
});

test('only the three available Hesk alternatives share the Lost memory warning', () => {
    const topics=topicsFromLines(['what happened','where am i','dont remember','about'].map(id=>({
        id,label:id,state:'new',closesOthers:id!=='about',
        rewards:id==='about'?{}:{textlines:[1],quest_progress:[1]}
    })));
    const view=(id,rows)=>talkModel({person:{id,name:'Elder'},topics:rows});
    const grouped=view('villageElder',topics);
    assert.deepEqual(grouped.open.filter(t=>t.memoryChoice).map(t=>t.id),['what happened','where am i','dont remember']);
    assert.equal(talkText(grouped).match(/Lost memory/g)?.length,1);
    assert.doesNotMatch(talkText(grouped),/Same effects as the previous reply/);
    assert.equal(view('another',topics).open.some(t=>t.memoryChoice),false);
    assert.equal(view('villageElder',topics.slice(1)).open.some(t=>t.memoryChoice),false);
});

test('someone you have helped is not called a stranger before the first question', () => {
    const person = {id: 'old craftsman', name: 'Wend', role: 'the old craftsman'}, stage = extra => talkModel({person, topics: [], ...extra}).rapport.stage.id;
    assert.equal(stage({}), 'stranger');
    assert.equal(stage({deeds: ['You laid his roof with him.'], regard: 3}), 'familiar');
    assert.equal(stage({regard: 3}), 'stranger', 'regard alone, with nothing shared, opens nothing');
});
